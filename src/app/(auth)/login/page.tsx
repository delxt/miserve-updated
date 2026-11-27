import type { Metadata } from "next";
import Link from "next/link";
import { googleConfig } from "@/lib/google-auth";
import { Separator } from "@/components/ui/separator";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in" };

const GOOGLE_ERRORS: Record<string, string> = {
  "google-off": "Google sign-in is not set up yet. Use your email and password.",
  "google-failed": "Google sign-in didn't finish. Please try again.",
  "google-no-account": "That Google account isn't linked to an MIS staff account. Use your email and password, or ask the administrator.",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const err = (await searchParams).error;
  const message = typeof err === "string" ? GOOGLE_ERRORS[err] : undefined;
  const google = googleConfig() !== null;
  return (
    <>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
        <h1 className="text-2xl font-extrabold text-brand-purple">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to pick up right where you left off.</p>
        {message && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700">
            {message}
          </p>
        )}
        {google && (
          <>
            <a
              href="/api/auth/google"
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-muted text-sm font-semibold text-foreground transition-colors hover:bg-brand-purple-soft focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <GoogleIcon /> Continue with Google
            </a>
            <div className="my-5 flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs font-medium tracking-widest text-muted-foreground uppercase">or</span>
              <Separator className="flex-1" />
            </div>
          </>
        )}
        <div className={google ? "" : "mt-6"}>
          <LoginForm />
        </div>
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
