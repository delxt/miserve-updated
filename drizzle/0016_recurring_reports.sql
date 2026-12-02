CREATE TABLE "recurring_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"automated_on" date,
	"system" text,
	"notes" text,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recurring_reports" ADD CONSTRAINT "recurring_reports_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;