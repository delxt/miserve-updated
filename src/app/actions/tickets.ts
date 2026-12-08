"use server";

import { revalidatePath } from "@/lib/live";
import { redirect } from "next/navigation";
import { randomInt } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { checkTrackingKey, clientIp, rateLimit, trackingKey, trackingUrl } from "@/lib/guest";
import { PUBLIC_LIMITS, pickFiles, saveFile } from "@/lib/uploads";
import { ACTIONS, OTHERS, autoAction } from "@/lib/request-types";
import { urgencyFor } from "@/lib/urgency";
import { findNeededDate } from "@/lib/needed-date";
import {
  clearTicketNotices,
  emailNewRequest,
  markTicketNotificationsRead,
  notifyAssigned,
  notifyNewRequest,
  emailRequesterMessage,
  emailRequesterStatus,
  emailRequesterUpdate,
} from "@/lib/notifications";
import { after } from "next/server";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  OPEN_STATUSES,
  STATUS_LABELS,
  canAssign,
  canComment,
  canRate,
  canTransition,
  canView,
  isStaff,
  normalizeTicketNumber,
  statusAfterAssign,
  ticketNumber,
  type Actor,
  type Status,
} from "@/lib/workflow";

const { tickets, ticketEvents, attachments, users, categories } = schema;
type TicketRow = typeof tickets.$inferSelect;

/** Who is acting: a signed-in user, or a public requester holding the ticket's tracking key. */
type ActingAs = { actor: Actor; name: string; userId: string | null; guest: boolean };

async function resolve(form: FormData): Promise<{ t: TicketRow; who: ActingAs } | { error: string }> {
  const code = String(form.get("code") ?? "");
  const key = String(form.get("key") ?? "");
  const [t] = await db.select().from(tickets).where(eq(tickets.code, code)).limit(1);
  if (!t) return { error: "Request not found." };

  if (key) {
    if (!checkTrackingKey(t, key)) return { error: "This tracking link is not valid." };
    return {
      t,
      who: {
        actor: { id: "", role: "requester", guestTicketId: t.id },
        name: t.requesterName ?? "Requester",
        userId: null,
        guest: true,
      },
    };
  }
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." };
  const actor: Actor = { id: user.id, role: user.role };
  if (!canView(actor, t)) return { error: "Request not found." };
  return { t, who: { actor, name: user.fullName, userId: user.id, guest: false } };
}

/** Action taken that goes with a status change made by MIS (empty when unchanged). */
function autoActionSet(t: { actionTaken: string | null; status: string }, to: string) {
  const action = autoAction(t.actionTaken, t.status, to, true);
  return action ? { actionTaken: action } : {};
}

function refresh(code: string | null) {
  if (!code) return;
  revalidatePath(`/requests/${code}`);
  revalidatePath(`/track/${code}`);
}

async function storeFiles(ticketId: number, who: { userId: string | null; name: string }, files: File[], eventId?: number) {
  for (const file of files) {
    const storagePath = await saveFile(ticketId, file);
    await db.insert(attachments).values({
      ticketId,
      uploaderId: who.userId,
      uploaderName: who.name,
      eventId: eventId ?? null,
      fileName: file.name.slice(0, 200),
      mimeType: file.type,
      size: file.size,
      storagePath,
    });
  }
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const requestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the requester's full name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: optional(30),
  requesterType: z.enum(["student", "faculty", "staff"], { message: "Choose student, faculty or staff." }),
  idNumber: optional(40),
  departmentId: z.coerce.number().int().positive("Choose the office or department."),
  requestTypes: z.array(z.string().trim().max(120)).min(1, "Tick at least one type of request.").max(30),
  requestTypeSpecify: optional(200),
  subject: z.string().trim().min(4, "Write a short subject.").max(150),
  description: z.string().trim().min(10, "Describe the problem in a bit more detail.").max(5000),
  location: optional(150),
  // Only MIS staff filing for someone may set this; otherwise it comes from the request types.
  priority: z.enum(PRIORITIES).optional(),
  consent: z.literal("on", { message: "Please agree to the data privacy notice." }),
});

/**
 * Checks the ticked request types against the active list and picks the main type
 * that reports group the ticket under (the first one ticked, else Others).
 */
async function pickRequestTypes(raw: string[], specify: string | null) {
  const cats = await db
    .select({ id: categories.id, name: categories.name, parentId: categories.parentId, priority: categories.priority, charterClass: categories.charterClass })
    .from(categories)
    .where(eq(categories.active, true));
  const byName = new Map(cats.map((c) => [c.name, c]));
  const names = [...new Set(raw)].filter((n) => n === OTHERS || byName.has(n));
  if (!names.length) return { error: "Tick at least one type of request." };
  const others = names.includes(OTHERS);
  if (others && !specify) return { error: "Please specify the other type of request." };
  const first = names.map((n) => byName.get(n)).find(Boolean);
  const othersCat = cats.find((c) => c.name === OTHERS && c.parentId == null);
  const categoryId = first ? (first.parentId ?? first.id) : (othersCat ?? cats.find((c) => c.parentId == null))?.id;
  if (!categoryId) return { error: "Request types are not set up yet. Please tell the MIS office." };
  return { names, specify: others ? specify : null, categoryId, priority: urgencyFor(names, cats)?.priority ?? "normal" };
}

/**
 * Files a support request. Works without an account (public landing page form) and
 * for signed-in MIS staff filing on behalf of a walk-in or caller.
 */
export async function submitRequest(_: ActionState, form: FormData): Promise<ActionState> {
  // Bots fill every field; people never see this one.
  if (String(form.get("website") ?? "") !== "") return { error: "Something went wrong. Please try again." };

  const user = await getCurrentUser();
  if (!user && !rateLimit(`submit:${await clientIp()}`, 5, 10 * 60 * 1000)) {
    return { error: "Too many requests from this device. Please wait a few minutes and try again." };
  }

  // A signed-in requester's details come from their profile, so the form doesn't ask again.
  const [profile] =
    user?.role === "requester"
      ? await db
          .select({
            fullName: users.fullName,
            phone: users.phone,
            idNumber: users.idNumber,
            requesterType: users.requesterType,
            departmentId: users.departmentId,
          })
          .from(users)
          .where(eq(users.id, user.id))
          .limit(1)
      : [];
  const field = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v.trim() !== "" ? v : undefined;
  };
  const parsed = requestSchema.safeParse({
    fullName: profile?.fullName ?? form.get("fullName") ?? "",
    email: user?.role === "requester" ? user.email : (form.get("email") ?? ""),
    phone: field("phone") ?? profile?.phone ?? undefined,
    requesterType: profile?.requesterType ?? form.get("requesterType") ?? "",
    idNumber: field("idNumber") ?? profile?.idNumber ?? undefined,
    departmentId: profile?.departmentId ?? form.get("departmentId") ?? "",
    requestTypes: form.getAll("requestTypes").map(String),
    requestTypeSpecify: form.get("requestTypeSpecify") ?? undefined,
    subject: form.get("subject") ?? "",
    description: form.get("description") ?? "",
    location: form.get("location") ?? undefined,
    priority: form.get("priority") || undefined,
    consent: form.get("consent") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { files, error } = pickFiles(form, "attachments", user ? undefined : PUBLIC_LIMITS);
  if (error) return { error };
  const v = parsed.data;
  const picked = await pickRequestTypes(v.requestTypes, v.requestTypeSpecify);
  if ("error" in picked) return picked;
  const now = new Date();

  let created: TicketRow | null = null;
  for (let attempt = 0; attempt < 6 && !created; attempt++) {
    try {
      created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(tickets)
          .values({
            code: ticketNumber(now, randomInt(10000)),
            requesterId: user && user.role === "requester" ? user.id : null,
            requesterName: v.fullName,
            // A signed-in requester always files under their own (Google-verified) email.
            requesterEmail: user?.role === "requester" ? user.email : v.email,
            requesterPhone: v.phone,
            requesterType: v.requesterType,
            requesterIdNumber: v.idNumber,
            consentAt: now,
            contactNumber: v.phone,
            categoryId: picked.categoryId,
            requestTypes: JSON.stringify(picked.names),
            requestTypeSpecify: picked.specify,
            departmentId: v.departmentId,
            subject: v.subject,
            description: v.description,
            location: v.location,
            neededOn: findNeededDate(`${v.subject}\n${v.description}`, now),
            priority: user && isStaff(user.role) && v.priority ? v.priority : picked.priority,
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        await tx.insert(ticketEvents).values({
          ticketId: row.id,
          actorId: user?.id ?? null,
          actorName: user ? user.fullName : v.fullName,
          type: "created",
          toStatus: "pending",
          body: user && isStaff(user.role) ? `Filed by MIS staff on behalf of ${v.fullName}.` : null,
        });
        return row;
      });
    } catch (e) {
      // 23505 = unique violation on the ticket number; pick another number.
      if ((e as { cause?: { code?: string }; code?: string })?.cause?.code === "23505" || (e as { code?: string })?.code === "23505") continue;
      throw e;
    }
  }
  if (!created) return { error: "Could not create a ticket number. Please try again." };

  await storeFiles(created.id, { userId: user?.id ?? null, name: user ? user.fullName : v.fullName }, files);
  await notifyNewRequest(created.id, v.fullName, user?.id);
  // Email the MIS staff after the response is sent, so the requester doesn't wait on SMTP.
  const ticketId = created.id;
  after(() => emailNewRequest(ticketId, user?.id));
  revalidatePath("/requests");
  if (user) redirect(`/requests/${created.code}?created=1`);
  redirect(`${trackingUrl(created.code!, trackingKey(created))}&new=1`);
}

/** Unlocks the full tracking page when the ticket number and email match. */
export async function unlockTracking(_: ActionState, form: FormData): Promise<ActionState> {
  if (!rateLimit(`unlock:${await clientIp()}`, 10, 10 * 60 * 1000)) {
    return { error: "Too many tries. Please wait a few minutes." };
  }
  const code = normalizeTicketNumber(String(form.get("code") ?? ""));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!code || !email) return { error: "Enter your ticket number and the email you used." };
  const [t] = await db.select().from(tickets).where(eq(tickets.code, code)).limit(1);
  if (!t || (t.requesterEmail ?? "").toLowerCase() !== email) {
    return { error: "We couldn't match that ticket number and email." };
  }
  redirect(trackingUrl(t.code!, trackingKey(t)));
}

const commentSchema = z.object({
  body: z.string().trim().max(5000),
});

export async function addComment(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t, who } = r;
  if (who.guest && !rateLimit(`reply:${t.id}`, 20, 10 * 60 * 1000)) return { error: "Please slow down." };
  const parsed = commentSchema.safeParse({ body: form.get("body") ?? "" });
  if (!parsed.success) return { error: "Invalid reply." };
  if (!canComment(who.actor, t)) return { error: "This request is closed for replies." };
  const { files, error } = pickFiles(form, "attachments", who.guest ? PUBLIC_LIMITS : undefined);
  if (error) return { error };
  if (!parsed.data.body && files.length === 0) return { error: "Write a message or attach a file." };

  const internal = !who.guest && isStaff(who.actor.role) && form.get("internal") === "on";
  const [posted] = await db
    .insert(ticketEvents)
    .values({
      ticketId: t.id,
      actorId: who.userId,
      actorName: who.name,
      type: "comment",
      body: parsed.data.body || `Attached ${files.length} file(s).`,
      internal,
    })
    .returning({ id: ticketEvents.id, at: ticketEvents.createdAt });
  await storeFiles(t.id, who, files, posted.id);
  const now = new Date();
  const fromRequester = who.guest || who.actor.role === "requester";
  if (fromRequester) {
    // MIS staff get it by email now, then every few minutes until someone replies.
    await db
      .update(tickets)
      .set({ updatedAt: now, messageWaitingSince: t.messageWaitingSince ?? posted.at, messageRemindedAt: now })
      .where(eq(tickets.id, t.id));
    after(() => emailRequesterMessage(t.id));
  } else if (!internal && isStaff(who.actor.role)) {
    await db.update(tickets).set({ updatedAt: now, messageWaitingSince: null, messageRemindedAt: null }).where(eq(tickets.id, t.id));
    const text = parsed.data.body || `Attached ${files.length} file(s).`;
    after(() => emailRequesterUpdate(t.id, { kind: "reply", staff: who.name, text }));
  } else {
    await db.update(tickets).set({ updatedAt: now }).where(eq(tickets.id, t.id));
  }
  refresh(t.code);
  return { ok: "Reply posted." };
}

export async function changeStatus(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t, who } = r;
  const to = String(form.get("status") ?? "") as Status;
  const note = String(form.get("note") ?? "").trim().slice(0, 2000);
  if (!(STATUSES as readonly string[]).includes(to)) return { error: "Unknown status." };
  if (!canTransition(who.actor, t, to)) return { error: "You cannot make that change." };
  if ((to === "on_hold" || to === "cancelled") && !note && !who.guest && isStaff(who.actor.role)) {
    return { error: "Please give a reason." };
  }

  const now = new Date();
  const action = autoAction(t.actionTaken, t.status, to, !who.guest && isStaff(who.actor.role));
  // Re-check the status in the WHERE so two people clicking at once can't both win.
  const updated = await db
    .update(tickets)
    .set({
      ...(action && { actionTaken: action }),
      status: to,
      updatedAt: now,
      resolvedAt: to === "resolved" ? now : to === "in_progress" ? null : t.resolvedAt,
      closedAt: to === "closed" || to === "cancelled" ? now : null,
    })
    .where(and(eq(tickets.id, t.id), eq(tickets.status, t.status)))
    .returning({ id: tickets.id });
  if (!updated.length) return { error: "This request was just changed by someone else. Reload and try again." };

  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: who.userId,
    actorName: who.name,
    type: "status_change",
    fromStatus: t.status,
    toStatus: to,
    body: note || null,
  });
  // Tell the requester (not when they changed it themselves).
  if (!who.guest && isStaff(who.actor.role)) after(() => emailRequesterStatus(t.id, to, who.name, note));
  refresh(t.code);
  return { ok: `Status changed to ${STATUS_LABELS[to]}.` };
}

export async function assignTicket(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t } = r;
  const actor: Actor = { id: user.id, role: user.role };
  const raw = String(form.get("assigneeId") ?? "");
  const assigneeId = raw === "" || raw === "none" ? null : raw;
  if (!canAssign(actor, t, assigneeId)) return { error: "You cannot assign this request." };
  if (assigneeId === t.assignedToId) return { ok: "No change." };

  let assigneeName = "nobody";
  if (assigneeId) {
    const [a] = await db
      .select({ fullName: users.fullName, role: users.role, active: users.active })
      .from(users)
      .where(eq(users.id, assigneeId))
      .limit(1);
    if (!a || !a.active || a.role === "requester") return { error: "Choose an active MIS staff member." };
    assigneeName = a.fullName;
  }
  const status = statusAfterAssign(t.status, assigneeId);
  const updated = await db
    .update(tickets)
    .set({ assignedToId: assigneeId, status, updatedAt: new Date(), ...autoActionSet(t, status) })
    .where(and(eq(tickets.id, t.id), eq(tickets.status, t.status)))
    .returning({ id: tickets.id });
  if (!updated.length) return { error: "This request was just changed by someone else. Reload and try again." };
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: user.id,
    actorName: user.fullName,
    type: "assignment",
    body: assigneeId ? `Assigned to ${assigneeName}` : "Unassigned",
    fromStatus: t.status !== status ? t.status : null,
    toStatus: t.status !== status ? status : null,
  });
  if (assigneeId) await clearTicketNotices(t.id);
  if (assigneeId && assigneeId !== user.id) await notifyAssigned(t.id, assigneeId, user.fullName);
  if (assigneeId && !t.assignedToId) after(() => emailRequesterStatus(t.id, "assigned", assigneeName));
  else if (assigneeId && t.assignedToId) after(() => emailRequesterUpdate(t.id, { kind: "reassigned", staff: assigneeName }));
  refresh(t.code);
  return { ok: assigneeId ? `Assigned to ${assigneeName}.` : "Unassigned." };
}

export async function setPriority(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t } = r;
  const p = z.enum(PRIORITIES).safeParse(form.get("priority"));
  if (!p.success) return { error: "Unknown priority." };
  if (t.priority === p.data) return { ok: "No change." };
  await db.update(tickets).set({ priority: p.data, updatedAt: new Date() }).where(eq(tickets.id, t.id));
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: user.id,
    actorName: user.fullName,
    type: "comment",
    body: `Priority changed from ${t.priority} to ${p.data}.`,
  });
  after(() => emailRequesterUpdate(t.id, { kind: "priority", staff: user.fullName, priority: PRIORITY_LABELS[p.data] }));
  refresh(t.code);
  return { ok: "Priority updated." };
}

const rateSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose 1 to 5 stars.").max(5),
  feedback: z.string().trim().max(2000).optional(),
});

export async function rateTicket(_: ActionState, form: FormData): Promise<ActionState> {
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t, who } = r;
  const parsed = rateSchema.safeParse({ rating: form.get("rating"), feedback: form.get("feedback") ?? undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!canRate(who.actor, t)) return { error: "You cannot rate this request." };
  await db
    .update(tickets)
    .set({ rating: parsed.data.rating, feedback: parsed.data.feedback || null, updatedAt: new Date() })
    .where(eq(tickets.id, t.id));
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: who.userId,
    actorName: who.name,
    type: "rating",
    body: `Rated ${parsed.data.rating}/5${parsed.data.feedback ? `: ${parsed.data.feedback}` : ""}`,
  });
  refresh(t.code);
  return { ok: "Thank you for your feedback!" };
}

const actionSchema = z.object({
  actionTaken: z.enum(ACTIONS).nullable(),
  furtherActions: z.string().trim().max(3000),
  remarks: z.string().trim().max(3000),
});

/**
 * The MIS part of the paper form: action taken (for evaluation / approved / rejected),
 * further actions needed, and remarks. Each save is kept in the history.
 */
export async function updateAction(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t } = r;
  const parsed = actionSchema.safeParse({
    actionTaken: form.get("actionTaken") || null,
    furtherActions: form.get("furtherActions") ?? "",
    remarks: form.get("remarks") ?? "",
  });
  if (!parsed.success) return { error: "Choose one of the listed actions." };
  const v = parsed.data;
  const next = { actionTaken: v.actionTaken, furtherActions: v.furtherActions || null, remarks: v.remarks || null };
  const changed: string[] = [];
  if (next.actionTaken !== (t.actionTaken ?? null)) changed.push(`Action taken: ${next.actionTaken ?? "cleared"}`);
  if (next.furtherActions !== (t.furtherActions ?? null))
    changed.push(`Further actions: ${next.furtherActions ?? "cleared"}`);
  if (next.remarks !== (t.remarks ?? null)) changed.push(`Remarks: ${next.remarks ?? "cleared"}`);
  if (!changed.length) return { ok: "No change." };

  await db.update(tickets).set({ ...next, updatedAt: new Date() }).where(eq(tickets.id, t.id));
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: user.id,
    actorName: user.fullName,
    type: "action",
    body: changed.join("\n"),
  });
  after(() => emailRequesterUpdate(t.id, { kind: "action", staff: user.fullName, text: changed.join("\n") }));
  refresh(t.code);
  return { ok: "Action saved." };
}

/**
 * "Take this request": any free MIS staff member claims an unassigned request. The
 * update only succeeds while nobody owns it, so two people can't take it at once.
 */
export async function takeTicket(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const code = String(form.get("code") ?? "");
  const [t] = await db.select().from(tickets).where(eq(tickets.code, code)).limit(1);
  if (!t) return { error: "Request not found." };
  if (!(OPEN_STATUSES as readonly string[]).includes(t.status)) return { error: "This request is already finished." };
  if (t.assignedToId === user.id) return { ok: "This request is already yours." };
  const status = statusAfterAssign(t.status, user.id);
  const taken = await db
    .update(tickets)
    .set({ assignedToId: user.id, status, updatedAt: new Date(), ...autoActionSet(t, status) })
    .where(and(eq(tickets.id, t.id), isNull(tickets.assignedToId)))
    .returning({ id: tickets.id });
  if (!taken.length) {
    const [owner] = await db
      .select({ name: users.fullName })
      .from(tickets)
      .innerJoin(users, eq(tickets.assignedToId, users.id))
      .where(eq(tickets.id, t.id))
      .limit(1);
    return { error: `${owner?.name ?? "Someone"} already took this request.` };
  }
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: user.id,
    actorName: user.fullName,
    type: "assignment",
    body: `${user.fullName} took this request`,
    fromStatus: t.status !== status ? t.status : null,
    toStatus: t.status !== status ? status : null,
  });
  await markTicketNotificationsRead(user.id, t.id);
  await clearTicketNotices(t.id);
  after(() => emailRequesterStatus(t.id, "assigned", user.fullName));
  refresh(t.code);
  revalidatePath("/requests");
  revalidatePath("/dashboard");
  return { ok: `You took ${t.code}.` };
}

/** Statuses MIS staff can set on many requests at once from the requests list. */
const BULK_TARGETS: Status[] = ["in_progress", "on_hold", "resolved", "closed", "cancelled"];

/**
 * Changes the status of several requests at once (MIS staff). Admins may set any of
 * BULK_TARGETS; technicians follow the normal rules per request. Requests that already
 * have that status, or that the user may not change, are skipped and counted.
 */
export async function bulkChangeStatus(ids: number[], status: string, note: string): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const to = status as Status;
  if (!BULK_TARGETS.includes(to)) return { error: "Choose a status." };
  const list = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
  if (!list.length) return { error: "Tick at least one request." };
  const reason = String(note ?? "").trim().slice(0, 2000);
  if ((to === "on_hold" || to === "cancelled") && !reason) return { error: "Please give a reason." };

  const rows = await db
    .select({
      id: tickets.id,
      code: tickets.code,
      status: tickets.status,
      requesterId: tickets.requesterId,
      assignedToId: tickets.assignedToId,
      resolvedAt: tickets.resolvedAt,
      actionTaken: tickets.actionTaken,
    })
    .from(tickets)
    .where(inArray(tickets.id, list));
  const actor: Actor = { id: user.id, role: user.role };
  const now = new Date();
  let changed = 0;
  let skipped = 0;
  for (const t of rows) {
    if (t.status === to || !(user.role === "admin" || canTransition(actor, t, to))) {
      skipped++;
      continue;
    }
    const action = autoAction(t.actionTaken, t.status, to, true);
    const done = await db
      .update(tickets)
      .set({
        ...(action && { actionTaken: action }),
        status: to,
        updatedAt: now,
        resolvedAt: to === "resolved" ? now : to === "in_progress" ? null : t.resolvedAt,
        closedAt: to === "closed" || to === "cancelled" ? now : null,
      })
      .where(and(eq(tickets.id, t.id), eq(tickets.status, t.status)))
      .returning({ id: tickets.id });
    if (!done.length) {
      skipped++;
      continue;
    }
    await db.insert(ticketEvents).values({
      ticketId: t.id,
      actorId: user.id,
      actorName: user.fullName,
      type: "status_change",
      fromStatus: t.status,
      toStatus: to,
      body: reason || null,
    });
    const id = t.id;
    after(() => emailRequesterStatus(id, to, user.fullName, reason));
    refresh(t.code);
    changed++;
  }
  revalidatePath("/requests");
  revalidatePath("/dashboard");
  const label = STATUS_LABELS[to];
  if (!changed) return { error: `Nothing changed — the selected requests are already ${label} or can't be changed by you.` };
  return {
    ok: `${changed} request${changed === 1 ? "" : "s"} changed to ${label}.${skipped ? ` ${skipped} skipped (already ${label} or not allowed).` : ""}`,
  };
}

/** MIS staff correct (or clear) the day the requester needs it. */
export async function setNeededOn(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const r = await resolve(form);
  if ("error" in r) return r;
  const { t } = r;
  const raw = String(form.get("neededOn") ?? "").trim();
  if (raw && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { error: "Pick a valid date." };
  const neededOn = raw || null;
  if (neededOn === t.neededOn) return { ok: "No change." };
  await db.update(tickets).set({ neededOn, neededRemindedOn: null, updatedAt: new Date() }).where(eq(tickets.id, t.id));
  await db.insert(ticketEvents).values({
    ticketId: t.id,
    actorId: user.id,
    actorName: user.fullName,
    type: "comment",
    internal: true,
    body: neededOn ? `Needed on set to ${neededOn}.` : "Needed-on date cleared.",
  });
  after(() => emailRequesterUpdate(t.id, { kind: "needed", staff: user.fullName, day: neededOn }));
  refresh(t.code);
  return { ok: neededOn ? "Date saved. MIS will be reminded the day before and on the day." : "Date cleared." };
}
