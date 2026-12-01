import { cookies } from "next/headers";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession } from "@/lib/auth";
import { OAUTH_COOKIE, emailAllowed, fetchGoogleAccount, googleConfig, safeNext } from "@/lib/google-auth";
import { isStaff } from "@/lib/workflow";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = process.env.APP_URL || req.url;
  const fail = (code: string) => Response.redirect(new URL(`/login?error=${code}`, base), 303);
  const cfg = googleConfig();
  if (!cfg) return fail("google-off");

  const jar = await cookies();
  const saved = jar.get(OAUTH_COOKIE)?.value ?? "";
  jar.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
  const [state, verifier, nextB64] = saved.split(".");
  const code = url.searchParams.get("code");
  const gotState = url.searchParams.get("state") ?? "";
  if (url.searchParams.get("error")) return fail("google-cancelled");
  if (!code || !state || !verifier || !same(state, gotState)) return fail("google-failed");

  const account = await fetchGoogleAccount(cfg, code, verifier).catch(() => null);
  if (!account) return fail("google-failed");
  if (!emailAllowed(account.email)) return fail("google-domain");

  const { users, tickets } = schema;
  let [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.googleId, account.googleId), eq(users.email, account.email)))
    .limit(1);

  if (user) {
    if (!user.active) return fail("google-inactive");
    if (user.googleId && user.googleId !== account.googleId) return fail("google-mismatch");
    if (!user.googleId) await db.update(users).set({ googleId: account.googleId }).where(eq(users.id, user.id));
  } else {
    // First Google sign-in with a BISU email: a requester account (no password).
    [user] = await db
      .insert(users)
      .values({
        email: account.email,
        fullName: account.name ?? account.email.split("@")[0],
        role: "requester",
        googleId: account.googleId,
        passwordHash: `!google-${randomUUID()}`,
      })
      .returning();
  }

  // Requests filed earlier with this (now verified) email become theirs.
  if (!isStaff(user.role)) {
    await db
      .update(tickets)
      .set({ requesterId: user.id })
      .where(and(isNull(tickets.requesterId), sql`lower(${tickets.requesterEmail}) = ${account.email}`));
  }

  await createSession(user.id);
  const next = safeNext(nextB64 ? Buffer.from(nextB64, "base64url").toString() : null);
  const to = user.mustChangePassword ? "/change-password" : (next ?? (isStaff(user.role) ? "/dashboard" : "/requests?scope=mine"));
  return Response.redirect(new URL(to, base), 303);
}
