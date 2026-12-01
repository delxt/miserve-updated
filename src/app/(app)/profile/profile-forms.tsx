"use client";

import { useActionState, useRef } from "react";
import { changePassword, updateProfile } from "@/app/actions/profile";
import { SubmitButton, keepValuesOnSubmit, useActionToast } from "@/components/form-bits";
import { FormSelect } from "@/components/native-select";
import { PasswordInput } from "@/components/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  me,
  departments,
}: {
  me: {
    fullName: string;
    phone: string | null;
    idNumber: string | null;
    position: string | null;
    departmentId: string;
    role: string;
    requesterType: string | null;
  };
  departments: { id: number; name: string }[];
}) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  useActionToast(state);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" defaultValue={me.fullName} required maxLength={120} />
        </div>
        {me.role === "requester" ? (
          <div className="grid gap-2">
            <Label htmlFor="requesterType">I am a</Label>
            <FormSelect
              id="requesterType"
              name="requesterType"
              defaultValue={me.requesterType ?? undefined}
              options={[
                { value: "student", label: "Student" },
                { value: "faculty", label: "Faculty" },
                { value: "staff", label: "Staff" },
              ]}
            />
          </div>
        ) : (
          <div className="grid gap-2">
            <Label htmlFor="position">Position</Label>
            <Input id="position" name="position" defaultValue={me.position ?? ""} maxLength={120} placeholder="e.g. MIS Technician" />
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor="idNumber">ID number</Label>
          <Input id="idNumber" name="idNumber" defaultValue={me.idNumber ?? ""} maxLength={40} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="phone">Mobile number</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={me.phone ?? ""} maxLength={30} placeholder="09XX XXX XXXX" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="departmentId">Office / department</Label>
        <FormSelect
          id="departmentId"
          name="departmentId"
          defaultValue={me.departmentId}
          options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
        />
      </div>
      <SubmitButton pending={pending} className="w-fit" pendingText="Saving…">
        Save profile
      </SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(changePassword, undefined);
  useActionToast(state, ref);
  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="current">Current password</Label>
        <PasswordInput id="current" name="current" autoComplete="current-password" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="password">New password</Label>
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="confirm">Type it again</Label>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={8} required />
        </div>
      </div>
      <p className="-mt-1 text-xs text-muted-foreground">Use at least 8 characters.</p>
      <SubmitButton pending={pending} className="w-fit" pendingText="Changing…">
        Change password
      </SubmitButton>
    </form>
  );
}
