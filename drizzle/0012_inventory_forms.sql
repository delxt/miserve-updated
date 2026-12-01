CREATE TYPE "public"."submission_item_status" AS ENUM('pending', 'added', 'updated', 'rejected');--> statement-breakpoint
CREATE TABLE "inventory_forms" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"instructions" text,
	"token" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_forms_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "inventory_submission_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"submission_id" integer NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"serial_no" text,
	"property_no" text,
	"holder_name" text,
	"location" text,
	"condition" text DEFAULT 'serviceable' NOT NULL,
	"notes" text,
	"photo_path" text,
	"status" "submission_item_status" DEFAULT 'pending' NOT NULL,
	"equipment_id" integer,
	"reviewed_by_id" uuid,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "inventory_submissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"department_id" integer,
	"submitter_name" text NOT NULL,
	"submitter_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_forms" ADD CONSTRAINT "inventory_forms_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_submission_items" ADD CONSTRAINT "inventory_submission_items_submission_id_inventory_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."inventory_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_submission_items" ADD CONSTRAINT "inventory_submission_items_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_submission_items" ADD CONSTRAINT "inventory_submission_items_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_submissions" ADD CONSTRAINT "inventory_submissions_form_id_inventory_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."inventory_forms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_submissions" ADD CONSTRAINT "inventory_submissions_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_submission_items_sub_idx" ON "inventory_submission_items" USING btree ("submission_id");--> statement-breakpoint
CREATE INDEX "inventory_submissions_form_idx" ON "inventory_submissions" USING btree ("form_id");