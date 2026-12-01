import "server-only";
import { and, count, desc, eq, gt, inArray, isNull, max, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";

const { ticketEvents: e, tickets: t, ticketReads: r, users } = schema;
const actor = alias(users, "msg_actor");

/** Replies from requesters (guests or requester accounts), never staff notes. */
const fromRequester = and(eq(e.type, "comment"), eq(e.internal, false), or(isNull(e.actorId), eq(actor.role, "requester")));
/**
 * A requester reply is unread until the staff member opens the request. Replies from
 * before their account existed never count, so new staff don't start with old mail.
 */
const unreadFor = (userId: string) =>
  gt(e.createdAt, sql`coalesce(${r.readAt}, (select ${users.createdAt} from ${users} where ${users.id} = ${userId}))`);

function base(userId: string) {
  return db
    .select({
      ticketId: t.id,
      code: t.code,
      subject: t.subject,
      requesterName: t.requesterName,
      status: t.status,
      lastAt: max(e.createdAt),
      total: count(e.id),
      unread: sql<number>`count(*) filter (where ${unreadFor(userId)})`.mapWith(Number),
    })
    .from(e)
    .innerJoin(t, eq(e.ticketId, t.id))
    .leftJoin(actor, eq(e.actorId, actor.id))
    .leftJoin(r, and(eq(r.ticketId, t.id), eq(r.userId, userId)))
    .where(fromRequester)
    .groupBy(t.id, r.readAt);
}

/** Conversations with requester replies, newest first, with this staff member's unread count. */
export async function conversations(userId: string, onlyUnread = false) {
  const rows = await base(userId).orderBy(desc(max(e.createdAt))).limit(200);
  const list = onlyUnread ? rows.filter((x) => x.unread > 0) : rows;
  if (!list.length) return [];
  // Last requester message per ticket, for the preview line.
  const last = await db
    .selectDistinctOn([e.ticketId], { ticketId: e.ticketId, body: e.body })
    .from(e)
    .leftJoin(actor, eq(e.actorId, actor.id))
    .where(and(fromRequester, inArray(e.ticketId, list.map((x) => x.ticketId))))
    .orderBy(e.ticketId, desc(e.createdAt));
  const preview = new Map(last.map((x) => [x.ticketId, x.body]));
  return list.map((x) => ({ ...x, preview: preview.get(x.ticketId) ?? "" }));
}

/** Number of unread requester replies for the sidebar badge. */
export async function unreadCount(userId: string) {
  const [row] = await db
    .select({ n: count(e.id) })
    .from(e)
    .leftJoin(actor, eq(e.actorId, actor.id))
    .leftJoin(r, and(eq(r.ticketId, e.ticketId), eq(r.userId, userId)))
    .where(and(fromRequester, unreadFor(userId)));
  return row?.n ?? 0;
}

/** Marks a request as read by this staff member (called when they open it). */
export async function markRead(userId: string, ticketId: number) {
  const now = new Date();
  await db
    .insert(r)
    .values({ userId, ticketId, readAt: now })
    .onConflictDoUpdate({ target: [r.userId, r.ticketId], set: { readAt: now } });
}

/** Unread requester replies on one request for this staff member. */
export async function unreadOn(userId: string, ticketId: number) {
  const [row] = await db
    .select({ n: count(e.id) })
    .from(e)
    .leftJoin(actor, eq(e.actorId, actor.id))
    .leftJoin(r, and(eq(r.ticketId, e.ticketId), eq(r.userId, userId)))
    .where(and(eq(e.ticketId, ticketId), fromRequester, unreadFor(userId)));
  return row?.n ?? 0;
}
