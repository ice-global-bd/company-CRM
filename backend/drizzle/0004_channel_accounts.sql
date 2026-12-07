CREATE TABLE "channel_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"channel" text NOT NULL,
	"name" text NOT NULL,
	"external_id" text NOT NULL,
	"display" text,
	"token_encrypted" text NOT NULL,
	"token_hint" text NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"member_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checked_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL
);
--> statement-breakpoint
DROP INDEX "conversations_external_idx";--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "account_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "channel_accounts_external_key" ON "channel_accounts" USING btree ("channel","external_id");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_account_id_channel_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."channel_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_external_idx" ON "conversations" USING btree ("channel","account_id","external_ref");--> statement-breakpoint
ALTER TABLE "channel_accounts" ENABLE ROW LEVEL SECURITY;