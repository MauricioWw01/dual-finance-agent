ALTER TABLE "users" ADD COLUMN "watermark_data" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "watermark_mime" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "watermark_version" integer DEFAULT 0 NOT NULL;