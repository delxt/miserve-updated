import "server-only";
import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/messages";
import { isStaff } from "@/lib/workflow";

/** Counts shown next to menu items: unread requester replies, pending password requests. */
export async function navBadges(user: CurrentUser): Promise<Record<string, number>> {
  if (!isStaff(user.role)) return {};
  const [messages, resets] = await Promise.all([
    unreadCount(user.id),
    user.role === "admin"
      ? db
          .select({ n: count() })
          .from(schema.passwordResetRequests)
          .where(eq(schema.passwordResetRequests.status, "pending"))
          .then((r) => r[0]?.n ?? 0)
      : 0,
  ]);
  return { messages, resets };
}
