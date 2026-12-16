import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { startIngestion } from "@/lib/ingest";
import { deleteObject, getObjectBytes, getObjectInfo } from "@/lib/r2";
import { getSession } from "@/lib/session";

const PDF_MAGIC = "%PDF-";

async function hasPdfHeader(key: string) {
  const head = await getObjectBytes(key, { start: 0, end: PDF_MAGIC.length - 1 });
  return String.fromCharCode(...head) === PDF_MAGIC;
}

// Called by the browser after its PUT to R2 succeeds.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    // Only one request may move a chat out of "uploading", so retries can't index twice.
    const [chat] = await db
      .update(chats)
      .set({ status: "processing", updatedAt: new Date() })
      .where(and(eq(chats.id, owned.id), eq(chats.userId, session.user.id), eq(chats.status, "uploading")))
      .returning();
    if (!chat) {
      return NextResponse.json({ message: "Upload ini sudah diproses." }, { status: 409 });
    }

    // From here on the chat must leave "processing" whatever happens, or it would sit there forever.
    try {
      // The browser could have sent anything to the signed URL; check what actually landed.
      const object = await getObjectInfo(chat.fileKey);
      const valid = object !== null && object.size === chat.fileSize && (await hasPdfHeader(chat.fileKey));
      if (!valid) {
        await db.delete(chats).where(eq(chats.id, chat.id));
        if (object) await deleteObject(chat.fileKey).catch((error) => console.error(`Failed to delete ${chat.fileKey}`, error));
        return NextResponse.json({ message: object ? "Hanya file PDF yang didukung." : "File belum terunggah. Coba lagi." }, { status: 400 });
      }

      // Parsing runs at LlamaParse; status polling picks the result up and indexes it.
      const started = await startIngestion(chat);
      if (started.status === "failed") {
        return NextResponse.json({ message: "Pedeef tidak bisa membaca PDF ini. Hapus dokumen ini lalu unggah file lain." }, { status: 422 });
      }
      return NextResponse.json({ id: started.id, status: started.status }, { status: 202 });
    } catch (error) {
      console.error(`Failed to verify upload for chat ${chat.id}`, error);
      await db
        .update(chats)
        .set({ status: "failed", errorMessage: "We could not read this PDF.", updatedAt: new Date() })
        .where(eq(chats.id, chat.id));
      return NextResponse.json({ message: "Pedeef tidak bisa membaca PDF ini. Hapus dokumen ini lalu unggah file lain." }, { status: 422 });
    }
  } catch (error) {
    console.error("Failed to complete upload", error);
    return NextResponse.json({ message: "Upload gagal diselesaikan. Coba lagi." }, { status: 500 });
  }
}
