"use client";

import { useState, useTransition } from "react";
import { CheckIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { removeScheduleOffice, toggleCell } from "@/app/actions/maintenance";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { MONTHS } from "@/lib/mis-tools";
import { cn } from "@/lib/utils";

type Cell = "planned" | "done";

/**
 * The yearly schedule: one row per office, one column per month. Click a cell to
 * plan a visit, again to mark it done, and again to clear it.
 */
export function MaintenanceGrid({
  year,
  offices,
  marks,
}: {
  year: number;
  offices: { id: number; name: string }[];
  marks: Record<string, Cell>;
}) {
  const [cells, setCells] = useState(marks);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const [synced, setSynced] = useState(marks);
  if (synced !== marks) {
    // The server sent fresh data (another year, or someone else's change).
    setSynced(marks);
    setCells(marks);
  }

  function click(officeId: number, month: number) {
    const key = `${officeId}-${month}`;
    if (busy) return;
    setBusy(key);
    start(async () => {
      const res = await toggleCell(officeId, year, month);
      if ("error" in res) toast.error(res.error);
      else
        setCells((prev) => {
          const next = { ...prev };
          if (res.status) next[key] = res.status;
          else delete next[key];
          return next;
        });
      setBusy(null);
    });
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <thead>
          <tr className="bg-muted/60">
            <th scope="col" className="sticky left-0 z-10 bg-muted px-3 py-2.5 text-left font-semibold">
              Unit / Office
            </th>
            {MONTHS.map((m) => (
              <th key={m} scope="col" className="px-1 py-2.5 text-center text-xs font-semibold">
                {m}
              </th>
            ))}
            <th scope="col" className="w-10">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {offices.length === 0 && (
            <tr>
              <td colSpan={14} className="px-3 py-10 text-center text-muted-foreground">
                No offices on the schedule yet. Add the offices you visit.
              </td>
            </tr>
          )}
          {offices.map((o) => (
            <tr key={o.id} className="border-t border-border">
              <th scope="row" className="sticky left-0 z-10 max-w-56 bg-card px-3 py-1.5 text-left font-medium">
                {o.name}
              </th>
              {MONTHS.map((m, i) => {
                const key = `${o.id}-${i + 1}`;
                const state = cells[key];
                return (
                  <td key={m} className="p-1 text-center">
                    <button
                      type="button"
                      onClick={() => click(o.id, i + 1)}
                      disabled={busy === key}
                      aria-label={`${o.name}, ${m} ${year}: ${state ?? "nothing planned"}. Click to ${
                        state === "planned" ? "mark done" : state === "done" ? "clear" : "plan a visit"
                      }.`}
                      className={cn(
                        "mx-auto flex size-9 items-center justify-center rounded-lg border transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        state === "done" && "border-emerald-300 bg-emerald-50 text-emerald-700",
                        state === "planned" && "border-amber-300 bg-amber-50 text-amber-700",
                        !state && "border-transparent hover:border-border hover:bg-muted",
                        busy === key && "opacity-50",
                      )}
                    >
                      {state === "done" ? (
                        <CheckIcon className="size-4" aria-hidden />
                      ) : state === "planned" ? (
                        <span className="size-2 rounded-full bg-amber-500" aria-hidden />
                      ) : null}
                    </button>
                  </td>
                );
              })}
              <td className="pr-1 text-center">
                <FormDialog
                  danger
                  title={`Remove ${o.name}?`}
                  description="It will no longer appear on the schedule. Its marks are kept if you add it back."
                  submitLabel="Remove office"
                  action={removeScheduleOffice}
                  trigger={
                    <Button variant="ghost" size="sm" aria-label={`Remove ${o.name} from the schedule`} className="text-muted-foreground">
                      <Trash2Icon aria-hidden />
                    </Button>
                  }
                >
                  <input type="hidden" name="departmentId" value={o.id} />
                </FormDialog>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
