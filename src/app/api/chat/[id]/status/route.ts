import { NextRequest, NextResponse } from "next/server";
import { getOwnedChat } from "@/lib/chat-access";
import { advanceIngestion } from "@/lib/ingest";
import { getSession } from "@/lib/session";

// The poll that finds a finished parse job embeds the whole document inside this request.
export const maxDuration = 300;

// Polled by the chat page while a document is processing. Each call also advances ingestion.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const { id } = await params;
    const owned = await getOwnedChat(id, session.user.id);
    if (!owned) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const chat = await advanceIngestion(owned);
    return NextResponse.json({ id: chat.id, status: chat.status, pageCount: chat.pageCount, errorMessage: chat.errorMessage }, { status: 200 });
  } catch (error) {
    console.error("Failed to check document status", error);
    return NextResponse.json({ message: "Status dokumen gagal diperiksa." }, { status: 500 });
  }
}
