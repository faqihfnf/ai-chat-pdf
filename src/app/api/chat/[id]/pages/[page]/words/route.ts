import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { pageWords } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { getSession } from "@/lib/session";

// Where each word sits on one page, for highlighting a citation on a scanned page. Documents
// parsed before word positions were stored get an empty list.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string; page: string }> }) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk memakai chat." }, { status: 401 });
    }

    const { id, page } = await params;
    const pageNumber = Number(page);
    const owned = await getOwnedChat(id, session.user.id);
    if (!owned || !Number.isInteger(pageNumber) || pageNumber < 1) {
      return NextResponse.json({ message: "Halaman tidak ditemukan." }, { status: 404 });
    }

    const [row] = await db
      .select({ words: pageWords.words })
      .from(pageWords)
      .where(and(eq(pageWords.chatId, owned.id), eq(pageWords.pageNumber, pageNumber)));
    // Word positions never change after parsing, so the browser may keep them for a while.
    return NextResponse.json({ words: row?.words ?? [] }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("Failed to load page words", error);
    return NextResponse.json({ message: "Posisi kata gagal dimuat." }, { status: 500 });
  }
}
