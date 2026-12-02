import "server-only";
import { and, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { OPEN_STATUSES, PRIORITY_LABELS, STATUS_LABELS, type Status } from "@/lib/workflow";
import { trackingKey, trackingUrl } from "@/lib/guest";
import { esc, mailConfigured, sendMail } from "@/lib/mailer";
import { describeTypes } from "@/lib/request-types";
import { manilaDay } from "@/lib/needed-date";
import { publish } from "@/lib/live";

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
        body: n.body,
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
      publish({ userIds: staff.map((x) => x.id) });
    }
    await emailNewRequest(r.id, null, {
      reminder: true,
      waitingMinutes: Math.round((now.getTime() - r.createdAt.getTime()) / 60_000),
    });
  }
  return due.length;
}

// ---- Shared bits for the reminder emails ----------------------------------

const realEmail = (e: string) => !/\.(local|test|example)$/i.test(e) && !e.endsWith("@example.com");

/** Who to tell about a request: the staff member who has it, else every active MIS staff member. */
async function staffFor(assignedToId: string | null): Promise<{ id: string; email: string }[]> {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(
      and(
        eq(users.active, true),
        inArray(users.role, ["technician", "admin"]),
        assignedToId ? eq(users.id, assignedToId) : undefined,
      ),
    );
  // An assignee who has left the office: fall back to everyone.
  return rows.length || !assignedToId ? rows : staffFor(null);
}

const fmtWait = (minutes: number) =>
  minutes >= 120 ? `${Math.floor(minutes / 60)} hours` : minutes >= 60 ? "1 hour" : `${Math.max(1, minutes)} min`;

function mailHtml(o: {
  tag: string;
  urgent?: boolean;
  title: string;
  rows: [string, string][];
  body: string;
  button: string;
  link: string;
  note: string;
  footer?: string;
}) {
  return `<!doctype html><html><body style="margin:0;background:#f5f4fb;font-family:Arial,Helvetica,sans-serif;color:#15112e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#211470;padding:18px 24px;color:#ffffff;font-size:13px;font-weight:bold;letter-spacing:.5px">MIServe · BISU Candijay MIS Office</td></tr>
<tr><td style="padding:24px">
<p style="margin:0 0 4px;font-size:12px;color:${o.urgent ? "#c94a4a" : "#5a46c7"};font-weight:bold">${esc(o.tag)}</p>
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${esc(o.title)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:16px">
${o.rows.map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#6b6880;white-space:nowrap">${esc(k)}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join("")}
</table>
${o.body}
<a href="${esc(o.link)}" style="display:inline-block;background:#fcb101;color:#15112e;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:10px">${esc(o.button)}</a>
<p style="margin:20px 0 0;font-size:12px;color:#6b6880">${esc(o.note)}</p>
</td></tr></table>
<p style="font-size:11px;color:#8c89a0;margin:12px 0 0">${esc(o.footer ?? "You get this because you are MIS staff in MIServe.")}</p>
</td></tr></table></body></html>`;
}

const appLink = (code: string | null) => `${(process.env.APP_URL || "").replace(/\/$/, "")}/requests/${code ?? ""}`;

// ---- Requester messages waiting for an MIS reply ---------------------------

/**
 * Emails the requester's unanswered message(s) to the staff member who has the request
 * (or all MIS staff). Sent right away when the message comes in, then again by
 * sendMessageReminders until someone replies in MIServe.
 */
export async function emailRequesterMessage(ticketId: number, waitingMinutes?: number) {
  if (!mailConfigured()) return;
  const actor = alias(users, "msg_actor");
  const e = schema.ticketEvents;
  const [row] = await db
    .select({
      code: t.code,
      subject: t.subject,
      requesterName: t.requesterName,
      assignedToId: t.assignedToId,
      since: t.messageWaitingSince,
      status: t.status,
    })
    .from(t)
    .where(eq(t.id, ticketId))
    .limit(1);
  if (!row?.since || !OPEN_STATUSES.includes(row.status)) return;
  const msgs = await db
    .select({ body: e.body })
    .from(e)
    .leftJoin(actor, eq(e.actorId, actor.id))
    .where(
      and(
        eq(e.ticketId, ticketId),
        eq(e.type, "comment"),
        eq(e.internal, false),
        sql`(${e.actorId} is null or ${actor.role} = 'requester')`,
        sql`${e.createdAt} >= ${row.since}`,
      ),
    )
    .orderBy(e.createdAt)
    .limit(10);
  if (!msgs.length) return;
  const to = (await staffFor(row.assignedToId)).map((s) => s.email).filter(realEmail);
  if (!to.length) return;
  const link = appLink(row.code);
  const repeat = waitingMinutes != null;
  const wait = repeat ? fmtWait(waitingMinutes) : "";
  const who = row.requesterName ?? "The requester";
  const text = [
    repeat ? `${who} is still waiting for a reply (${wait}).` : `${who} sent a message.`,
    `${row.code} ${row.subject}`,
    "",
    ...msgs.map((m) => `> ${m.body ?? ""}`),
    "",
    `Reply in MIServe (replying to this email does not reach them): ${link}`,
  ].join("\n");
  const body = msgs
    .map(
      (m) =>
        `<p style="margin:0 0 10px;font-size:14px;line-height:1.55;white-space:pre-wrap;background:#f5f4fb;border-radius:10px;padding:12px 14px">${esc(m.body ?? "")}</p>`,
    )
    .join("");
  await sendMail({
    bcc: to,
    subject: repeat ? `No reply yet (${wait}): ${row.code} ${row.subject}` : `Message from ${who}: ${row.code} ${row.subject}`,
    text,
    html: mailHtml({
      tag: repeat ? `NO REPLY YET · ${wait} · ${row.code}` : `NEW MESSAGE · ${row.code}`,
      urgent: repeat,
      title: row.subject,
      rows: [
        ["From", who],
        ["Ticket", row.code ?? ""],
      ],
      body: `${body}<div style="height:10px"></div>`,
      button: "Reply in MIServe",
      link,
      note: "Reply on the request page. Replying to this email does not reach the requester.",
    }),
  });
}

/**
 * Every MESSAGE_REMINDER_MINUTES (default 5) during office hours, emails MIS staff again
 * about requester messages that still have no reply. 0 turns it off.
 */
export async function sendMessageReminders(now = new Date()) {
  const minutes = Number(process.env.MESSAGE_REMINDER_MINUTES ?? 5);
  if (!(minutes > 0) || !mailConfigured() || !inOfficeHours(now)) return 0;
  const cutoff = new Date(now.getTime() - minutes * 60_000);
  const due = await db
    .update(t)
    .set({ messageRemindedAt: now })
    .where(
      and(
        sql`${t.messageWaitingSince} is not null`,
        inArray(t.status, OPEN_STATUSES),
        sql`coalesce(${t.messageRemindedAt}, ${t.messageWaitingSince}) <= ${cutoff}`,
      ),
    )
    .returning({ id: t.id, since: t.messageWaitingSince });
  for (const r of due) await emailRequesterMessage(r.id, Math.round((now.getTime() - r.since!.getTime()) / 60_000));
  return due.length;
}

// ---- Requests needed on a set day ------------------------------------------

/**
 * The day before and on the day a request is needed (tickets.needed_on), while it's not
 * done: a bell notice and an email to whoever has it (or all MIS staff). Once a day.
 */
export async function sendNeededReminders(now = new Date()) {
  if (!inOfficeHours(now)) return 0;
  const today = manilaDay(now);
  const tomorrow = manilaDay(new Date(now.getTime() + 86_400_000));
  const due = await db
    .update(t)
    .set({ neededRemindedOn: today })
    .where(
      and(
        sql`${t.neededOn} between ${today} and ${tomorrow}`,
        inArray(t.status, OPEN_STATUSES),
        sql`(${t.neededRemindedOn} is null or ${t.neededRemindedOn} < ${today})`,
      ),
    )
    .returning({
      id: t.id,
      code: t.code,
      subject: t.subject,
      neededOn: t.neededOn,
      assignedToId: t.assignedToId,
      requesterName: t.requesterName,
      location: t.location,
    });
  for (const r of due) {
    const staff = await staffFor(r.assignedToId);
    if (staff.length) {
      await db
        .update(n)
        .set({ readAt: now })
        .where(and(eq(n.ticketId, r.id), eq(n.type, "scheduled"), isNull(n.readAt)));
      await db.insert(n).values(staff.map((x) => ({ userId: x.id, ticketId: r.id, type: "scheduled" as const, actorName: r.requesterName })));
      publish({ userIds: staff.map((x) => x.id) });
    }
    const to = staff.map((s) => s.email).filter(realEmail);
    if (!to.length || !mailConfigured()) continue;
    const when = r.neededOn === today ? "today" : "tomorrow";
    const day = new Date(`${r.neededOn}T00:00:00+08:00`).toLocaleDateString("en-US", {
      timeZone: "Asia/Manila",
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    const link = appLink(r.code);
    await sendMail({
      bcc: to,
      subject: `Needed ${when} (${day}): ${r.code} ${r.subject}`,
      text: [`Needed ${when}, ${day}, and not done yet:`, `${r.code} ${r.subject}`, `From: ${r.requesterName ?? "—"}`, "", link].join("\n"),
      html: mailHtml({
        tag: `NEEDED ${when.toUpperCase()} · ${r.code}`,
        urgent: when === "today",
        title: r.subject,
        rows: [
          ["Needed on", day],
          ["From", r.requesterName ?? "—"],
          ["Assigned", r.assignedToId ? "Yes" : "Not taken yet"],
          ...(r.location ? ([["Location", r.location]] as [string, string][]) : []),
        ],
        body: "",
        button: r.assignedToId ? "Open the request" : "Open and take this request",
        link,
        note: "The date was read from the request. If it's wrong, correct it on the request page.",
      }),
    });
  }
  return due.length;
}

// ---- Status updates to the requester ---------------------------------------

const STATUS_MAIL: Partial<Record<Status, { tag: string; line: (staff: string) => string; urgent?: boolean }>> = {
  assigned: { tag: "TAKEN", line: (s) => `${s} of the MIS office has taken your request and will work on it.` },
  in_progress: { tag: "IN PROGRESS", line: (s) => `${s} is now working on your request.` },
  on_hold: { tag: "ON HOLD", line: () => "Your request is on hold for now.", urgent: true },
  resolved: {
    tag: "RESOLVED",
    line: (s) => `${s} marked your request as resolved. Please check that it works. If it doesn't, reply on your request page; if it does, you can rate the service there.`,
  },
  closed: { tag: "CLOSED", line: () => "Your request is now closed. Thank you for using MIServe." },
  cancelled: { tag: "CANCELLED", line: () => "Your request was cancelled.", urgent: true },
};

/** One email to the requester about their request, with a link to their request page. */
async function emailRequester(
  ticketId: number,
  m: { subject: string; tag: string; line: string; note?: string | null; noteTitle?: string; urgent?: boolean },
) {
  const [row] = await db
    .select({
      id: t.id,
      code: t.code,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt,
      email: t.requesterEmail,
      name: t.requesterName,
      requesterId: t.requesterId,
    })
    .from(t)
    .where(eq(t.id, ticketId))
    .limit(1);
  if (!row) return;
  // Requesters with an account also get it on their bell, right away.
  if (row.requesterId) {
    await db.insert(n).values({ userId: row.requesterId, ticketId, type: "update", body: m.line });
    publish({ userIds: [row.requesterId] });
  }
  if (!mailConfigured() || !row.email || !realEmail(row.email)) return;
  const base = (process.env.APP_URL || "").replace(/\/$/, "");
  const link = `${base}${trackingUrl(row.code!, trackingKey(row))}`;
  const label = STATUS_LABELS[row.status];
  const noteTitle = m.noteTitle ?? "Note from MIS";
  const text = [
    `Hi ${row.name ?? ""},`.trim(),
    "",
    m.line,
    ...(m.note ? ["", `${noteTitle}:`, m.note] : []),
    "",
    `Request: ${row.code} ${row.subject}`,
    `Status: ${label}`,
    "",
    `See your request or reply: ${link}`,
  ].join("\n");
  const body = `<p style="margin:0 0 14px;font-size:14px;line-height:1.55">${esc(m.line)}</p>${
    m.note
      ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.55;white-space:pre-wrap;background:#f5f4fb;border-radius:10px;padding:12px 14px"><b>${esc(noteTitle)}:</b>\n${esc(m.note)}</p>`
      : ""
  }`;
  await sendMail({
    to: [row.email],
    subject: `${m.subject}: ${row.code} ${row.subject}`,
    text,
    html: mailHtml({
      tag: `${m.tag} · ${row.code}`,
      urgent: m.urgent,
      title: row.subject,
      rows: [
        ["Status", label],
        ["Ticket", row.code ?? ""],
      ],
      body,
      button: "See your request",
      link,
      note: "To answer, reply on your request page. Replying to this email does not reach the MIS office.",
      footer: "You get this because you sent this request to the BISU Candijay MIS office.",
    }),
  });
}

/**
 * Emails the requester when MIS takes their request or changes its status (in progress,
 * on hold, resolved, closed, cancelled).
 */
export async function emailRequesterStatus(ticketId: number, to: Status, staffName: string, note?: string | null) {
  const what = STATUS_MAIL[to];
  if (!what) return;
  await emailRequester(ticketId, { subject: STATUS_LABELS[to], tag: what.tag, line: what.line(staffName), note, urgent: what.urgent });
}

export type RequesterUpdate =
  | { kind: "reply"; staff: string; text: string }
  | { kind: "action"; staff: string; text: string }
  | { kind: "reassigned"; staff: string }
  | { kind: "priority"; staff: string; priority: string }
  | { kind: "needed"; staff: string; day: string | null };

/** Emails the requester about any other change MIS makes to their request. */
export async function emailRequesterUpdate(ticketId: number, u: RequesterUpdate) {
  const m =
    u.kind === "reply"
      ? { subject: "New reply", tag: "NEW REPLY", line: `${u.staff} of the MIS office replied to your request.`, note: u.text, noteTitle: "Message" }
      : u.kind === "action"
        ? { subject: "Request updated", tag: "UPDATED", line: `${u.staff} updated the work done on your request.`, note: u.text, noteTitle: "What changed" }
        : u.kind === "reassigned"
          ? { subject: "Request handed over", tag: "HANDED OVER", line: `Your request is now handled by ${u.staff} of the MIS office.` }
          : u.kind === "priority"
            ? { subject: "Priority changed", tag: "PRIORITY", line: `${u.staff} set the priority of your request to ${u.priority}.` }
            : {
                subject: "Date updated",
                tag: "DATE",
                line: u.day
                  ? `${u.staff} noted that you need this on ${new Date(`${u.day}T00:00:00+08:00`).toLocaleDateString("en-US", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`
                  : `${u.staff} removed the date for your request.`,
              };
  await emailRequester(ticketId, m);
}
