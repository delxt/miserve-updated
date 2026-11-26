import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
        <h1 className="text-center text-2xl font-extrabold text-brand-purple">Welcome back</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">Sign in with your MIS staff account.</p>
        <div className="mt-6">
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
