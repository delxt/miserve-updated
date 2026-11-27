import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ChangePasswordPage() {
  const user = await requireUser();
  return (
    <>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
        <h1 className="text-center text-2xl font-extrabold text-brand-purple">Choose a new password</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          {user.mustChangePassword
            ? "You signed in with a temporary password. Pick your own to continue."
            : "Pick a new password for your account."}
        </p>
        <div className="mt-6">
          <NewPasswordForm />
        </div>
      </div>
      <form action={logout} className="text-center">
        <button type="submit" className="text-sm font-semibold text-brand-purple hover:underline">
          Sign out instead
        </button>
      </form>
    </>
  );
}
