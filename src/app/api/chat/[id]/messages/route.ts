import { streamText, type ModelMessage } from "ai";
import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages, type CitationSource } from "@/db/schema";
import { chatModel, chatProviderOptions } from "@/lib/ai";
import { getOwnedChat } from "@/lib/chat-access";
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

async function loadHistory(chatId: string) {
  const recent = await db
    .select({ role: messages.role, content: messages.content })
    .from(messages)
    .where(eq(messages.chatId, chatId))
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

// The client sends only its newest message (AI SDK UIMessage); history lives in the database.
function readText(body: unknown) {
  const message = (body as { message?: IncomingMessage } | null)?.message;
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
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    const chatMessages = await db
      .select({ id: messages.id, role: messages.role, content: messages.content, sources: messages.sources })
      .from(messages)
      .where(eq(messages.chatId, chat.id))
      .orderBy(asc(messages.createdAt));
    return NextResponse.json(chatMessages, { status: 200 });
  } catch (error) {
    console.error("Failed to load messages", error);
    return NextResponse.json({ message: "Could not load messages" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }
    if (chat.status !== "ready") {
      return NextResponse.json({ message: "This document is still being processed" }, { status: 409 });
    }

    const text = readText(await request.json().catch(() => null));
    if (!text) {
      return NextResponse.json({ message: "Message is required" }, { status: 400 });
    }
    if (text.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json({ message: `Messages are limited to ${MAX_MESSAGE_CHARS} characters` }, { status: 413 });
    }

    if ((await messagesSentInLastDay(session.user.id)) >= MAX_MESSAGES_PER_DAY) {
      return NextResponse.json({ message: `You have reached the limit of ${MAX_MESSAGES_PER_DAY} questions per day. Try again later.` }, { status: 429 });
    }

    // Read before storing the new question, so it is not counted twice.
    const history = await loadHistory(chat.id);
    // Stored before generating, so the question survives even if the model call fails.
    await db.insert(messages).values({ chatId: chat.id, role: "user", content: text });

    const chunks = await retrieveChunks(chat.id, retrievalQuery(text, history));
    const sources: CitationSource[] = chunks.map((chunk) => ({ page: chunk.pageNumber, text: chunk.content }));
    const result = streamText({
      model: chatModel(),
      providerOptions: chatProviderOptions(),
      system: buildSystemPrompt({ fileName: chat.fileName, chunks }),
      messages: [...history, { role: "user", content: text }],
      onEnd: async ({ text: answer }) => {
        if (answer.trim()) await db.insert(messages).values({ chatId: chat.id, role: "assistant", content: answer, sources });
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
    return NextResponse.json({ message: "Could not answer right now" }, { status: 500 });
  }
}
