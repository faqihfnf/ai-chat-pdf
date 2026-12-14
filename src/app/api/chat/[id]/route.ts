import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats } from "@/db/schema";
import { deleteNamespace } from "@/lib/pinecone";
import { supabase } from "@/lib/supabase";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [chat] = await db.select().from(chats).where(eq(chats.id, id));
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    const { data } = supabase.storage.from("documents").getPublicUrl(chat.fileKey);
    return NextResponse.json({ ...chat, fileUrl: data.publicUrl }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}

//# delete
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [chat] = await db.delete(chats).where(eq(chats.id, id)).returning();
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    //# delete from supabase
    await supabase.storage.from("documents").remove([chat.fileKey]);

    //# delete from pinecone
    await deleteNamespace(chat.fileKey);

    return NextResponse.json(chat, { status: 200 });
  } catch (error) {
    return NextResponse.json(error, { status: 500 });
  }
}
