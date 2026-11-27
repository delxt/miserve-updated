"use client";

import { useActionState, useState } from "react";
import { saveChecklist } from "@/app/actions/checklists";
import { SubmitButton, keepValuesOnSubmit, withToast } from "@/components/form-bits";
import { Field, NativeSelect } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CHECKLIST_SECTIONS, FUND_CLUSTERS } from "@/lib/mis-tools";

export type ChecklistItem = { section: string; text: string; checked: boolean; remarks: string | null };
export type ChecklistData = {
  id?: number;
  department: string;
  departmentId: number | null;
  propertyNo: string | null;
  fundCluster: string | null;
  checkDate: string;
  status: "draft" | "completed" | "reviewed";
  notes: string | null;
  items: ChecklistItem[];
};

export function ChecklistForm({ data, offices }: { data: ChecklistData; offices: { id: number; name: string }[] }) {
  const [, run, pending] = useActionState(withToast(saveChecklist), undefined);
  const [checked, setChecked] = useState(() => data.items.map((i) => i.checked));
  const done = checked.filter(Boolean).length;

  const titles = Object.fromEntries(CHECKLIST_SECTIONS.map((s) => [s.key, s.title]));
  const sections = [...new Set(data.items.map((i) => i.section))];

  return (
    <form onSubmit={keepValuesOnSubmit(run)} className="flex flex-col gap-6">
      {data.id && <input type="hidden" name="id" value={data.id} />}
      <input type="hidden" name="itemCount" value={data.items.length} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Office details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Department" htmlFor="cl-dept">
            <Input id="cl-dept" name="department" required maxLength={200} defaultValue={data.department} placeholder="e.g. BSCS" />
          </Field>
          <Field label="Office" htmlFor="cl-office">
            <NativeSelect id="cl-office" name="departmentId" defaultValue={data.departmentId ?? ""}>
              <option value="">— Choose an office —</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Asset / property no." htmlFor="cl-prop" optional>
            <Input id="cl-prop" name="propertyNo" maxLength={200} defaultValue={data.propertyNo ?? ""} />
          </Field>
          <Field label="Fund cluster" htmlFor="cl-fund" optional>
            <NativeSelect id="cl-fund" name="fundCluster" defaultValue={data.fundCluster ?? ""}>
              <option value="">— Select fund —</option>
              {FUND_CLUSTERS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Check date" htmlFor="cl-date">
            <Input id="cl-date" name="checkDate" type="date" required defaultValue={data.checkDate} />
          </Field>
          <Field label="Status" htmlFor="cl-status">
            <NativeSelect id="cl-status" name="status" defaultValue={data.status}>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
              <option value="reviewed">Reviewed</option>
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Checklist</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {done} of {data.items.length} done
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setChecked(data.items.map(() => true))}>
              Tick all
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setChecked(data.items.map(() => false))}>
              Clear all
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {sections.map((sec) => (
            <fieldset key={sec} className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold text-brand-purple">{titles[sec] ?? sec}</legend>
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {data.items.map((item, i) =>
                  item.section !== sec ? null : (
                    <li key={i} className="grid gap-2 p-3 md:grid-cols-[1fr_220px] md:items-start">
                      <input type="hidden" name={`section-${i}`} value={item.section} />
                      <input type="hidden" name={`text-${i}`} value={item.text} />
                      <label htmlFor={`chk-${i}`} className="flex cursor-pointer items-start gap-3 text-sm">
                        <Checkbox
                          id={`chk-${i}`}
                          name={`checked-${i}`}
                          checked={checked[i]}
                          onCheckedChange={(v) => setChecked((c) => c.map((x, j) => (j === i ? v === true : x)))}
                          className="mt-0.5"
                        />
                        <span>{item.text}</span>
                      </label>
                      <Input
                        name={`remarks-${i}`}
                        defaultValue={item.remarks ?? ""}
                        maxLength={500}
                        placeholder="Remarks"
                        aria-label={`Remarks for: ${item.text.slice(0, 60)}`}
                        className="h-10"
                      />
                    </li>
                  ),
                )}
              </ul>
            </fieldset>
          ))}
          <Field label="Notes" htmlFor="cl-notes" optional>
            <Textarea id="cl-notes" name="notes" rows={3} maxLength={3000} defaultValue={data.notes ?? ""} />
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton pending={pending} pendingText="Saving…" variant="gold" className="px-8">
          {data.id ? "Save checklist" : "Create checklist"}
        </SubmitButton>
      </div>
    </form>
  );
}
