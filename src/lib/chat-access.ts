import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chats } from "@/db/schema";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isChatId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

// Returns the chat only if it belongs to the user. Callers answer 404 for both
// "missing" and "someone else's" so chat ids can't be probed.
export async function getOwnedChat(chatId: unknown, userId: string) {
  if (!isChatId(chatId)) return null;
  const [chat] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
  return chat ?? null;
}
