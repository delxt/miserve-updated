ALTER TYPE "public"."notification_type" ADD VALUE 'scheduled';--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "needed_on" date;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "needed_reminded_on" date;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "message_waiting_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "message_reminded_at" timestamp with time zone;