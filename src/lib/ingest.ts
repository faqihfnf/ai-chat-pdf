import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { chats, pageWords, type Chat } from "@/db/schema";
import { getParseJob, startParseJob } from "@/lib/llamaparse";
import { readGroundedFile } from "@/lib/page-words";
import { createDownloadUrl } from "@/lib/r2";
import { chunkPages } from "@/lib/rag/chunk";
import { storeChunks } from "@/lib/rag/embed";

// Indexing claimed by a request that then died (timeout, deploy) never finishes on its own.
const STALE_INDEXING_MS = 5 * 60 * 1000;
const FAILED_MESSAGE = "Pedeef tidak bisa membaca PDF ini.";

async function markFailed(chatId: string, errorMessage: string) {
  const [chat] = await db.update(chats).set({ status: "failed", errorMessage, parseJobId: null, updatedAt: new Date() }).where(eq(chats.id, chatId)).returning();
  return chat;
}

// Rows per insert: a page's words are about 10 KB of JSON.
const PAGE_WORDS_BATCH = 10;

// Stores where every word sits on each page, for highlighting citations on scanned pages.
async function savePageWords(chatId: string, groundedUrl: string) {
  const res = await fetch(groundedUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`Grounded items HTTP ${res.status}`);
  const pages = readGroundedFile(await res.text());
  await db.delete(pageWords).where(eq(pageWords.chatId, chatId));
  for (let start = 0; start < pages.length; start += PAGE_WORDS_BATCH) {
    await db.insert(pageWords).values(pages.slice(start, start + PAGE_WORDS_BATCH).map(({ pageNumber, words }) => ({ chatId, pageNumber, words })));
  }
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
    if (Date.now() - chat.updatedAt.getTime() > STALE_INDEXING_MS) return markFailed(chat.id, "Pembacaan dokumen terlalu lama.");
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
    if (chunks.length === 0) return markFailed(chat.id, "Tidak ada teks yang bisa dibaca di PDF ini.");
    await storeChunks(chat.id, chunks);
    // Optional: without word positions, scanned pages only lose their highlight.
    if (job.groundedUrl) await savePageWords(chat.id, job.groundedUrl).catch((error) => console.error(`Chat ${chat.id}: word positions not saved`, error));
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
