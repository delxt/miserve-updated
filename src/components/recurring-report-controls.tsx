"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteRecurringReport, saveRecurringReport } from "@/app/actions/recurring-reports";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Report = { id: number; name: string; automatedOn: string | null; system: string | null; notes: string | null };

/** Add or edit a recurring report on the automation list. */
export function RecurringReportDialog({ report }: { report?: Report }) {
  return (
    <FormDialog
      title={report ? "Edit recurring report" : "Add a recurring report"}
      description="A report the MIS office produces again and again (e.g. enrollment summary, student ID list). Tick “Automated” once a system makes it for you."
      submitLabel={report ? "Save" : "Add report"}
      action={saveRecurringReport}
      trigger={
        report ? (
          <Button variant="ghost" size="icon" aria-label="Edit report" title="Edit">
            <PencilIcon aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            <PlusIcon aria-hidden /> Add report
          </Button>
        )
      }
    >
      <ReportFields report={report} />
    </FormDialog>
  );
}

/** Inside the dialog, so the "Automated" tick starts fresh each time it opens. */
function ReportFields({ report }: { report?: Report }) {
  const [automated, setAutomated] = useState(Boolean(report?.automatedOn));
  return (
    <>
      {report && <input type="hidden" name="id" value={report.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Report" htmlFor="rr-name" className="sm:col-span-2">
          <Input id="rr-name" name="name" required maxLength={200} defaultValue={report?.name} placeholder="e.g. Enrollment monitoring report" />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input
            type="checkbox"
            name="automated"
            id="rr-auto"
            checked={automated}
            onChange={(e) => setAutomated(e.target.checked)}
            className="size-4 accent-primary"
          />
          Automated
        </label>
        {automated && (
          <>
            <Field label="Automated on" htmlFor="rr-date">
              <Input id="rr-date" name="automatedOn" type="date" required defaultValue={report?.automatedOn ?? ""} />
            </Field>
            <Field label="System" htmlFor="rr-system" optional>
              <Input id="rr-system" name="system" maxLength={120} defaultValue={report?.system ?? ""} placeholder="e.g. BISUOne" />
            </Field>
          </>
        )}
        <Field label="What was done" htmlFor="rr-notes" optional className="sm:col-span-2">
          <Textarea
            id="rr-notes"
            name="notes"
            rows={3}
            maxLength={1000}
            defaultValue={report?.notes ?? ""}
            placeholder="e.g. Developed BISUOne for student records, enrollment monitoring and ID printing; the report is now generated from it."
          />
        </Field>
      </div>
    </>
  );
}

export function DeleteRecurringReport({ id }: { id: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Remove report"
      title="Remove"
      disabled={busy}
      className="text-destructive"
      onClick={() => {
        if (!confirm("Remove this report from the list?")) return;
        start(async () => {
          const r = await deleteRecurringReport(id);
          if (r?.ok) toast.success(r.ok);
          router.refresh();
        });
      }}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}
