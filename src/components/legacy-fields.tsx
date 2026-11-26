import type { Ticket } from "@/db/schema";

function list(json: string | null) {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [String(v)];
  } catch {
    return [json];
  }
}

/**
 * Fields carried over from the original MIServe: every request type the requester
 * ticked, the "Others" text, and the MIS office's action taken / further actions / remarks.
 */
export function LegacyFields({
  ticket,
  showStaffNotes = true,
}: {
  ticket: Pick<Ticket, "requestTypes" | "requestTypeSpecify" | "actionTaken" | "furtherActions" | "remarks">;
  showStaffNotes?: boolean;
}) {
  const types = list(ticket.requestTypes);
  const rows: [string, string][] = [];
  if (types.length) rows.push(["Request types", types.join(", ")]);
  if (ticket.requestTypeSpecify) rows.push(["Others (specify)", ticket.requestTypeSpecify]);
  if (showStaffNotes) {
    if (ticket.actionTaken) rows.push(["Action taken", ticket.actionTaken]);
    if (ticket.furtherActions) rows.push(["Further actions", ticket.furtherActions]);
    if (ticket.remarks) rows.push(["Remarks", ticket.remarks]);
  }
  if (!rows.length) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm sm:grid-cols-[140px_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-xs font-medium text-muted-foreground sm:text-sm">{k}</dt>
          <dd className="whitespace-pre-wrap">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
