import { relations } from "drizzle-orm";
import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

// uploading:  row created, browser is uploading the PDF to storage
// processing: PDF is being parsed and indexed
// ready:      chunks are indexed, the chat can be used
// failed:     parsing or indexing failed, see errorMessage
export const chatStatus = pgEnum("chat_status", ["uploading", "processing", "ready", "failed"]);

export const messageRole = pgEnum("message_role", ["user", "assistant"]);

/**
 * A retrieved passage an answer was based on; the viewer highlights it when its page is cited.
 * document is the passage's number in that answer's document list (1 = the chat's own document)
 * and documentId the chats row it came from. Older answers have neither: they are document 1.
 */
export type CitationSource = { page: number; text: string; document?: number; documentId?: string };

export const chats = pgTable(
  "chats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    fileKey: text("file_key").notNull().unique(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    status: chatStatus("status").notNull().default("uploading"),
    parseJobId: text("parse_job_id"),
    pageCount: integer("page_count"),
    errorMessage: text("error_message"),
    // Starter questions written by the model from the document's opening chunks; null until
    // the chat is first opened after indexing (see /api/chat/[id]/suggestions).
    suggestedQuestions: jsonb("suggested_questions").$type<string[]>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("chats_user_id_created_at_idx").on(table.userId, table.createdAt)]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    role: messageRole("role").notNull(),
    content: text("content").notNull(),
    // Assistant messages only: the passages given to the model for this answer.
    sources: jsonb("sources").$type<CitationSource[]>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("messages_chat_id_created_at_idx").on(table.chatId, table.createdAt)]
);

export const chatsRelations = relations(chats, ({ one, many }) => ({
  user: one(user, { fields: [chats.userId], references: [user.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  chat: one(chats, { fields: [messages.chatId], references: [chats.id] }),
}));

export type Chat = typeof chats.$inferSelect;
export type NewChat = typeof chats.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
