"use server";

import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { markRead, unreadOn } from "@/lib/messages";
import { isStaff } from "@/lib/workflow";
import { markTicketNotificationsRead } from "@/lib/notifications";

/** Returns true when there were unread replies (so the menu badge should refresh). */
export async function markTicketRead(code: string) {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) return false;
  const [t] = await db.select({ id: schema.tickets.id }).from(schema.tickets).where(eq(schema.tickets.code, code)).limit(1);
  if (!t) return false;
  const had = await unreadOn(user.id, t.id);
  await markRead(user.id, t.id);
  await markTicketNotificationsRead(user.id, t.id);
  return had > 0;
}
