import type { Metadata } from "next";
import Link from "next/link";
import { allowedDomain } from "@/lib/google-auth";
import { GoogleButton } from "@/components/google-button";
import { Separator } from "@/components/ui/separator";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const err = (await searchParams).error;
  const domain = allowedDomain();
  const MESSAGES: Record<string, string> = {
    "google-off": "Google sign-in isn't switched on yet. MIS staff can use their email and password below.",
    "google-failed": "Google sign-in didn't finish. Please try again.",
    "google-cancelled": "Google sign-in was cancelled.",
    "google-domain": `Use your BISU Google account (@${domain}). Personal Gmail accounts can't sign in.`,
    "google-inactive": "This account is deactivated. Please contact the MIS office.",
    "google-mismatch": "That Google account doesn't match the one linked to this email. Please contact the MIS office.",
  };
  const message = typeof err === "string" ? MESSAGES[err] : undefined;

  return (
    <>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
        <h1 className="text-2xl font-extrabold text-brand-purple">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to follow your requests or manage the MIS queue.</p>
        {message && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {message}
          </p>
        )}
        <GoogleButton className="mt-6 w-full" />
        <p className="mt-2 text-center text-xs text-muted-foreground">For students, faculty and staff with an @{domain} email.</p>
        <div className="my-5 flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs font-medium tracking-widest text-muted-foreground uppercase">MIS staff</span>
          <Separator className="flex-1" />
        </div>
        <LoginForm />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Need IT help? You don&apos;t need an account.{" "}
        <Link href="/#request" className="font-semibold text-brand-purple hover:underline">
          Send a request
        </Link>
      </p>
    </>
  );
}
