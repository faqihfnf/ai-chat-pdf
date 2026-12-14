import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { content, chatId } = body;
    if (typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ message: "Message content is required" }, { status: 400 });
    }

    const chat = await getOwnedChat(chatId, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    // Clients may only post their own turns; assistant messages come from the response route.
    const [message] = await db.insert(messages).values({ content, chatId: chat.id, role: "user" }).returning();

    return NextResponse.json(message, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}
