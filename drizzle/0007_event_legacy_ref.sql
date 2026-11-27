ALTER TABLE "ticket_events" ADD COLUMN "legacy_ref" text;--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_events_legacy_idx" ON "ticket_events" USING btree ("ticket_id","legacy_ref");