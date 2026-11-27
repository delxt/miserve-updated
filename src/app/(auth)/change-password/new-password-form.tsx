"use client";

import { useActionState } from "react";
import { setNewPassword } from "@/app/actions/auth";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { Field } from "@/components/form-dialog";
import { PasswordInput, authInput } from "@/components/password-input";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-5">
      <FormError state={state} />
      <Field label="New password" htmlFor="np-password">
        <PasswordInput id="np-password" name="password" autoComplete="new-password" required minLength={8} autoFocus className={authInput} />
        <span className="text-xs text-muted-foreground">Use at least 8 characters.</span>
      </Field>
      <Field label="Type it again" htmlFor="np-confirm">
        <PasswordInput id="np-confirm" name="confirm" autoComplete="new-password" required minLength={8} className={authInput} />
      </Field>
      <SubmitButton pending={pending} pendingText="Saving…" className="h-11 w-full text-base font-semibold">
        Save and continue
      </SubmitButton>
    </form>
  );
}
