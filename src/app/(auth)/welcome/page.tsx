import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { needsProfile, requireUser } from "@/lib/auth";
import { activeDepartments } from "@/lib/queries";
import { safeNext } from "@/lib/google-auth";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const user = await requireUser();
  const nextRaw = (await searchParams).next;
  const next = safeNext(Array.isArray(nextRaw) ? nextRaw[0] : nextRaw) ?? "";
  if (!needsProfile(user)) redirect(next || "/dashboard");
  const [[me], departments] = await Promise.all([
    db
      .select({ fullName: schema.users.fullName, email: schema.users.email, idNumber: schema.users.idNumber, phone: schema.users.phone })
      .from(schema.users)
      .where(eq(schema.users.id, user.id))
      .limit(1),
    activeDepartments(),
  ]);
  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-[0_20px_50px_-20px_rgba(21,17,46,0.35)] sm:p-8">
      <h1 className="text-2xl font-extrabold text-brand-purple">Welcome, {me.fullName.split(" ")[0]}!</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Tell us a little about you, just this once. Your requests will use these details, so you won&apos;t have to type
        them again.
      </p>
      <div className="mt-6">
        <WelcomeForm me={me} departments={departments} next={next} />
      </div>
    </div>
  );
}
