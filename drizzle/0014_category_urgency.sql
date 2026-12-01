ALTER TABLE "categories" ADD COLUMN "priority" "ticket_priority" DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "charter_class" text DEFAULT 'simple' NOT NULL;--> statement-breakpoint
-- Starting values (editable under Admin → Categories). Not touched: other types stay normal / simple.
UPDATE "categories" SET "priority" = 'urgent', "charter_class" = 'complex' WHERE "name" = 'Network › Repair';--> statement-breakpoint
UPDATE "categories" SET "priority" = 'high', "charter_class" = 'complex' WHERE "name" IN ('Hardware › Maintenance', 'Data › Recovery');--> statement-breakpoint
UPDATE "categories" SET "charter_class" = 'complex' WHERE "name" IN ('Network › Setup', 'Network › Maintenance', 'Software › Maintenance');--> statement-breakpoint
UPDATE "categories" SET "priority" = 'low' WHERE "name" = 'Website Content';
