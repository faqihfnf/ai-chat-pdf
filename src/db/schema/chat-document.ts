import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";
import { chats } from "./chat";

// Extra documents a chat can search besides its own. Each document is a chats row, so a link is
// a pair of rows owned by the same user (checked by the API). Messages stay on the main chat.
// Deleting either document removes the link.
export const chatDocuments = pgTable(
  "chat_documents",
  {
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.chatId, table.documentId] }),
    index("chat_documents_document_id_idx").on(table.documentId),
    check("chat_documents_not_self", sql`${table.chatId} <> ${table.documentId}`),
  ]
);

export type ChatDocument = typeof chatDocuments.$inferSelect;
