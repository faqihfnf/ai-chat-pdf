import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { embedQuery } from "@/lib/rag/embed";

export type RetrievedChunk = { content: string; pageNumber: number; chunkIndex: number; similarity: number };

const DEFAULT_TOP_K = 8;
// text-embedding-3-small scores related passages lower than older models; below this is noise.
const DEFAULT_MIN_SIMILARITY = 0.25;

// Finds the chunks of one chat closest to the query. The MATERIALIZED CTE makes Postgres
// filter by chat first and rank exactly, instead of an HNSW scan over every document that
// can return fewer than topK rows once other chats' chunks are filtered out. A chat has at
// most a few hundred chunks, so the exact ranking stays cheap.
export async function retrieveChunks(chatId: string, query: string, { topK = DEFAULT_TOP_K, minSimilarity = DEFAULT_MIN_SIMILARITY } = {}) {
  const vector = JSON.stringify(await embedQuery(query));
  const result = await db.execute<RetrievedChunk>(sql`
    with chat_chunks as materialized (
      select content, page_number, chunk_index, embedding
      from document_chunks
      where chat_id = ${chatId}
    )
    select content,
           page_number as "pageNumber",
           chunk_index as "chunkIndex",
           1 - (embedding <=> ${vector}::vector) as similarity
    from chat_chunks
    order by embedding <=> ${vector}::vector
    limit ${topK}
  `);
  return result.rows.filter((chunk) => chunk.similarity >= minSimilarity);
}
