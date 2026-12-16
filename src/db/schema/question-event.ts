import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

// One row per question asked, used only for the daily limit. Kept apart from messages so that
// clearing a chat or deleting a document really deletes the text without resetting the limit.
export const questionEvents = pgTable(
  "question_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("question_events_user_id_created_at_idx").on(table.userId, table.createdAt)]
);
