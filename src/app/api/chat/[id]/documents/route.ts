import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chatDocuments } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { getLinkedDocuments, MAX_DOCUMENTS_PER_CHAT } from "@/lib/linked-documents";
import { toPublicChat } from "@/lib/public-chat";
import { getSession } from "@/lib/session";

// The extra documents this chat also searches.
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
    const linked = await getLinkedDocuments(chat.id, session.user.id);
    return NextResponse.json(linked.map(toPublicChat), { status: 200 });
  } catch (error) {
    console.error("Failed to load linked documents", error);
    return NextResponse.json({ message: "Daftar dokumen gagal dimuat." }, { status: 500 });
  }
}

// Links one more of the user's own, already indexed documents into this chat.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const body = (await request.json().catch(() => null)) as { documentId?: unknown } | null;
    const document = await getOwnedChat(body?.documentId, session.user.id);
    if (!document) {
      return NextResponse.json({ message: "Dokumen yang mau ditambahkan tidak ditemukan." }, { status: 404 });
    }
    if (document.id === chat.id) {
      return NextResponse.json({ message: "Dokumen ini sudah jadi dokumen utama chat." }, { status: 400 });
    }
    if (document.status !== "ready") {
      return NextResponse.json({ message: "Dokumen itu belum selesai dibaca. Tunggu sampai siap, lalu tambahkan lagi." }, { status: 409 });
    }

    const linked = await getLinkedDocuments(chat.id, session.user.id);
    if (linked.some((item) => item.id === document.id)) {
      return NextResponse.json(linked.map(toPublicChat), { status: 200 });
    }
    if (linked.length + 1 >= MAX_DOCUMENTS_PER_CHAT) {
      return NextResponse.json({ message: `Satu chat bisa memakai maksimal ${MAX_DOCUMENTS_PER_CHAT} dokumen.` }, { status: 409 });
    }

    await db.insert(chatDocuments).values({ chatId: chat.id, documentId: document.id }).onConflictDoNothing();
    return NextResponse.json([...linked, document].map(toPublicChat), { status: 201 });
  } catch (error) {
    console.error("Failed to link document", error);
    return NextResponse.json({ message: "Dokumen gagal ditambahkan. Coba lagi." }, { status: 500 });
  }
}
