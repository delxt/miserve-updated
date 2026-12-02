import "server-only";
import { and, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/messages";
import { OPEN_STATUSES, isStaff } from "@/lib/workflow";

const { tickets } = schema;
const n = (q: Promise<{ n: number }[]>) => q.then((r) => r[0]?.n ?? 0);

/**
 * Counts shown next to menu items: requests nobody has taken yet, requester messages
 * (unread, or still without an MIS reply), pending password requests.
 */
export async function navBadges(user: CurrentUser): Promise<Record<string, number>> {
  if (!isStaff(user.role)) return {};
  const [requests, unread, waiting, resets] = await Promise.all([
    n(db.select({ n: count() }).from(tickets).where(and(eq(tickets.status, "pending"), isNull(tickets.assignedToId)))),
    unreadCount(user.id),
    n(
      db
        .select({ n: count() })
        .from(tickets)
        .where(and(isNotNull(tickets.messageWaitingSince), inArray(tickets.status, OPEN_STATUSES))),
    ),
    user.role === "admin"
      ? db
          .select({ n: count() })
          .from(schema.passwordResetRequests)
          .where(eq(schema.passwordResetRequests.status, "pending"))
          .then((r) => r[0]?.n ?? 0)
      : 0,
  ]);
  return { requests, messages: Math.max(unread, waiting), resets };
}
