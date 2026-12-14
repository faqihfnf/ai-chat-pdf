import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { deleteNamespace } from "@/lib/pinecone";
import { createDownloadUrl, deleteObject } from "@/lib/r2";
import { getSession } from "@/lib/session";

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

    // The bucket is private: hand out a short-lived link for the PDF viewer instead.
    const fileUrl = chat.status === "uploading" ? null : await createDownloadUrl(chat.fileKey, chat.fileName);
    return NextResponse.json({ ...chat, fileUrl }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}

//# delete
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const [chat] = await db
      .delete(chats)
      .where(and(eq(chats.id, owned.id), eq(chats.userId, session.user.id)))
      .returning();
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    // The row is gone, so leftovers can't be reached; log cleanup failures instead of failing
    // the request (a chat that never finished indexing has no namespace to delete).
    const cleanup = await Promise.allSettled([deleteObject(chat.fileKey), deleteNamespace(chat.id)]);
    for (const result of cleanup) {
      if (result.status === "rejected") console.log(result.reason);
    }

    return NextResponse.json(chat, { status: 200 });
  } catch (error) {
    return NextResponse.json(error, { status: 500 });
  }
}
