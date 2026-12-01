import "server-only";
import { and, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { OPEN_STATUSES } from "@/lib/workflow";

const { notifications: n, tickets: t, users } = schema;
const assignee = alias(users, "notif_assignee");

/** Tells every active MIS staff member (except whoever filed it) about a new request. */
export async function notifyNewRequest(ticketId: number, actorName: string, exceptUserId?: string | null) {
  const staff = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.active, true),
        inArray(users.role, ["technician", "admin"]),
        exceptUserId ? ne(users.id, exceptUserId) : undefined,
      ),
    );
  if (!staff.length) return;
  await db.insert(n).values(staff.map((s) => ({ userId: s.id, ticketId, type: "new_request" as const, actorName })));
}

/** Tells a staff member that someone else assigned a request to them. */
export async function notifyAssigned(ticketId: number, userId: string, actorName: string) {
  await db.insert(n).values({ userId, ticketId, type: "assigned", actorName });
}

/** Latest notices for the bell, with the request's current owner so "Take" can show or hide. */
export async function listNotifications(userId: string, limit = 15) {
  const [rows, [unread]] = await Promise.all([
    db
      .select({
        id: n.id,
        type: n.type,
        actorName: n.actorName,
        readAt: n.readAt,
        createdAt: n.createdAt,
        code: t.code,
        subject: t.subject,
        status: t.status,
        assignedToId: t.assignedToId,
        assigneeName: assignee.fullName,
      })
      .from(n)
      .innerJoin(t, eq(n.ticketId, t.id))
      .leftJoin(assignee, eq(t.assignedToId, assignee.id))
      .where(eq(n.userId, userId))
      .orderBy(desc(n.createdAt), desc(n.id))
      .limit(limit),
    db
      .select({ n: count() })
      .from(n)
      .where(and(eq(n.userId, userId), isNull(n.readAt))),
  ]);
  return { items: rows, unread: unread?.n ?? 0 };
}

export async function markNotificationsRead(userId: string, ids?: number[]) {
  await db
    .update(n)
    .set({ readAt: new Date() })
    .where(and(eq(n.userId, userId), isNull(n.readAt), ids?.length ? inArray(n.id, ids) : undefined));
}

/** Notices about one request are read once the staff member opens it. */
export async function markTicketNotificationsRead(userId: string, ticketId: number) {
  await db
    .update(n)
    .set({ readAt: new Date() })
    .where(and(eq(n.userId, userId), eq(n.ticketId, ticketId), isNull(n.readAt)));
}

/** Open requests per active staff member — who is free to take the next one. */
export async function staffWorkload() {
  return db
    .select({
      id: users.id,
      name: users.fullName,
      role: users.role,
      position: users.position,
      open: sql<number>`count(${t.id}) filter (where ${t.status} in ${OPEN_STATUSES})`.mapWith(Number),
      inProgress: sql<number>`count(${t.id}) filter (where ${t.status} = 'in_progress')`.mapWith(Number),
    })
    .from(users)
    .leftJoin(t, eq(t.assignedToId, users.id))
    .where(and(eq(users.active, true), inArray(users.role, ["technician", "admin"])))
    .groupBy(users.id)
    .orderBy(sql`count(${t.id}) filter (where ${t.status} in ${OPEN_STATUSES})`, users.fullName);
}
