"use server";

import { requireUser } from "@/lib/auth";
import { markNotificationsRead } from "@/lib/notifications";

export async function markRead(ids?: number[]) {
  const user = await requireUser(["technician", "admin"]);
  await markNotificationsRead(user.id, ids?.filter((n) => Number.isInteger(n)).slice(0, 100));
}
