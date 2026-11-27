CREATE TYPE "public"."checklist_status" AS ENUM('draft', 'completed', 'reviewed');--> statement-breakpoint
CREATE TYPE "public"."equipment_status" AS ENUM('active', 'inactive', 'in_repair', 'retired');--> statement-breakpoint
CREATE TYPE "public"."maintenance_grid_status" AS ENUM('planned', 'done');--> statement-breakpoint
CREATE TYPE "public"."repair_status" AS ENUM('pending', 'in_progress', 'completed', 'on_hold');--> statement-breakpoint
CREATE TYPE "public"."repair_type" AS ENUM('repair', 'maintenance', 'replacement', 'inspection');--> statement-breakpoint
CREATE TYPE "public"."reset_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "equipment" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"serial_no" text,
	"model" text,
	"property_no" text,
	"department_id" integer,
	"holder_name" text,
	"holder_id" uuid,
	"released_at" timestamp with time zone,
	"expected_return_at" timestamp with time zone,
	"status" "equipment_status" DEFAULT 'active' NOT NULL,
	"location" text,
	"description" text,
	"notes" text,
	"fund_cluster" text,
	"purchase_date" date,
	"purchase_cost" numeric(12, 2),
	"current_value" numeric(12, 2),
	"photo_path" text,
	"legacy_id" integer,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_legacy_id_unique" UNIQUE("legacy_id")
);
--> statement-breakpoint
CREATE TABLE "equipment_repairs" (
	"id" serial PRIMARY KEY NOT NULL,
	"equipment_id" integer,
	"equipment_name" text NOT NULL,
	"equipment_serial" text,
	"equipment_type" text,
	"ticket_id" integer,
	"issue" text,
	"type" "repair_type" DEFAULT 'repair' NOT NULL,
	"technician_name" text NOT NULL,
	"technician_id" uuid,
	"status" "repair_status" DEFAULT 'pending' NOT NULL,
	"cost_estimate" numeric(12, 2),
	"actual_cost" numeric(12, 2),
	"parts_replaced" text,
	"notes" text,
	"location" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"legacy_id" integer,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_repairs_legacy_id_unique" UNIQUE("legacy_id")
);
--> statement-breakpoint
CREATE TABLE "ict_checklist_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"checklist_id" integer NOT NULL,
	"section" text NOT NULL,
	"text" text NOT NULL,
	"checked" boolean DEFAULT false NOT NULL,
	"remarks" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ict_checklists" (
	"id" serial PRIMARY KEY NOT NULL,
	"department" text NOT NULL,
	"department_id" integer,
	"property_no" text,
	"fund_cluster" text,
	"checked_by_id" uuid,
	"checked_by_name" text NOT NULL,
	"check_date" date NOT NULL,
	"status" "checklist_status" DEFAULT 'draft' NOT NULL,
	"notes" text,
	"legacy_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ict_checklists_legacy_id_unique" UNIQUE("legacy_id")
);
--> statement-breakpoint
CREATE TABLE "maintenance_grid" (
	"id" serial PRIMARY KEY NOT NULL,
	"department_id" integer NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"status" "maintenance_grid_status" DEFAULT 'planned' NOT NULL,
	"created_by_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maintenance_offices" (
	"department_id" integer PRIMARY KEY NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maintenance_prepared" (
	"year" integer PRIMARY KEY NOT NULL,
	"prepared_by" text,
	"position" text,
	"prepared_date" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"email" text NOT NULL,
	"reason" text,
	"status" "reset_status" DEFAULT 'pending' NOT NULL,
	"admin_notes" text,
	"handled_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ticket_reads" (
	"user_id" uuid NOT NULL,
	"ticket_id" integer NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_reads_user_id_ticket_id_pk" PRIMARY KEY("user_id","ticket_id")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "google_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "must_change_password" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_holder_id_users_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_repairs" ADD CONSTRAINT "equipment_repairs_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_repairs" ADD CONSTRAINT "equipment_repairs_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_repairs" ADD CONSTRAINT "equipment_repairs_technician_id_users_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_repairs" ADD CONSTRAINT "equipment_repairs_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ict_checklist_items" ADD CONSTRAINT "ict_checklist_items_checklist_id_ict_checklists_id_fk" FOREIGN KEY ("checklist_id") REFERENCES "public"."ict_checklists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ict_checklists" ADD CONSTRAINT "ict_checklists_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ict_checklists" ADD CONSTRAINT "ict_checklists_checked_by_id_users_id_fk" FOREIGN KEY ("checked_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_grid" ADD CONSTRAINT "maintenance_grid_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_grid" ADD CONSTRAINT "maintenance_grid_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_offices" ADD CONSTRAINT "maintenance_offices_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_handled_by_id_users_id_fk" FOREIGN KEY ("handled_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reads" ADD CONSTRAINT "ticket_reads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reads" ADD CONSTRAINT "ticket_reads_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_department_idx" ON "equipment" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "equipment_repairs_equipment_idx" ON "equipment_repairs" USING btree ("equipment_id");--> statement-breakpoint
CREATE INDEX "ict_checklist_items_checklist_idx" ON "ict_checklist_items" USING btree ("checklist_id");--> statement-breakpoint
CREATE UNIQUE INDEX "maintenance_grid_cell_idx" ON "maintenance_grid" USING btree ("department_id","year","month");