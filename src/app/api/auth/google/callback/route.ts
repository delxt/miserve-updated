import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession } from "@/lib/auth";
import { OAUTH_COOKIE, fetchGoogleAccount, googleConfig } from "@/lib/google-auth";
import { isStaff } from "@/lib/workflow";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const url = new URL(req.url);
  const fail = (code: string) => Response.redirect(new URL(`/login?error=${code}`, process.env.APP_URL || req.url), 303);
  const cfg = googleConfig();
  if (!cfg) return fail("google-off");

  const jar = await cookies();
  const saved = jar.get(OAUTH_COOKIE)?.value ?? "";
  jar.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
  const [state, verifier] = saved.split(".");
  const code = url.searchParams.get("code");
  const gotState = url.searchParams.get("state") ?? "";
  if (!code || !state || !verifier || !same(state, gotState)) return fail("google-failed");

  const account = await fetchGoogleAccount(cfg, code, verifier).catch(() => null);
  if (!account) return fail("google-failed");

  const { users } = schema;
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.googleId, account.googleId), eq(users.email, account.email)))
    .limit(1);
  // Only existing, active MIS staff may sign in; requesters don't need accounts.
  if (!user || !user.active || !isStaff(user.role)) return fail("google-no-account");
  if (user.googleId && user.googleId !== account.googleId) return fail("google-no-account");
  if (!user.googleId) await db.update(users).set({ googleId: account.googleId }).where(eq(users.id, user.id));

  await createSession(user.id);
  return Response.redirect(new URL(user.mustChangePassword ? "/change-password" : "/dashboard", process.env.APP_URL || req.url), 303);
}
