CREATE TABLE "page_words" (
	"chat_id" uuid NOT NULL,
	"page_number" integer NOT NULL,
	"words" jsonb NOT NULL,
	CONSTRAINT "page_words_chat_id_page_number_pk" PRIMARY KEY("chat_id","page_number")
);
--> statement-breakpoint
ALTER TABLE "page_words" ADD CONSTRAINT "page_words_chat_id_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."chats"("id") ON DELETE cascade ON UPDATE no action;