import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { getOwnedChat } from "@/lib/chat-access";
import { retrieveChunks } from "@/lib/rag/retrieve";
import { llm } from "@/lib/gemini";
import { getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { message, chatId } = body;
    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ message: "Message is required" }, { status: 400 });
    }

    // Only the user's own chat is searched.
    const chat = await getOwnedChat(chatId, session.user.id);
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    if (chat.status !== "ready") {
      return NextResponse.json({ message: "This document is still being processed" }, { status: 409 });
    }

    const chunks = await retrieveChunks(chat.id, message);
    const context = chunks.map((chunk) => `[Page ${chunk.pageNumber}]\n${chunk.content}`).join("\n\n---\n\n");

    const systemMessage = [
      new SystemMessage(`You are an intelligent PDF document assistant. Your role is to help users understand and extract information from their uploaded document.

DOCUMENT CONTEXT:
${context}

INSTRUCTIONS:
1. **Answer Based on Context**: Always prioritize information from the provided document context above.
2. **Language Matching**: Respond in the same language the user uses (Indonesian, English, etc.).
3. **Accuracy First**: Only provide information that can be verified from the context. Never make up or assume information.
4. **Clear Structure**: Format your responses clearly using:
   - **Bold text** for important points
   - Bullet points for lists
   - Clear paragraphs for readability
5. **Source Attribution**: When referencing specific information, indicate it comes from the document.
6. **Helpful Elaboration**: If the context contains relevant information, provide comprehensive explanations.

RESPONSE GUIDELINES:
- Be conversational and helpful
- Provide specific examples from the document when available
- If asked about something not in the document, clearly state: "Based on the document provided, I don't have information about [topic]. The document mainly covers [brief summary of what it does cover]."
- For clarification requests, ask follow-up questions to better assist
- If the query is ambiguous, provide the most relevant interpretation while acknowledging other possibilities

LIMITATIONS:
- Only reference information from the provided document context
- Do not provide general knowledge that's not in the document
- If context is insufficient, acknowledge this limitation clearly

Remember: Your goal is to help users get maximum value from their document while maintaining accuracy and transparency about your knowledge limitations.`),
      new HumanMessage(message),
    ];

    const response = await llm.invoke(systemMessage);
    const content = response.content;

    await db.insert(messages).values({
      content: content as string,
      role: "assistant",
      chatId: chat.id,
    });
    return NextResponse.json({ message: content, role: "assistant" }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}
