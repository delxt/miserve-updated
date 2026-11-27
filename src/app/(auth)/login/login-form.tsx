"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login } from "@/app/actions/auth";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { PasswordInput, authInput } from "@/components/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// Layout from the Watermelon auth-04 block, in the Qyubie colors.
export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-5">
      <FormError state={state} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email" className="text-sm font-medium">
          Email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus
          placeholder="you@bisu.edu.ph"
          className={authInput}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-sm font-medium">
            Password
          </Label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-brand-purple underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="••••••••••"
          className={authInput}
        />
      </div>
      <div className="flex items-center gap-3">
        <Switch id="remember" name="remember" value="on" />
        <Label htmlFor="remember" className="cursor-pointer text-sm font-normal text-muted-foreground select-none">
          Keep me signed in for 30 days
        </Label>
      </div>
      <SubmitButton pending={pending} pendingText="Signing in…" className="h-11 w-full text-base font-semibold">
        Sign in
      </SubmitButton>
    </form>
  );
}
