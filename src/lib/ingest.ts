import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chats, type Chat } from "@/db/schema";
import { getParseJob, startParseJob } from "@/lib/llamaparse";
import { createDownloadUrl } from "@/lib/r2";
import { chunkPages } from "@/lib/rag/chunk";
import { storeChunks } from "@/lib/rag/embed";

// Indexing claimed by a request that then died (timeout, deploy) never finishes on its own.
const STALE_INDEXING_MS = 5 * 60 * 1000;
const FAILED_MESSAGE = "We could not read this PDF.";

async function markFailed(chatId: string, errorMessage: string) {
  const [chat] = await db.update(chats).set({ status: "failed", errorMessage, parseJobId: null, updatedAt: new Date() }).where(eq(chats.id, chatId)).returning();
  return chat;
}

// Hands the stored PDF to LlamaParse and records the job on the chat.
export async function startIngestion(chat: Chat) {
  try {
    const jobId = await startParseJob(await createDownloadUrl(chat.fileKey, chat.fileName));
    const [updated] = await db.update(chats).set({ parseJobId: jobId, updatedAt: new Date() }).where(eq(chats.id, chat.id)).returning();
    return updated;
  } catch (error) {
    console.error(`Chat ${chat.id}: could not start parsing`, error);
    return markFailed(chat.id, FAILED_MESSAGE);
  }
}

// Moves a "processing" chat forward by one step and returns its latest state. Called from
// status polling, so no webhook or background worker is needed.
//   parseJobId set  -> LlamaParse is still working, or done and waiting to be indexed
//   parseJobId null -> another request claimed the indexing and is running it
export async function advanceIngestion(chat: Chat): Promise<Chat> {
  if (chat.status !== "processing") return chat;

  if (!chat.parseJobId) {
    if (Date.now() - chat.updatedAt.getTime() > STALE_INDEXING_MS) return markFailed(chat.id, "Indexing took too long. Delete it and try again.");
    return chat;
  }

  const job = await getParseJob(chat.parseJobId);
  if (job.status === "pending") return chat;
  if (job.status === "failed") {
    console.error(`Parse job ${chat.parseJobId} failed: ${job.error}`);
    return markFailed(chat.id, FAILED_MESSAGE);
  }

  // Clearing the job id is the claim: only one poll can match it, so indexing runs once.
  const [claimed] = await db
    .update(chats)
    .set({ parseJobId: null, updatedAt: new Date() })
    .where(and(eq(chats.id, chat.id), eq(chats.status, "processing"), eq(chats.parseJobId, chat.parseJobId)))
    .returning();
  if (!claimed) {
    const [current] = await db.select().from(chats).where(eq(chats.id, chat.id));
    return current ?? chat;
  }

  try {
    const chunks = chunkPages(job.pages);
    if (chunks.length === 0) return markFailed(chat.id, "No readable text was found in this PDF.");
    await storeChunks(chat.id, chunks);
    const [ready] = await db
      .update(chats)
      .set({ status: "ready", pageCount: job.pages.length, errorMessage: null, updatedAt: new Date() })
      .where(eq(chats.id, chat.id))
      .returning();
    return ready;
  } catch (error) {
    console.error(`Chat ${chat.id}: indexing failed`, error);
    return markFailed(chat.id, FAILED_MESSAGE);
  }
}
