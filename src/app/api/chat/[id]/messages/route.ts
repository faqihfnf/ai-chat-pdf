import { streamText } from "ai";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { chatModel, chatProviderOptions } from "@/lib/ai";
import { getOwnedChat } from "@/lib/chat-access";
import { buildSystemPrompt } from "@/lib/rag/prompt";
import { retrieveChunks } from "@/lib/rag/retrieve";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

const MAX_MESSAGE_CHARS = 4000;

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

    // Stored before generating, so the question survives even if the model call fails.
    await db.insert(messages).values({ chatId: chat.id, role: "user", content: text });

    const chunks = await retrieveChunks(chat.id, text);
    const result = streamText({
      model: chatModel(),
      providerOptions: chatProviderOptions(),
      system: buildSystemPrompt({ fileName: chat.fileName, chunks }),
      messages: [{ role: "user", content: text }],
      onEnd: async ({ text: answer }) => {
        if (answer.trim()) await db.insert(messages).values({ chatId: chat.id, role: "assistant", content: answer });
      },
      onError: ({ error }) => console.log(error),
    });

    // Keep generating (and saving) even if the browser disconnects mid-answer.
    result.consumeStream();
    // Reasoning, if any, is internal and may quote retrieved passages; only the answer is sent.
    return result.toUIMessageStreamResponse({ sendReasoning: false });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: "Could not answer right now" }, { status: 500 });
  }
}
