CREATE TYPE "public"."tool_run_status" AS ENUM('uploading', 'processing', 'done', 'failed');--> statement-breakpoint
CREATE TABLE "tool_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"tool" text NOT NULL,
	"status" "tool_run_status" DEFAULT 'uploading' NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"output_size" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tool_runs" ADD CONSTRAINT "tool_runs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tool_runs_user_id_created_at_idx" ON "tool_runs" USING btree ("user_id","created_at");