ALTER TABLE "categories" ADD COLUMN "parent_id" integer;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "request_types" text;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "request_type_specify" text;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "action_taken" text;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "further_actions" text;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "remarks" text;