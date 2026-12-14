import { eq } from "drizzle-orm";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chats, messages } from "@/db/schema";
import { getContext } from "@/lib/context";
import { llm } from "@/lib/gemini";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, chatId } = body;

    // The vector namespace comes from the stored chat, not from the client.
    const [chat] = await db.select({ fileKey: chats.fileKey }).from(chats).where(eq(chats.id, chatId));
    if (!chat) {
      return NextResponse.json({ message: "Chat not found" }, { status: 404 });
    }

    const context = await getContext(message, chat.fileKey);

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
      chatId,
    });
    return NextResponse.json({ message: content, role: "assistant" }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(error, { status: 500 });
  }
}
