import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { getOwnedChat, isChatId } from "@/lib/chat-access";
import { createDownloadUrl, deleteObject } from "@/lib/r2";
import { toPublicChat } from "@/lib/public-chat";
import { getSession } from "@/lib/session";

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

    // The bucket is private: hand out a short-lived link for the PDF viewer instead.
    const fileUrl = chat.status === "uploading" ? null : await createDownloadUrl(chat.fileKey, chat.fileName);
    return NextResponse.json({ ...toPublicChat(chat), fileUrl }, { status: 200 });
  } catch (error) {
    console.error("Failed to load chat", error);
    return NextResponse.json({ message: "Dokumen gagal dimuat." }, { status: 500 });
  }
}

const MAX_FILE_NAME_LENGTH = 255;

// Renames a document. Only the display name changes; the stored file keeps its key.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const raw = typeof body?.fileName === "string" ? body.fileName.replace(/\s+/g, " ").trim() : "";
    const fileName = raw && !/\.pdf$/i.test(raw) ? `${raw}.pdf` : raw;
    if (!raw || /^\.pdf$/i.test(raw) || fileName.length > MAX_FILE_NAME_LENGTH) {
      return NextResponse.json({ message: `Nama dokumen harus 1 sampai ${MAX_FILE_NAME_LENGTH - 4} karakter.` }, { status: 400 });
    }

    const { id } = await params;
    if (!isChatId(id)) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }
    const [chat] = await db
      .update(chats)
      .set({ fileName })
      .where(and(eq(chats.id, id), eq(chats.userId, session.user.id)))
      .returning();
    if (!chat) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json(toPublicChat(chat), { status: 200 });
  } catch (error) {
    console.error("Failed to rename chat", error);
    return NextResponse.json({ message: "Nama dokumen gagal diubah." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const [chat] = await db
      .delete(chats)
      .where(and(eq(chats.id, owned.id), eq(chats.userId, session.user.id)))
      .returning();
    if (!chat) {
      return NextResponse.json({ message: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    // Chunks and messages go with the row (cascade). The row is gone, so a leftover object
    // can't be reached; log a failed cleanup instead of failing the request.
    await deleteObject(chat.fileKey).catch((error) => console.error(`Failed to delete ${chat.fileKey}`, error));

    return NextResponse.json({ id: chat.id }, { status: 200 });
  } catch (error) {
    console.error("Failed to delete chat", error);
    return NextResponse.json({ message: "Dokumen gagal dihapus." }, { status: 500 });
  }
}
