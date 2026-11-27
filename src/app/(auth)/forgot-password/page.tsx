import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
        <h1 className="text-center text-2xl font-extrabold text-brand-purple">Forgot your password?</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Send a request. The MIS administrator will give you a temporary password.
        </p>
        <div className="mt-6">
          <ForgotForm />
        </div>
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-brand-purple hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
