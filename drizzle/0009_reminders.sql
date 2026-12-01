ALTER TYPE "public"."notification_type" ADD VALUE 'reminder';--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "last_reminded_at" timestamp with time zone;