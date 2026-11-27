"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, destroySession, hashPassword, requireUser, revokeOtherSessions, verifyPassword } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { clientIp, rateLimit } from "@/lib/guest";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 10, 10 * 60 * 1000) || !rateLimit(`login:${email}`, 8, 10 * 60 * 1000)) {
    return { error: "Too many sign-in attempts. Please wait a few minutes." };
  }
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Wrong email or password." };
  }
  if (!user.active) return { error: "This account is deactivated. Please contact the MIS office." };
  await createSession(user.id, form.get("remember") === "on");
  redirect(user.mustChangePassword ? "/change-password" : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

const resetSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  reason: z.string().trim().max(500).optional(),
});

/**
 * "Forgot password": files a request for an admin to approve. The answer is the same
 * whether or not the email has an account, so it can't be used to find accounts.
 */
export async function requestPasswordReset(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!rateLimit(`reset:${await clientIp()}`, 5, 60 * 60 * 1000)) {
    return { error: "Too many requests. Please try again later." };
  }
  const { email, reason } = parsed.data;
  const [user] = await db
    .select({ id: schema.users.id, active: schema.users.active })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);
  if (user?.active) {
    const [pending] = await db
      .select({ id: schema.passwordResetRequests.id })
      .from(schema.passwordResetRequests)
      .where(and(eq(schema.passwordResetRequests.userId, user.id), eq(schema.passwordResetRequests.status, "pending")))
      .limit(1);
    if (!pending) {
      await db.insert(schema.passwordResetRequests).values({ userId: user.id, email, reason: reason || null });
    }
  }
  return {
    ok: "Request sent. If this email has an account, the MIS administrator will give you a temporary password.",
  };
}

const newPwSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match." });

/** Sets a new password after signing in with a temporary one. */
export async function setNewPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  // Only after signing in with a temporary password; otherwise use Profile, which asks for the current one.
  if (!user.mustChangePassword) return { error: "Change your password from My Profile." };
  const parsed = newPwSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db
    .update(schema.users)
    .set({ passwordHash: await hashPassword(parsed.data.password), mustChangePassword: false })
    .where(eq(schema.users.id, user.id));
  await revokeOtherSessions(user.id);
  redirect("/dashboard");
}
