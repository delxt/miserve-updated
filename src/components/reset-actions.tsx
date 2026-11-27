"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, KeyRoundIcon } from "lucide-react";
import { approveReset, rejectReset } from "@/app/actions/admin";
import { FormError, SubmitButton } from "@/components/form-bits";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function ApproveResetButton({ id, name, email }: { id: number; name: string; email: string }) {
  const [state, action, pending] = useActionState(approveReset, undefined);
  const [copied, setCopied] = useState(false);
  const router = useRouter();
  const temp = state && "temp" in state ? state.temp : undefined;
  return (
    <Dialog onOpenChange={(open) => !open && temp && router.refresh()}>
      <DialogTrigger asChild>
        <Button size="sm">
          <KeyRoundIcon aria-hidden /> Approve
        </Button>
      </DialogTrigger>
      <DialogContent>
        {temp ? (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Temporary password for {name}</DialogTitle>
              <DialogDescription>
                Give this to {email} in person or by message. It is shown only once. They must choose a new password
                when they sign in.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-4 py-3">
              <span className="flex-1 text-lg font-bold tracking-wider select-all">{temp}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(temp);
                  setCopied(true);
                }}
              >
                {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Reset {name}&apos;s password?</DialogTitle>
              <DialogDescription>
                MIServe makes a temporary password for you to pass on. They are signed out everywhere.
              </DialogDescription>
            </DialogHeader>
            <FormError state={state} />
            <input type="hidden" name="id" value={id} />
            <Field label="Note" htmlFor={`an-${id}`} optional>
              <Input id={`an-${id}`} name="adminNotes" maxLength={500} placeholder="e.g. Verified in person" />
            </Field>
            <DialogFooter>
              <SubmitButton pending={pending} pendingText="Resetting…">
                Create temporary password
              </SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function RejectResetButton({ id }: { id: number }) {
  return (
    <FormDialog
      danger
      title="Reject this request?"
      description="The password stays the same."
      submitLabel="Reject request"
      action={rejectReset}
      trigger={
        <Button variant="ghost" size="sm">
          Reject
        </Button>
      }
    >
      <input type="hidden" name="id" value={id} />
      <Field label="Reason" htmlFor={`rj-${id}`} optional>
        <Input id={`rj-${id}`} name="adminNotes" maxLength={500} />
      </Field>
    </FormDialog>
  );
}
