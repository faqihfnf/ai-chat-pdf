import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { LoadToPinecone } from "@/lib/pinecone";
import { deleteObject, getObjectBytes, getObjectInfo } from "@/lib/r2";
import { getSession } from "@/lib/session";

// Indexing runs inside this request until ingest moves to LlamaParse in phase 5.
export const maxDuration = 300;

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
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const owned = await getOwnedChat(id, session.user.id);
    if (!owned) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    // Only one request may move a chat out of "uploading", so retries can't index twice.
    const [chat] = await db
      .update(chats)
      .set({ status: "processing", updatedAt: new Date() })
      .where(and(eq(chats.id, owned.id), eq(chats.userId, session.user.id), eq(chats.status, "uploading")))
      .returning();
    if (!chat) {
      return NextResponse.json({ message: `Upload already ${owned.status}` }, { status: 409 });
    }

    // From here on the chat must leave "processing" whatever happens, or it would sit there forever.
    try {
      // The browser could have sent anything to the signed URL; check what actually landed.
      const object = await getObjectInfo(chat.fileKey);
      const valid = object !== null && object.size === chat.fileSize && (await hasPdfHeader(chat.fileKey));
      if (!valid) {
        await db.delete(chats).where(eq(chats.id, chat.id));
        if (object) await deleteObject(chat.fileKey).catch((error) => console.log(error));
        return NextResponse.json({ message: object ? "Only PDF files are supported" : "Upload not found, please try again" }, { status: 400 });
      }

      const { pageCount } = await LoadToPinecone({ namespace: chat.id, fileKey: chat.fileKey });
      const [ready] = await db.update(chats).set({ status: "ready", pageCount, updatedAt: new Date() }).where(eq(chats.id, chat.id)).returning();
      return NextResponse.json(ready, { status: 200 });
    } catch (error) {
      console.log(error);
      await db
        .update(chats)
        .set({ status: "failed", errorMessage: "We could not read this PDF.", updatedAt: new Date() })
        .where(eq(chats.id, chat.id));
      return NextResponse.json({ message: "We could not read this PDF. Delete it and try another file." }, { status: 422 });
    }
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: "Could not finish the upload" }, { status: 500 });
  }
}
