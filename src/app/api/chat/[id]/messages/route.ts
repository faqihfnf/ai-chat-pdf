import { streamText, type ModelMessage } from "ai";
import { and, asc, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages, questionEvents, type CitationSource } from "@/db/schema";
import { chatModel, chatProviderOptions } from "@/lib/ai";
import { getOwnedChat } from "@/lib/chat-access";
import { getLinkedDocuments } from "@/lib/linked-documents";
import { buildSystemPrompt } from "@/lib/rag/prompt";
import { retrieveChunks } from "@/lib/rag/retrieve";
import { getSession } from "@/lib/session";
import { MAX_MESSAGES_PER_DAY, messagesSentInLastDay } from "@/lib/usage-limits";

export const maxDuration = 60;

const MAX_MESSAGE_CHARS = 4000;
// Earlier turns sent to the model, and the cap per turn, so long chats keep a bounded prompt.
const HISTORY_MESSAGES = 10;
const HISTORY_CHARS_PER_MESSAGE = 2000;
// Follow-ups this short ("and in 2023?") are searched together with the previous question.
const SHORT_FOLLOW_UP_CHARS = 80;
// Passages per answer: a few more when they are spread over several documents.
const TOP_K_SINGLE = 8;
const TOP_K_MULTIPLE = 12;

// before: only turns older than this moment (when answering an earlier question again).
async function loadHistory(chatId: string, before?: Date) {
  const recent = await db
    .select({ role: messages.role, content: messages.content })
    .from(messages)
    .where(before ? and(eq(messages.chatId, chatId), lt(messages.createdAt, before)) : eq(messages.chatId, chatId))
    .orderBy(desc(messages.createdAt))
    .limit(HISTORY_MESSAGES);
  return recent.reverse().map((message): ModelMessage => ({ role: message.role, content: message.content.slice(0, HISTORY_CHARS_PER_MESSAGE) }));
}

function retrievalQuery(text: string, history: ModelMessage[]) {
  if (text.length > SHORT_FOLLOW_UP_CHARS) return text;
  const previousQuestion = history.findLast((message) => message.role === "user");
  return typeof previousQuestion?.content === "string" ? `${previousQuestion.content}\n${text}` : text;
}

type IncomingMessage = { parts?: { type?: string; text?: string }[] };
type IncomingBody = { message?: IncomingMessage; trigger?: string } | null;

// The client sends only its newest message (AI SDK UIMessage); history lives in the database.
function readText(body: IncomingBody) {
  const message = body?.message;
  const parts = Array.isArray(message?.parts) ? message.parts : [];
  return parts
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim();
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const { id } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const chatMessages = await db
      .select({ id: messages.id, role: messages.role, content: messages.content, sources: messages.sources })
      .from(messages)
      .where(eq(messages.chatId, chat.id))
      .orderBy(asc(messages.createdAt));
    return NextResponse.json(chatMessages, { status: 200 });
  } catch (error) {
    console.error("Failed to load messages", error);
    return NextResponse.json({ message: "Riwayat chat gagal dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const { id } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }
    if (chat.status !== "ready") {
      return NextResponse.json({ message: "Dokumen masih dibaca. Tunggu sebentar lalu coba lagi." }, { status: 409 });
    }

    const body: IncomingBody = await request.json().catch(() => null);
    // "Buat ulang": answer the last stored question again. Its text comes from the database,
    // not from the request, so only a question that was really asked can be answered again.
    const regenerate = body?.trigger === "regenerate-message";
    const lastQuestion = regenerate
      ? (
          await db
            .select({ content: messages.content, createdAt: messages.createdAt })
            .from(messages)
            .where(and(eq(messages.chatId, chat.id), eq(messages.role, "user")))
            .orderBy(desc(messages.createdAt))
            .limit(1)
        )[0]
      : undefined;
    if (regenerate && !lastQuestion) {
      return NextResponse.json({ message: "Belum ada pertanyaan untuk dijawab ulang." }, { status: 400 });
    }

    const text = lastQuestion?.content ?? readText(body);
    if (!text) {
      return NextResponse.json({ message: "Tulis pertanyaan dulu." }, { status: 400 });
    }
    if (text.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json({ message: `Pertanyaan maksimal ${MAX_MESSAGE_CHARS} karakter.` }, { status: 413 });
    }

    if ((await messagesSentInLastDay(session.user.id)) >= MAX_MESSAGES_PER_DAY) {
      return NextResponse.json({ message: `Batas ${MAX_MESSAGES_PER_DAY} pertanyaan per 24 jam sudah tercapai. Coba lagi nanti.` }, { status: 429 });
    }

    // Read before storing the new question, so it is not counted twice.
    const history = await loadHistory(chat.id, lastQuestion?.createdAt);
    // The answers being replaced. Deleted only once the new answer is saved, so a failed
    // attempt keeps the old one.
    const replaced = lastQuestion
      ? (
          await db
            .select({ id: messages.id })
            .from(messages)
            .where(and(eq(messages.chatId, chat.id), eq(messages.role, "assistant"), gt(messages.createdAt, lastQuestion.createdAt)))
        ).map((row) => row.id)
      : [];
    // Stored before generating, so the question survives even if the model call fails.
    if (!lastQuestion) await db.insert(messages).values({ chatId: chat.id, role: "user", content: text });
    // Answering again costs a model call, so it counts like a new question.
    await db.insert(questionEvents).values({ userId: session.user.id });

    // The chat's own document is 1; linked documents that are ready follow in the order added.
    const linked = (await getLinkedDocuments(chat.id, session.user.id)).filter((document) => document.status === "ready");
    const documents = [chat, ...linked].map((document, index) => ({ id: document.id, number: index + 1, fileName: document.fileName }));
    const numberOf = new Map(documents.map((document) => [document.id, document.number]));
    const retrieved = await retrieveChunks(
      documents.map((document) => document.id),
      retrievalQuery(text, history),
      { topK: documents.length > 1 ? TOP_K_MULTIPLE : TOP_K_SINGLE }
    );
    const chunks = retrieved.map((chunk) => ({ ...chunk, document: numberOf.get(chunk.chatId) ?? 1 }));
    const sources: CitationSource[] = chunks.map((chunk) => ({ page: chunk.pageNumber, text: chunk.content, document: chunk.document, documentId: chunk.chatId }));
    const result = streamText({
      model: chatModel(),
      providerOptions: chatProviderOptions(),
      system: buildSystemPrompt({ documents, chunks }),
      messages: [...history, { role: "user", content: text }],
      onEnd: async ({ text: answer }) => {
        if (!answer.trim()) return;
        await db.insert(messages).values({ chatId: chat.id, role: "assistant", content: answer, sources });
        if (replaced.length) await db.delete(messages).where(and(eq(messages.chatId, chat.id), inArray(messages.id, replaced)));
      },
      onError: ({ error }) => console.error(`Chat ${chat.id}: answer failed`, error),
    });

    // Keep generating (and saving) even if the browser disconnects mid-answer.
    result.consumeStream();
    // Reasoning, if any, is internal and may quote retrieved passages; only the answer is sent.
    // The passages travel with the answer so a [hlm. N] citation can highlight them in the viewer.
    return result.toUIMessageStreamResponse({ sendReasoning: false, messageMetadata: ({ part }) => (part.type === "start" ? { sources } : undefined) });
  } catch (error) {
    console.error("Failed to answer", error);
    return NextResponse.json({ message: "Jawaban gagal dibuat. Coba lagi." }, { status: 500 });
  }
}

// Clears a chat's history. The questions still count towards the daily limit (question_events).
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const { id } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    await db.delete(messages).where(eq(messages.chatId, chat.id));
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Failed to clear messages", error);
    return NextResponse.json({ message: "Riwayat chat gagal dihapus." }, { status: 500 });
  }
}
