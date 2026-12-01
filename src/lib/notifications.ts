import "server-only";
import { and, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { OPEN_STATUSES, PRIORITY_LABELS } from "@/lib/workflow";
import { esc, mailConfigured, sendMail } from "@/lib/mailer";
import { describeTypes } from "@/lib/request-types";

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

/** Emails every active MIS staff member about a new request (when SMTP is set up). */
export async function emailNewRequest(
  ticketId: number,
  exceptUserId?: string | null,
  opts: { reminder?: boolean; waitingMinutes?: number } = {},
) {
  if (!mailConfigured()) return;
  const [row] = await db
    .select({
      code: t.code,
      subject: t.subject,
      description: t.description,
      priority: t.priority,
      requestTypes: t.requestTypes,
      requestTypeSpecify: t.requestTypeSpecify,
      requesterName: t.requesterName,
      requesterType: t.requesterType,
      location: t.location,
      office: schema.departments.name,
      assignedToId: t.assignedToId,
    })
    .from(t)
    .leftJoin(schema.departments, eq(t.departmentId, schema.departments.id))
    .where(eq(t.id, ticketId))
    .limit(1);
  if (!row || (opts.reminder && row.assignedToId)) return;
  const staff = await db
    .select({ email: users.email })
    .from(users)
    .where(
      and(
        eq(users.active, true),
        inArray(users.role, ["technician", "admin"]),
        exceptUserId ? ne(users.id, exceptUserId) : undefined,
      ),
    );
  // Skip placeholder addresses that can't receive mail.
  const bcc = staff.map((s) => s.email).filter((e) => !/\.(local|test|example)$/i.test(e) && !e.endsWith("@example.com"));
  if (!bcc.length) return;

  const base = (process.env.APP_URL || "").replace(/\/$/, "");
  const link = `${base}/requests/${row.code}`;
  const types = describeTypes(row.requestTypes, row.requestTypeSpecify).join(", ") || "—";
  const who = [row.requesterName, row.requesterType, row.office].filter(Boolean).join(" · ");
  const waited = opts.waitingMinutes
    ? opts.waitingMinutes >= 120
      ? `${Math.floor(opts.waitingMinutes / 60)} hours`
      : `${opts.waitingMinutes} minutes`
    : "";
  const excerpt = row.description.length > 600 ? `${row.description.slice(0, 600)}…` : row.description;
  const lines: [string, string][] = [
    ["Ticket", row.code ?? ""],
    ["From", who],
    ["Type of request", types],
    ["Priority", PRIORITY_LABELS[row.priority]],
    ...(row.location ? ([["Location", row.location]] as [string, string][]) : []),
  ];
  const text = [
    opts.reminder ? `Still waiting to be taken (${waited}): ${row.subject}` : `New MIS support request: ${row.subject}`,
    "",
    ...lines.map(([k, v]) => `${k}: ${v}`),
    "",
    excerpt,
    "",
    `Open it and take it if you're free: ${link}`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f4fb;font-family:Arial,Helvetica,sans-serif;color:#15112e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#211470;padding:18px 24px;color:#ffffff;font-size:13px;font-weight:bold;letter-spacing:.5px">MIServe · BISU Candijay MIS Office</td></tr>
<tr><td style="padding:24px">
<p style="margin:0 0 4px;font-size:12px;color:${opts.reminder ? "#c94a4a" : "#5a46c7"};font-weight:bold">${opts.reminder ? `STILL WAITING · ${esc(waited)}` : "NEW REQUEST"} · ${esc(row.code ?? "")}</p>
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${esc(row.subject)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:16px">
${lines.map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#6b6880;white-space:nowrap">${esc(k)}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join("")}
</table>
<p style="margin:0 0 20px;font-size:14px;line-height:1.55;white-space:pre-wrap;background:#f5f4fb;border-radius:10px;padding:12px 14px">${esc(excerpt)}</p>
<a href="${esc(link)}" style="display:inline-block;background:#fcb101;color:#15112e;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:10px">Open and take this request</a>
<p style="margin:20px 0 0;font-size:12px;color:#6b6880">Whoever is free can take it. The first person to take it gets it.</p>
</td></tr></table>
<p style="font-size:11px;color:#8c89a0;margin:12px 0 0">You get this because you are MIS staff in MIServe.</p>
</td></tr></table></body></html>`;
  await sendMail({
    bcc,
    subject: opts.reminder
      ? `Still waiting (${waited}): ${row.code} ${row.subject}`
      : `New MIS request ${row.code}: ${row.subject}`,
    text,
    html,
  });
}

/** Once someone has a request, everyone else's notices about it are done. */
export async function clearTicketNotices(ticketId: number) {
  await db
    .update(n)
    .set({ readAt: new Date() })
    .where(and(eq(n.ticketId, ticketId), isNull(n.readAt), inArray(n.type, ["new_request", "reminder"])));
}

/** Open requests nobody has taken yet, oldest first (pinned at the top of the bell). */
export function waitingRequests(limit = 10) {
  return db
    .select({ code: t.code, subject: t.subject, requesterName: t.requesterName, createdAt: t.createdAt, priority: t.priority })
    .from(t)
    .where(and(isNull(t.assignedToId), inArray(t.status, ["pending"])))
    .orderBy(t.createdAt)
    .limit(limit);
}

// ---- "Still waiting" reminders --------------------------------------------

function reminderSettings() {
  const minutes = Number(process.env.REMINDER_MINUTES ?? 30);
  const [h1, h2] = (process.env.REMINDER_HOURS || "7-18").split("-").map(Number);
  const [d1, d2] = (process.env.REMINDER_DAYS || "1-5").split("-").map(Number);
  return { minutes, h1, h2, d1, d2 };
}

/** True during MIS office hours in Manila (default 7:00–17:59, Monday–Friday). */
export function inOfficeHours(now = new Date()) {
  const { h1, h2, d1, d2 } = reminderSettings();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", hourCycle: "h23", weekday: "short" }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "");
  return hour >= h1 && hour < h2 && day >= d1 && day <= d2;
}

/**
 * Re-notifies every MIS staff member (bell, desktop and email) about each request that
 * has waited REMINDER_MINUTES without being taken, then again every REMINDER_MINUTES
 * until someone takes it. Runs from the server's background timer.
 */
export async function sendReminders(now = new Date()) {
  const { minutes } = reminderSettings();
  if (!(minutes > 0) || !inOfficeHours(now)) return 0;
  const cutoff = new Date(now.getTime() - minutes * 60_000);
  // Claim the due requests in one statement, so two timers can't remind twice.
  const due = await db
    .update(t)
    .set({ lastRemindedAt: now })
    .where(
      and(
        isNull(t.assignedToId),
        eq(t.status, "pending"),
        sql`coalesce(${t.lastRemindedAt}, ${t.createdAt}) <= ${cutoff}`,
      ),
    )
    .returning({ id: t.id, requesterName: t.requesterName, createdAt: t.createdAt });
  if (!due.length) return 0;
  const staff = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.active, true), inArray(users.role, ["technician", "admin"])));
  for (const r of due) {
    if (staff.length) {
      // One live notice per person per request: the older unread one is replaced.
      await db
        .update(n)
        .set({ readAt: now })
        .where(and(eq(n.ticketId, r.id), inArray(n.type, ["new_request", "reminder"]), isNull(n.readAt)));
      await db.insert(n).values(staff.map((x) => ({ userId: x.id, ticketId: r.id, type: "reminder" as const, actorName: r.requesterName })));
    }
    await emailNewRequest(r.id, null, {
      reminder: true,
      waitingMinutes: Math.round((now.getTime() - r.createdAt.getTime()) / 60_000),
    });
  }
  return due.length;
}
