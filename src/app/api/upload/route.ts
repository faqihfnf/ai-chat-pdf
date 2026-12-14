import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { LoadToPinecone } from "@/lib/pinecone";
import { getSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file");

    // Validate file
    if (!file) {
      return NextResponse.json({ message: "File is required" }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ message: "Invalid file type" }, { status: 400 });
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
        mimeType: file.type,
        status: "ready",
      })
      .returning();

    return NextResponse.json({ message: "File Upload Successfully", chatId: chat.id }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}
