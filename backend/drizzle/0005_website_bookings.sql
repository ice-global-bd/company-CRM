ALTER TABLE "appointments" ADD COLUMN "external_ref" text;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "external_updated_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_external_idx" ON "appointments" USING btree ("external_ref");