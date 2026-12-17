import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatDocuments, chats } from "@/db/schema";

/** The main document plus up to four linked ones. */
export const MAX_DOCUMENTS_PER_CHAT = 5;

// The documents linked into a chat, oldest link first, limited to the user's own rows so a
// link can never expose someone else's document.
export async function getLinkedDocuments(chatId: string, userId: string) {
  const rows = await db
    .select({ document: chats })
    .from(chatDocuments)
    .innerJoin(chats, eq(chats.id, chatDocuments.documentId))
    .where(and(eq(chatDocuments.chatId, chatId), eq(chats.userId, userId)))
    .orderBy(asc(chatDocuments.createdAt));
  return rows.map((row) => row.document);
}
