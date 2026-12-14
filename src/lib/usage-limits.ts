import "server-only";
import { and, count, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { chats, messages } from "@/db/schema";

/** Questions a user may ask per rolling 24 hours, across all their documents. */
export const MAX_MESSAGES_PER_DAY = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

// A rolling window needs no timezone and no reset job: it counts the user's own questions
// sent in the last 24 hours.
export async function messagesSentInLastDay(userId: string) {
  const [{ total }] = await db
    .select({ total: count() })
    .from(messages)
    .innerJoin(chats, eq(messages.chatId, chats.id))
    .where(and(eq(chats.userId, userId), eq(messages.role, "user"), gt(messages.createdAt, new Date(Date.now() - DAY_MS))));
  return total;
}
