import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

// uploading:  row created, browser is uploading the input to storage
// processing: the external service is working on it
// done:       output is in storage
// failed:     not counted towards the daily limit
export const toolRunStatus = pgEnum("tool_run_status", ["uploading", "processing", "done", "failed"]);

// One row per server-side tool run (currently only compress), used for the daily limit.
export const toolRuns = pgTable(
  "tool_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tool: text("tool").notNull(),
    status: toolRunStatus("status").notNull().default("uploading"),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    outputSize: integer("output_size"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("tool_runs_user_id_created_at_idx").on(table.userId, table.createdAt)]
);

export type ToolRun = typeof toolRuns.$inferSelect;
