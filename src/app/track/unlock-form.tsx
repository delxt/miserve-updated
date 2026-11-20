"use client";

import { useActionState } from "react";
import { unlockTracking } from "@/app/actions/tickets";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function UnlockForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(unlockTracking, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-3">
      <FormError state={state} />
      <input type="hidden" name="code" value={code} />
      <div className="grid gap-2">
        <Label htmlFor="unlock-email">Email used on the request</Label>
        <div className="flex gap-2">
          <Input id="unlock-email" name="email" type="email" required autoComplete="email" className="flex-1" />
          <SubmitButton pending={pending} pendingText="Checking…" className="bg-brand-700 hover:bg-brand-800">
            View details
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
