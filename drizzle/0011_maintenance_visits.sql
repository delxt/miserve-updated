ALTER TABLE "maintenance_grid" ADD COLUMN "total_units" integer;--> statement-breakpoint
ALTER TABLE "maintenance_grid" ADD COLUMN "maintained_units" integer;--> statement-breakpoint
ALTER TABLE "maintenance_grid" ADD COLUMN "visited_on" date;--> statement-breakpoint
ALTER TABLE "maintenance_grid" ADD COLUMN "notes" text;