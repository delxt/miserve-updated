"use client";

import { useActionState } from "react";
import { completeProfile } from "@/app/actions/profile";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { Field } from "@/components/form-dialog";
import { FormSelect } from "@/components/native-select";
import { authInput } from "@/components/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const TYPES = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "staff", label: "Staff" },
];

export function WelcomeForm({
  me,
  departments,
  next,
}: {
  me: { fullName: string; email: string; idNumber: string | null; phone: string | null };
  departments: { id: number; name: string }[];
  next: string;
}) {
  const [state, action, pending] = useActionState(completeProfile, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-5">
      <FormError state={state} />
      <input type="hidden" name="next" value={next} />
      <Field label="Full name" htmlFor="w-name">
        <Input id="w-name" name="fullName" defaultValue={me.fullName} required maxLength={120} className={authInput} />
      </Field>
      <Field label="BISU email" htmlFor="w-email">
        <Input id="w-email" value={me.email} readOnly className="h-11 border-transparent bg-muted text-muted-foreground" />
      </Field>
      <div className="flex flex-col gap-1.5">
        <Label id="w-type-label" className="text-sm font-medium">
          I am a
        </Label>
        <RadioGroup name="requesterType" required aria-labelledby="w-type-label" className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => (
            <Label
              key={t.value}
              htmlFor={`w-type-${t.value}`}
              className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:border-brand-purple-300 hover:bg-muted has-[[data-state=checked]]:border-brand-purple has-[[data-state=checked]]:bg-brand-purple-soft has-[[data-state=checked]]:text-brand-purple"
            >
              <RadioGroupItem id={`w-type-${t.value}`} value={t.value} />
              {t.label}
            </Label>
          ))}
        </RadioGroup>
      </div>
      <Field label="Office / department" htmlFor="w-dept">
        <FormSelect
          id="w-dept"
          name="departmentId"
          required
          options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ID number" htmlFor="w-id" optional>
          <Input id="w-id" name="idNumber" defaultValue={me.idNumber ?? ""} maxLength={40} className={authInput} />
        </Field>
        <Field label="Mobile number" htmlFor="w-phone" optional>
          <Input
            id="w-phone"
            name="phone"
            type="tel"
            defaultValue={me.phone ?? ""}
            maxLength={30}
            placeholder="09XX XXX XXXX"
            className={authInput}
          />
        </Field>
      </div>
      <SubmitButton pending={pending} pendingText="Saving…" className="h-11 w-full text-base font-semibold">
        Save and continue
      </SubmitButton>
      <p className="text-center text-xs text-muted-foreground">You can change these any time in My Profile.</p>
    </form>
  );
}
