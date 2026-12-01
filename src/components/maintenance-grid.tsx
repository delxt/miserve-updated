"use client";

import { useActionState, useMemo, useState } from "react";
import { CheckIcon, Trash2Icon } from "lucide-react";
import { removeScheduleOffice, saveVisit } from "@/app/actions/maintenance";
import { SubmitButton, keepValuesOnSubmit, withToast } from "@/components/form-bits";
import { Field, FormDialog, NativeSelect } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MONTHS } from "@/lib/mis-tools";
import { percentTone, summarize, visitPercent, type Visit } from "@/lib/maintenance-stats";
import { cn } from "@/lib/utils";

export type Mark = {
  status: "planned" | "done";
  totalUnits: number | null;
  maintainedUnits: number | null;
  visitedOn: string | null;
  notes: string | null;
};

const TONE = {
  good: "border-emerald-300 bg-emerald-50 text-emerald-700",
  fair: "border-amber-300 bg-amber-50 text-amber-800",
  poor: "border-red-300 bg-red-50 text-red-700",
  none: "border-emerald-300 bg-emerald-50 text-emerald-700",
} as const;
const BAR = { good: "bg-success", fair: "bg-brand-gold", poor: "bg-destructive", none: "bg-muted-foreground/30" } as const;
const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * The yearly schedule: one row per office, one column per month, and the office's
 * maintained % at the end. Click a month to plan a visit or record its results.
 */
export function MaintenanceGrid({
  year,
  offices,
  marks,
}: {
  year: number;
  offices: { id: number; name: string; inventory: number }[];
  marks: Record<string, Mark>;
}) {
  const [editing, setEditing] = useState<{ office: { id: number; name: string; inventory: number }; month: number } | null>(null);
  const summaries = useMemo(() => {
    const out = new Map<number, ReturnType<typeof summarize>>();
    for (const o of offices) {
      const visits: Visit[] = [];
      for (let m = 1; m <= 12; m++) {
        const k = marks[`${o.id}-${m}`];
        if (k) visits.push({ departmentId: o.id, month: m, ...k });
      }
      out.set(o.id, summarize(visits));
    }
    return out;
  }, [offices, marks]);

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[980px] border-collapse text-sm">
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
              <th scope="col" className="w-44 px-3 py-2.5 text-left text-xs font-semibold">
                {year} maintained
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {offices.length === 0 && (
              <tr>
                <td colSpan={15} className="px-3 py-10 text-center text-muted-foreground">
                  No offices on the schedule yet. Add the offices you visit.
                </td>
              </tr>
            )}
            {offices.map((o) => {
              const s = summaries.get(o.id)!;
              const tone = percentTone(s.percent);
              return (
                <tr key={o.id} className="border-t border-border">
                  <th scope="row" className="sticky left-0 z-10 max-w-56 bg-card px-3 py-1.5 text-left font-medium">
                    {o.name}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {o.inventory} unit{o.inventory === 1 ? "" : "s"} in inventory
                    </span>
                  </th>
                  {MONTHS.map((m, i) => {
                    const k = marks[`${o.id}-${i + 1}`];
                    const p = k ? visitPercent(k) : null;
                    const label = !k
                      ? "nothing planned"
                      : k.status === "planned"
                        ? "planned"
                        : p != null
                          ? `done, ${p}% maintained`
                          : "done";
                    return (
                      <td key={m} className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => setEditing({ office: o, month: i + 1 })}
                          aria-label={`${o.name}, ${m} ${year}: ${label}. Open visit.`}
                          className={cn(
                            "mx-auto flex h-9 w-12 items-center justify-center rounded-lg border text-[11px] font-bold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                            k?.status === "done" && TONE[percentTone(p)],
                            k?.status === "planned" && "border-amber-300 bg-amber-50/60 text-amber-700",
                            !k && "border-transparent hover:border-border hover:bg-muted",
                          )}
                        >
                          {k?.status === "done" ? (
                            p != null ? `${Math.round(p)}%` : <CheckIcon className="size-4" aria-hidden />
                          ) : k?.status === "planned" ? (
                            <span className="size-2 rounded-full bg-amber-500" aria-hidden />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-bold">{s.percent != null ? `${s.percent}%` : "—"}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.done}/{s.scheduled} visits
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
                      <div className={cn("h-1.5 rounded-full", BAR[tone])} style={{ width: `${s.percent ?? 0}%` }} />
                    </div>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {s.units ? `${s.maintained} of ${s.units} units` : "No counts yet"}
                    </span>
                  </td>
                  <td className="pr-1 text-center">
                    <FormDialog
                      danger
                      title={`Remove ${o.name}?`}
                      description="It will no longer appear on the schedule. Its visits are kept if you add it back."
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
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && (
        <VisitDialog
          key={`${editing.office.id}-${editing.month}`}
          year={year}
          office={editing.office}
          month={editing.month}
          mark={marks[`${editing.office.id}-${editing.month}`] ?? null}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function VisitDialog({
  year,
  office,
  month,
  mark,
  onClose,
}: {
  year: number;
  office: { id: number; name: string; inventory: number };
  month: number;
  mark: Mark | null;
  onClose: () => void;
}) {
  const [, action, pending] = useActionState(withToast(saveVisit, onClose), undefined);
  const [status, setStatus] = useState<"none" | "planned" | "done">(mark?.status ?? "planned");
  const [total, setTotal] = useState<string>(String(mark?.totalUnits ?? (office.inventory || "")));
  const [done, setDone] = useState<string>(mark?.maintainedUnits != null ? String(mark.maintainedUnits) : "");
  const t = Number(total);
  const d = Number(done);
  const preview = total !== "" && done !== "" && t > 0 ? Math.round((Math.min(d, t) / t) * 1000) / 10 : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {office.name} · {FULL_MONTHS[month - 1]} {year}
            </DialogTitle>
            <DialogDescription>Plan the visit, then record how many ICT units were maintained.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="departmentId" value={office.id} />
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <Field label="Visit" htmlFor="v-status">
            <NativeSelect id="v-status" name="status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="planned">Planned</option>
              <option value="done">Done</option>
              {mark && <option value="none">Not scheduled (remove)</option>}
            </NativeSelect>
          </Field>
          {status !== "none" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ICT units in the office" htmlFor="v-total">
                <Input
                  id="v-total"
                  name="totalUnits"
                  type="number"
                  min={0}
                  max={10000}
                  inputMode="numeric"
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                />
                <span className="text-xs text-muted-foreground">
                  {office.inventory} in the equipment inventory.
                </span>
              </Field>
              {status === "done" && (
                <Field label="Units maintained" htmlFor="v-done">
                  <div className="flex gap-2">
                    <Input
                      id="v-done"
                      name="maintainedUnits"
                      type="number"
                      min={0}
                      max={total === "" ? 10000 : t}
                      inputMode="numeric"
                      value={done}
                      onChange={(e) => setDone(e.target.value)}
                    />
                    {total !== "" && (
                      <Button type="button" variant="secondary" onClick={() => setDone(total)}>
                        All
                      </Button>
                    )}
                  </div>
                </Field>
              )}
            </div>
          )}
          {status === "done" && (
            <>
              <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-4 py-3">
                <span className="text-sm text-muted-foreground">Maintained this visit</span>
                <span className="ml-auto text-2xl font-bold">{preview != null ? `${preview}%` : "—"}</span>
              </div>
              <Field label="Date of visit" htmlFor="v-date" optional>
                <Input id="v-date" name="visitedOn" type="date" defaultValue={mark?.visitedOn ?? ""} />
              </Field>
            </>
          )}
          {status !== "none" && (
            <Field label="Notes" htmlFor="v-notes" optional>
              <Textarea id="v-notes" name="notes" rows={2} maxLength={1000} defaultValue={mark?.notes ?? ""} placeholder="e.g. 2 units waiting for parts" />
            </Field>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pending={pending} pendingText="Saving…" variant={status === "none" ? "destructive" : "default"}>
              {status === "none" ? "Remove visit" : "Save visit"}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
