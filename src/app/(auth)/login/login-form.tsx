"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2Icon, LockIcon, MailIcon } from "lucide-react";
import { login } from "@/app/actions/auth";
import { FormError, keepValuesOnSubmit } from "@/components/form-bits";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <FormError state={state} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-xs font-semibold text-foreground">
          Email
        </label>
        <div className="relative">
          <MailIcon
            className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            placeholder="you@bisu.edu.ph"
            className="w-full rounded-[10px] border border-border bg-muted py-3.5 pr-5 pl-11 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand-purple focus:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-xs font-semibold text-foreground">
          Password
        </label>
        <div className="relative">
          <LockIcon
            className="pointer-events-none absolute top-1/2 left-4 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="w-full rounded-[10px] border border-border bg-muted py-3.5 pr-5 pl-11 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand-purple focus:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="mt-1 flex items-center justify-center gap-2 rounded-[10px] bg-brand-purple py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-brand-purple-deep hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97] disabled:translate-y-0 disabled:opacity-60"
      >
        {pending && <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        <Link href="/forgot-password" className="font-semibold text-brand-purple hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
