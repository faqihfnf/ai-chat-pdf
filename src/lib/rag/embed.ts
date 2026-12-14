import "server-only";
import { embed, embedMany } from "ai";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documentChunks, EMBEDDING_DIMENSIONS } from "@/db/schema";
import { embeddingModel } from "@/lib/ai";
import type { TextChunk } from "@/lib/rag/chunk";

// Chunks per embedding request and per insert; keeps payloads small and progress steady.
const BATCH_SIZE = 64;

function assertDimensions(vector: number[]) {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Embedding has ${vector.length} dimensions, expected ${EMBEDDING_DIMENSIONS}. Check AI_EMBEDDING_MODEL.`);
  }
  return vector;
}

export async function embedQuery(text: string) {
  const { embedding } = await embed({ model: embeddingModel(), value: text });
  return assertDimensions(embedding);
}

// Replaces every stored chunk of the chat, so a retried ingest never leaves duplicates.
export async function storeChunks(chatId: string, chunks: TextChunk[]) {
  await db.delete(documentChunks).where(eq(documentChunks.chatId, chatId));

  for (let start = 0; start < chunks.length; start += BATCH_SIZE) {
    const batch = chunks.slice(start, start + BATCH_SIZE);
    const { embeddings } = await embedMany({ model: embeddingModel(), values: batch.map((chunk) => chunk.content), maxParallelCalls: 2 });
    await db.insert(documentChunks).values(
      batch.map((chunk, i) => ({
        chatId,
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        embedding: assertDimensions(embeddings[i]),
      })),
    );
  }
  return chunks.length;
}
