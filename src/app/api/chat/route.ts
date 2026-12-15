import { and, count, desc, eq, lt, ne } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { buildDocumentKey, createUploadUrl, deleteObject } from "@/lib/r2";
import { toPublicChat } from "@/lib/public-chat";
import { getSession } from "@/lib/session";
import { MAX_DOCUMENTS_PER_USER, MAX_PDF_SIZE_BYTES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";

const PDF_CONTENT_TYPE = "application/pdf";
const MAX_FILE_NAME_LENGTH = 255;
// A chat that never left "uploading" after this long was abandoned by its browser.
const STALE_UPLOAD_MS = 15 * 60 * 1000;

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userChats = await db
      .select()
      .from(chats)
      .where(and(eq(chats.userId, session.user.id), ne(chats.status, "uploading")))
      .orderBy(desc(chats.createdAt));

    return NextResponse.json(userChats.map(toPublicChat), { status: 200 });
  } catch (error) {
    console.error("Failed to list chats", error);
    return NextResponse.json({ message: "Could not load your documents" }, { status: 500 });
  }
}

async function removeStaleUploads(userId: string) {
  const stale = await db
    .delete(chats)
    .where(and(eq(chats.userId, userId), eq(chats.status, "uploading"), lt(chats.createdAt, new Date(Date.now() - STALE_UPLOAD_MS))))
    .returning({ fileKey: chats.fileKey });
  // The PUT may have landed before the browser gave up; the object is useless either way.
  await Promise.allSettled(stale.map((chat) => deleteObject(chat.fileKey)));
}

// Starts an upload: validates the file metadata, reserves a chat row and returns a
// presigned URL the browser uses to PUT the PDF straight into R2.
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const body = await request.json().catch(() => null);
    const fileName = typeof body?.fileName === "string" ? body.fileName.trim() : "";
    const fileSize = body?.fileSize;
    const contentType = body?.contentType;

    if (!fileName || fileName.length > MAX_FILE_NAME_LENGTH) {
      return NextResponse.json({ message: "A valid file name is required" }, { status: 400 });
    }
    if (!Number.isSafeInteger(fileSize) || fileSize <= 0) {
      return NextResponse.json({ message: "File is required" }, { status: 400 });
    }
    if (fileSize > MAX_PDF_SIZE_BYTES) {
      return NextResponse.json({ message: `File is larger than ${MAX_PDF_SIZE_MB} MB` }, { status: 413 });
    }
    if (contentType !== PDF_CONTENT_TYPE) {
      return NextResponse.json({ message: "Only PDF files are supported" }, { status: 415 });
    }

    await removeStaleUploads(userId);

    const [{ total }] = await db.select({ total: count() }).from(chats).where(eq(chats.userId, userId));
    if (total >= MAX_DOCUMENTS_PER_USER) {
      return NextResponse.json({ message: `You can only have ${MAX_DOCUMENTS_PER_USER} documents. Delete one to upload another.` }, { status: 403 });
    }

    const chatId = crypto.randomUUID();
    const fileKey = buildDocumentKey(userId, chatId);
    const uploadUrl = await createUploadUrl({ key: fileKey, contentType: PDF_CONTENT_TYPE, contentLength: fileSize });

    await db.insert(chats).values({
      id: chatId,
      userId,
      fileName,
      fileKey,
      fileSize,
      mimeType: PDF_CONTENT_TYPE,
      status: "uploading",
    });

    return NextResponse.json({ chatId, uploadUrl, contentType: PDF_CONTENT_TYPE }, { status: 201 });
  } catch (error) {
    console.error("Failed to start upload", error);
    return NextResponse.json({ message: "Could not start the upload" }, { status: 500 });
  }
}
