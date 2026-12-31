import { integer, jsonb, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { chats } from "./chat";

/**
 * One word on a page and its box, in thousandths of the page's width and height from the top
 * left, so it scales with however large the page is shown: [text, x, y, width, height].
 */
export type PageWord = [text: string, x: number, y: number, width: number, height: number];

// Where each word sits on a page, from LlamaParse's OCR, in reading order. Used to highlight
// citations on scanned pages, which have no text layer in the PDF. Removed with the document.
export const pageWords = pgTable(
  "page_words",
  {
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    words: jsonb("words").$type<PageWord[]>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.chatId, table.pageNumber] })]
);
