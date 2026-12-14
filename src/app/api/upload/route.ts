import { count, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { LoadToPinecone } from "@/lib/pinecone";
import { getSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { MAX_DOCUMENTS_PER_USER, MAX_PDF_SIZE_BYTES, MAX_PDF_SIZE_MB } from "@/lib/upload-limits";

const PDF_MAGIC = "%PDF-";

async function isPdf(file: File) {
  const declaredPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!declaredPdf) return false;
  const head = new Uint8Array(await file.slice(0, PDF_MAGIC.length).arrayBuffer());
  return String.fromCharCode(...head) === PDF_MAGIC;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const [{ total }] = await db.select({ total: count() }).from(chats).where(eq(chats.userId, session.user.id));
    if (total >= MAX_DOCUMENTS_PER_USER) {
      return NextResponse.json({ message: `You can only have ${MAX_DOCUMENTS_PER_USER} documents. Delete one to upload another.` }, { status: 403 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file");

    // Validate file
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ message: "File is required" }, { status: 400 });
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      return NextResponse.json({ message: `File is larger than ${MAX_PDF_SIZE_MB} MB` }, { status: 413 });
    }

    if (!(await isPdf(file))) {
      return NextResponse.json({ message: "Only PDF files are supported" }, { status: 415 });
    }

    // The storage key doubles as the vector namespace until storage moves to R2.
    const fileKey = `${file.name}-${Date.now()}`;
    const bucketName = "documents";

    // Upload file to supabase
    const { error } = await supabase.storage.from(bucketName).upload(fileKey, file);

    if (error) {
      console.log(error);
      return NextResponse.json(error, { status: 500 });
    }

    // Upload to pinecone
    await LoadToPinecone(fileKey);

    // Indexing above is synchronous, so the chat is ready once it is saved.
    const [chat] = await db
      .insert(chats)
      .values({
        userId: session.user.id,
        fileName: file.name,
        fileKey,
        fileSize: file.size,
        mimeType: "application/pdf",
        status: "ready",
      })
      .returning();

    return NextResponse.json({ message: "File Upload Successfully", chatId: chat.id }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}
