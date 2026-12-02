ALTER TYPE "public"."notification_type" ADD VALUE 'update';--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "body" text;