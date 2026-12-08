ALTER TABLE "attachments" ADD COLUMN "event_id" integer;--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_event_id_ticket_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."ticket_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Files sent with a reply belong to that reply: the comment saved just before the file.
UPDATE "attachments" a SET "event_id" = (
  SELECT e."id" FROM "ticket_events" e
  WHERE e."ticket_id" = a."ticket_id" AND e."type" = 'comment'
    AND e."created_at" <= a."created_at" AND e."created_at" >= a."created_at" - interval '60 seconds'
  ORDER BY e."created_at" DESC, e."id" DESC LIMIT 1
) WHERE a."event_id" IS NULL;--> statement-breakpoint
-- Action taken now follows the status; fill it in for requests that have none yet.
UPDATE "tickets" SET "action_taken" = 'Approved'
  WHERE "status" IN ('resolved', 'closed') AND coalesce("action_taken", '') IN ('', '[]');--> statement-breakpoint
UPDATE "tickets" SET "action_taken" = 'For Evaluation / Review / Diagnosis'
  WHERE "status" IN ('assigned', 'in_progress', 'on_hold') AND coalesce("action_taken", '') IN ('', '[]');
