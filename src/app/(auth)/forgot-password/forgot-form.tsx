"use client";

import { useActionState } from "react";
import { CheckCircle2Icon } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { Field } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 text-center text-sm">
        <CheckCircle2Icon className="size-10 text-success" aria-hidden />
        <p>{state.ok}</p>
      </div>
    );
  }
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <FormError state={state} />
      <Field label="Email" htmlFor="fp-email">
        <Input id="fp-email" name="email" type="email" autoComplete="email" required autoFocus placeholder="you@bisu.edu.ph" />
      </Field>
      <Field label="Reason" htmlFor="fp-reason" optional>
        <Textarea id="fp-reason" name="reason" rows={2} maxLength={500} placeholder="e.g. I forgot it after the holidays" />
      </Field>
      <SubmitButton pending={pending} pendingText="Sending…" className="w-full">
        Send reset request
      </SubmitButton>
    </form>
  );
}
