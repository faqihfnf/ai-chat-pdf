import { relations } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uuid, vector } from "drizzle-orm/pg-core";
import { chats } from "./chat";

// Output size of text-embedding-3-small. Changing the embedding model to one
// with a different size needs a migration and a full re-index.
export const EMBEDDING_DIMENSIONS = 1536;

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    pageNumber: integer("page_number"),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("document_chunks_chat_id_idx").on(table.chatId),
    index("document_chunks_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ]
);

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
  chat: one(chats, { fields: [documentChunks.chatId], references: [chats.id] }),
}));

export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;
