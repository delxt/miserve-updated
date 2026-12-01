"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, PlusIcon, RefreshCwIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { acceptSubmission, createInventoryForm, reviewItem, setInventoryFormActive } from "@/app/actions/inventory-forms";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function NewInventoryFormDialog() {
  return (
    <FormDialog
      title="New inventory form"
      description="You get a public link for every office. Offices list what they hold, with photos."
      submitLabel="Create form"
      action={createInventoryForm}
      trigger={
        <Button>
          <PlusIcon aria-hidden /> New form
        </Button>
      }
    >
      <Field label="Title" htmlFor="nf-title">
        <Input id="nf-title" name="title" required maxLength={150} placeholder="e.g. ICT Inventory 2026" />
      </Field>
      <Field label="Instructions for the offices" htmlFor="nf-ins" optional>
        <Textarea
          id="nf-ins"
          name="instructions"
          rows={3}
          maxLength={2000}
          placeholder="e.g. Please list all computers, printers and other ICT items in your office by Friday."
        />
      </Field>
    </FormDialog>
  );
}

/** Open / closed switch for a form's public link. */
export function FormActiveSwitch({ id, active }: { id: number; active: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(active);
  const [busy, start] = useTransition();
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
      <Switch
        checked={on}
        disabled={busy}
        onCheckedChange={(v) => {
          setOn(v);
          start(async () => {
            const res = await setInventoryFormActive(id, v);
            toast.success(res.ok);
            router.refresh();
          });
        }}
        aria-label={on ? "Form is open. Switch off to close it." : "Form is closed. Switch on to open it."}
      />
      <span className={on ? "text-success" : "text-muted-foreground"}>{on ? "Open — accepting lists" : "Closed"}</span>
    </label>
  );
}

/** Copies a public link (built from this site's address). */
export function CopyLink({ path, label = "Copy link", size = "sm" }: { path: string; label?: string; size?: "sm" | "default" }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      onClick={async () => {
        const url = `${window.location.origin}${path}`;
        try {
          await navigator.clipboard.writeText(url);
          setDone(true);
          toast.success("Link copied. Paste it in Messenger, email or the group chat.");
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt("Copy this link:", url);
        }
      }}
    >
      {done ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />} {done ? "Copied" : label}
    </Button>
  );
}

/** Add / update / reject buttons for one submitted item. */
export function ItemReview({ id, hasMatch }: { id: number; hasMatch: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const run = (d: "add" | "update" | "reject") =>
    start(async () => {
      const res = await reviewItem(id, d);
      if ("error" in res && res.error) toast.error(res.error);
      else if ("ok" in res) toast.success(res.ok);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap gap-1.5">
      {hasMatch ? (
        <Button size="sm" onClick={() => run("update")} disabled={busy}>
          <RefreshCwIcon aria-hidden /> Approve & update existing
        </Button>
      ) : (
        <Button size="sm" onClick={() => run("add")} disabled={busy}>
          <CheckIcon aria-hidden /> Approve & add
        </Button>
      )}
      {hasMatch && (
        <Button size="sm" variant="outline" onClick={() => run("add")} disabled={busy}>
          Approve as new item
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => run("reject")} disabled={busy} className={cn("text-destructive")}>
        <XIcon aria-hidden /> Don&apos;t approve
      </Button>
    </div>
  );
}

export function AcceptAll({ submissionId, count }: { submissionId: number; count: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="gold"
      disabled={busy || count === 0}
      onClick={() =>
        start(async () => {
          const res = await acceptSubmission(submissionId);
          toast.success(res.ok);
          router.refresh();
        })
      }
    >
      <CheckIcon aria-hidden /> {busy ? "Approving…" : `Approve all ${count}`}
    </Button>
  );
}
