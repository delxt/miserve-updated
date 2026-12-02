"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteOutage, saveOutage } from "@/app/actions/outages";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Outage = { id: number; startedAt: Date; endedAt: Date | null; cause: string };

/** Date → "2026-12-02T08:30" in Manila time, for <input type="datetime-local">. */
const local = (d: Date | null | undefined) => (d ? new Date(d.getTime() + 8 * 3_600_000).toISOString().slice(0, 16) : "");

/** Add or edit a network outage. */
export function OutageDialog({ outage }: { outage?: Outage }) {
  return (
    <FormDialog
      title={outage ? "Edit network outage" : "Log a network outage"}
      description="When the campus network (or internet) was down. Leave “Back up at” empty if it's still down."
      submitLabel={outage ? "Save" : "Log outage"}
      action={saveOutage}
      trigger={
        outage ? (
          <Button variant="ghost" size="icon" aria-label="Edit outage" title="Edit">
            <PencilIcon aria-hidden />
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            <PlusIcon aria-hidden /> Log outage
          </Button>
        )
      }
    >
      {outage && <input type="hidden" name="id" value={outage.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Went down at" htmlFor="o-start">
          <Input id="o-start" name="startedAt" type="datetime-local" required defaultValue={local(outage?.startedAt)} />
        </Field>
        <Field label="Back up at" htmlFor="o-end" optional>
          <Input id="o-end" name="endedAt" type="datetime-local" defaultValue={local(outage?.endedAt)} />
        </Field>
        <Field label="What was down / why" htmlFor="o-cause" className="sm:col-span-2">
          <Input id="o-cause" name="cause" required maxLength={300} defaultValue={outage?.cause} placeholder="e.g. ISP fiber cut — whole campus offline" />
        </Field>
      </div>
    </FormDialog>
  );
}

export function DeleteOutage({ id }: { id: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Remove outage"
      title="Remove"
      disabled={busy}
      className="text-destructive"
      onClick={() => {
        if (!confirm("Remove this outage from the log?")) return;
        start(async () => {
          const r = await deleteOutage(id);
          if (r?.ok) toast.success(r.ok);
          router.refresh();
        });
      }}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}
