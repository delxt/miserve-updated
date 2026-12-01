"use client";

import { PenLineIcon } from "lucide-react";
import { saveSignatories } from "@/app/actions/report";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Sig = { sig1Name: string; sig1Title: string; sig2Name: string; sig2Title: string; sig3Name: string; sig3Title: string };

const ROWS = [
  ["sig1", "Submitted by"],
  ["sig2", "Recommending approval"],
  ["sig3", "Approved by"],
] as const;

/** Edit the three names printed at the bottom of the accomplishment report. */
export function SignatoriesDialog({ sig }: { sig: Sig }) {
  return (
    <FormDialog
      wide
      title="Report signatories"
      description="Printed at the bottom of every accomplishment report. Saved for next time."
      submitLabel="Save signatories"
      action={saveSignatories}
      trigger={
        <Button variant="outline">
          <PenLineIcon aria-hidden /> Signatories
        </Button>
      }
    >
      <div className="grid gap-4">
        {ROWS.map(([k, label]) => (
          <fieldset key={k} className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">{label}</legend>
            <Field label="Name" htmlFor={`${k}Name`}>
              <Input id={`${k}Name`} name={`${k}Name`} defaultValue={sig[`${k}Name`]} required maxLength={150} />
            </Field>
            <Field label="Position" htmlFor={`${k}Title`}>
              <Input id={`${k}Title`} name={`${k}Title`} defaultValue={sig[`${k}Title`]} required maxLength={150} />
            </Field>
          </fieldset>
        ))}
      </div>
    </FormDialog>
  );
}
