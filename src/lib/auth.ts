import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role } from "./workflow";

// Unique name so it never clashes with other apps on localhost.
const COOKIE = "miserve_session";
const SESSION_DAYS = 7;
const REMEMBER_DAYS = 30;

function hashToken(token: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return createHash("sha256").update(token).digest("hex");
  return createHmac("sha256", secret).update(token).digest("hex");
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

/** Accounts made through Google sign-in have no password hash; they never match. */
export async function verifyPassword(password: string, hash: string) {
  if (!hash.startsWith("$2")) return false;
  return bcrypt.compare(password, hash);
}

/** Starts a session: 7 days, or 30 when the user ticks "Keep me signed in". */
export async function createSession(userId: string, remember = false) {
  const token = randomBytes(32).toString("base64url");
  const days = remember ? REMEMBER_DAYS : SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.insert(schema.sessions).values({ id: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  }
  store.delete(COOKIE);
}

/** Signs the user out everywhere except the browser making this request. */
export async function revokeOtherSessions(userId: string) {
  const token = (await cookies()).get(COOKIE)?.value;
  const keep = token ? hashToken(token) : "";
  await db
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), ne(schema.sessions.id, keep)));
}

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  departmentId: number | null;
  requesterType: "student" | "faculty" | "staff" | null;
  sidebarColor: string | null;
  /** An admin issued a temporary password; the user must choose a new one. */
  mustChangePassword: boolean;
};

/** The signed-in user, or null. Cached for the length of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      role: schema.users.role,
      departmentId: schema.users.departmentId,
      requesterType: schema.users.requesterType,
      sidebarColor: schema.users.sidebarColor,
      active: schema.users.active,
      mustChangePassword: schema.users.mustChangePassword,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || !row.active) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    departmentId: row.departmentId,
    requesterType: row.requesterType,
    sidebarColor: row.sidebarColor,
    mustChangePassword: row.mustChangePassword,
  };
});

/** Redirects to /login when signed out, and to /dashboard when the role is not allowed. */
export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/dashboard");
  return user;
}

/**
 * A requester (BISU Google account) must tell us once who they are — student, faculty
 * or staff, and their office — so request forms never ask again.
 */
export function needsProfile(user: Pick<CurrentUser, "role" | "requesterType" | "departmentId">) {
  return user.role === "requester" && (!user.requesterType || !user.departmentId);
}
