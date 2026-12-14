import "server-only";
import { and, count, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import { chats, messages, toolRuns } from "@/db/schema";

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

// Failed runs do not count, so a user is not charged for an error on our side or iLovePDF's.
// Abandoned uploads do, so the limit also caps how much a user can put into storage.
export async function toolRunsInLastDay(userId: string, tool: string) {
  const [{ total }] = await db
    .select({ total: count() })
    .from(toolRuns)
    .where(and(eq(toolRuns.userId, userId), eq(toolRuns.tool, tool), ne(toolRuns.status, "failed"), gt(toolRuns.createdAt, new Date(Date.now() - DAY_MS))));
  return total;
}
