import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { suggestQuestions } from "@/lib/rag/suggest";
import { getSession } from "@/lib/session";

export const maxDuration = 30;

// Starter questions for one document. Written once by the model and stored on the chat; they
// do not count towards the daily question limit. An empty list tells the client to fall back
// to its generic questions, and nothing is stored, so the next visit tries again.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
  }

  const { id } = await params;
  const chat = await getOwnedChat(id, session.user.id);
  if (!chat) {
    return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
  }
  if (chat.suggestedQuestions?.length) {
    return NextResponse.json({ questions: chat.suggestedQuestions }, { status: 200 });
  }
  if (chat.status !== "ready") {
    return NextResponse.json({ questions: [] }, { status: 200 });
  }

  try {
    const questions = await suggestQuestions(chat.id, chat.fileName);
    if (questions.length) await db.update(chats).set({ suggestedQuestions: questions }).where(eq(chats.id, chat.id));
    return NextResponse.json({ questions }, { status: 200 });
  } catch (error) {
    console.error(`Chat ${chat.id}: suggestions failed`, error);
    return NextResponse.json({ questions: [] }, { status: 200 });
  }
}
