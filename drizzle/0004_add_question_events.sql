CREATE TABLE "question_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "question_events" ADD CONSTRAINT "question_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_events_user_id_created_at_idx" ON "question_events" USING btree ("user_id","created_at");--> statement-breakpoint
-- Carry over the last day of questions so the limit does not reset when this ships.
INSERT INTO "question_events" ("user_id", "created_at") SELECT "chats"."user_id", "messages"."created_at" FROM "messages" INNER JOIN "chats" ON "chats"."id" = "messages"."chat_id" WHERE "messages"."role" = 'user' AND "messages"."created_at" > now() - interval '1 day';
