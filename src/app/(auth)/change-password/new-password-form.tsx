"use client";

import { useActionState } from "react";
import { setNewPassword } from "@/app/actions/auth";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { Field } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <FormError state={state} />
      <Field label="New password" htmlFor="np-password">
        <Input id="np-password" name="password" type="password" autoComplete="new-password" required minLength={8} autoFocus />
      </Field>
      <Field label="Type it again" htmlFor="np-confirm">
        <Input id="np-confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <SubmitButton pending={pending} pendingText="Saving…" className="w-full">
        Save and continue
      </SubmitButton>
    </form>
  );
}
