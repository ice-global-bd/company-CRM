ALTER TABLE "conversations" ADD COLUMN "external_ref" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "customer_last_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "external_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_external_idx" ON "conversations" USING btree ("channel","external_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_external_idx" ON "messages" USING btree ("external_id");