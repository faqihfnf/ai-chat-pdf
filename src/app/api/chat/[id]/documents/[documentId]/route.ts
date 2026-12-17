import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chatDocuments } from "@/db/schema";
import { getOwnedChat, isChatId } from "@/lib/chat-access";
import { getSession } from "@/lib/session";

// Unlinks a document from this chat. The document itself and its own chat stay.
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; documentId: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }
    const { id, documentId } = await params;
    const chat = await getOwnedChat(id, session.user.id);
    if (!chat || !isChatId(documentId)) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }
    await db.delete(chatDocuments).where(and(eq(chatDocuments.chatId, chat.id), eq(chatDocuments.documentId, documentId)));
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Failed to unlink document", error);
    return NextResponse.json({ message: "Dokumen gagal dilepas. Coba lagi." }, { status: 500 });
  }
}
