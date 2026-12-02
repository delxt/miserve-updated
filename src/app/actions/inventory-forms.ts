"use server";

import { revalidatePath } from "@/lib/live";
import { randomBytes } from "node:crypto";
import { and, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { clientIp, rateLimit } from "@/lib/guest";
import { imageFiles, saveImage } from "@/lib/media";
import { EQUIPMENT_TYPES } from "@/lib/mis-tools";
import { nextPropertyNumbers } from "@/lib/property-no";

const { inventoryForms: forms, inventorySubmissions: subs, inventorySubmissionItems: items, equipment, departments } = schema;
const STAFF: ("technician" | "admin")[] = ["technician", "admin"];
const CONDITIONS = ["serviceable", "needs_repair", "unserviceable"] as const;
const STATUS_FROM_CONDITION = { serviceable: "active", needs_repair: "in_repair", unserviceable: "inactive" } as const;

function refresh(formId?: number) {
  revalidatePath("/equipment");
  revalidatePath("/equipment/forms");
  if (formId) revalidatePath(`/equipment/forms/${formId}`);
}

// ---- MIS: manage forms ------------------------------------------------------

export async function createInventoryForm(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(STAFF);
  const title = String(form.get("title") ?? "").trim().slice(0, 150);
  const instructions = String(form.get("instructions") ?? "").trim().slice(0, 2000);
  if (title.length < 3) return { error: "Give the form a title, e.g. Inventory 2026." };
  await db.insert(forms).values({
    title,
    instructions: instructions || null,
    token: randomBytes(9).toString("base64url"),
    createdById: user.id,
  });
  refresh();
  return { ok: `"${title}" is ready. Copy each office's link and send it.` };
}

export async function setInventoryFormActive(id: number, active: boolean) {
  await requireUser(STAFF);
  await db.update(forms).set({ active }).where(eq(forms.id, id));
  refresh(id);
  return { ok: active ? "Form is open — offices can send their lists." : "Form is closed — the link no longer accepts lists." };
}

export async function deleteInventoryForm(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  await db.delete(forms).where(eq(forms.id, Number(fd.get("id"))));
  refresh();
  return { ok: "Form deleted. Items already added to the inventory stay." };
}

// ---- Public: an office sends its list ----------------------------------------

const itemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().max(100).optional(),
  serialNo: z.string().trim().max(200).optional(),
  propertyNo: z.string().trim().max(100).optional(),
  holderName: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  condition: z.enum(CONDITIONS).catch("serviceable"),
  notes: z.string().trim().max(1000).optional(),
});

export async function submitInventory(_: ActionState, form: FormData): Promise<ActionState & { key?: string }> {
  if (String(form.get("website") ?? "") !== "") return { error: "Something went wrong. Please try again." };
  if (!rateLimit(`invform:${await clientIp()}`, 12, 60 * 60 * 1000)) {
    return { error: "Too many lists from this device. Please wait a while and try again." };
  }
  const token = String(form.get("token") ?? "");
  const [f] = await db.select().from(forms).where(eq(forms.token, token)).limit(1);
  if (!f) return { error: "This form link is not valid." };
  if (!f.active) return { error: "This form is closed. Please ask the MIS office." };

  const departmentId = Number(form.get("departmentId"));
  const [dept] = departmentId
    ? await db.select({ id: departments.id }).from(departments).where(eq(departments.id, departmentId)).limit(1)
    : [];
  if (!dept) return { error: "Choose your office." };
  const submitterName = String(form.get("submitterName") ?? "").trim().slice(0, 120);
  if (submitterName.length < 2) return { error: "Enter your name." };
  const email = String(form.get("submitterEmail") ?? "").trim().toLowerCase().slice(0, 200);
  if (email && !z.string().email().safeParse(email).success) return { error: "Check the email address." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("items") ?? "[]"));
  } catch {
    return { error: "Something went wrong with the list. Please try again." };
  }
  if (!Array.isArray(raw) || raw.length === 0) return { error: "Add at least one item." };
  if (raw.length > 60) return { error: "Send up to 60 items at a time." };
  const parsed = [];
  for (const [i, r] of raw.entries()) {
    const p = itemSchema.safeParse(r);
    if (!p.success) return { error: `Item ${i + 1}: enter its name.` };
    const { files, error } = imageFiles(form, `photo-${i}`);
    if (error) return { error: `Item ${i + 1}: ${error}` };
    if (!files[0]) return { error: `Item ${i + 1} (${p.data.name}): take a photo of it — every item needs one.` };
    parsed.push({ ...p.data, photo: files[0] ?? null });
  }

  // "Where is it?" is picked from the office list; blank = the sending office.
  const officeNames = new Map(
    (await db.select({ id: departments.id, name: departments.name }).from(departments)).map((o) => [String(o.id), o.name]),
  );
  const accessKey = randomBytes(12).toString("base64url");
  const [sub] = await db
    .insert(subs)
    .values({ formId: f.id, departmentId: dept.id, submitterName, submitterEmail: email || null, accessKey })
    .returning({ id: subs.id });
  for (const it of parsed) {
    const photoPath = it.photo ? await saveImage("equipment", it.photo) : null;
    await db.insert(items).values({
      submissionId: sub.id,
      name: it.name,
      type: it.type && EQUIPMENT_TYPES.includes(it.type) ? it.type : it.type || "Other",
      serialNo: it.serialNo || null,
      // Property numbers are given by MIS when the item is approved.
      propertyNo: null,
      holderName: it.holderName || null,
      location: it.location && it.location !== String(dept.id) ? (officeNames.get(it.location) ?? null) : null,
      condition: it.condition,
      notes: it.notes || null,
      photoPath,
    });
  }
  refresh(f.id);
  return {
    ok: `Thank you! ${parsed.length} item${parsed.length === 1 ? "" : "s"} sent to the MIS office.`,
    key: accessKey,
  };
}

// ---- MIS: review what offices sent --------------------------------------------

/** Inventory items with the same serial or property number. */
async function findMatch(serialNo: string | null, propertyNo: string | null) {
  const conds = [];
  if (serialNo) conds.push(sql`lower(${equipment.serialNo}) = ${serialNo.toLowerCase()}`);
  if (propertyNo) conds.push(sql`lower(${equipment.propertyNo}) = ${propertyNo.toLowerCase()}`);
  if (!conds.length) return null;
  const [m] = await db.select({ id: equipment.id, name: equipment.name }).from(equipment).where(or(...conds)).limit(1);
  return m ?? null;
}

async function applyItem(itemId: number, decision: "add" | "update" | "reject", userId: string) {
  const [row] = await db
    .select({ it: items, departmentId: subs.departmentId, formId: subs.formId })
    .from(items)
    .innerJoin(subs, eq(items.submissionId, subs.id))
    .where(eq(items.id, itemId))
    .limit(1);
  if (!row || row.it.status !== "pending") return { formId: row?.formId, done: false };
  const it = row.it;
  let equipmentId: number | null = null;
  let status: "added" | "updated" | "rejected" = "rejected";
  if (decision !== "reject") {
    const values = {
      holderName: it.holderName,
      location: it.location,
      status: STATUS_FROM_CONDITION[it.condition as (typeof CONDITIONS)[number]] ?? "active",
      departmentId: row.departmentId,
      updatedAt: new Date(),
    };
    const match = decision === "update" ? await findMatch(it.serialNo, it.propertyNo) : null;
    if (match) {
      await db
        .update(equipment)
        .set({ ...values, ...(it.photoPath ? { photoPath: it.photoPath } : {}) })
        .where(eq(equipment.id, match.id));
      equipmentId = match.id;
      status = "updated";
    } else {
      const propertyNo = it.propertyNo ?? (row.departmentId ? (await nextPropertyNumbers(row.departmentId))[0] : null);
      const [e] = await db
        .insert(equipment)
        .values({
          ...values,
          name: it.name,
          type: it.type,
          serialNo: it.serialNo,
          propertyNo,
          notes: it.notes,
          photoPath: it.photoPath,
          createdById: userId,
        })
        .returning({ id: equipment.id });
      equipmentId = e.id;
      status = "added";
    }
  }
  await db
    .update(items)
    .set({ status, equipmentId, reviewedById: userId, reviewedAt: new Date() })
    .where(and(eq(items.id, itemId), eq(items.status, "pending")));
  const [eq2] = equipmentId ? await db.select({ p: equipment.propertyNo }).from(equipment).where(eq(equipment.id, equipmentId)).limit(1) : [];
  return { formId: row.formId, done: true, status, propertyNo: eq2?.p ?? null };
}

export async function reviewItem(itemId: number, decision: "add" | "update" | "reject") {
  const user = await requireUser(STAFF);
  const r = await applyItem(itemId, decision, user.id);
  refresh(r.formId ?? undefined);
  if (!r.done) return { error: "This item was already reviewed." };
  return {
    ok:
      r.status === "added"
        ? `Approved and added${r.propertyNo ? ` as ${r.propertyNo}` : ""}.`
        : r.status === "updated"
          ? `Approved — updated ${r.propertyNo ?? "the existing item"}.`
          : "Not approved.",
  };
}

/** Adds every pending item of one submission (updating matches instead of duplicating). */
export async function acceptSubmission(submissionId: number) {
  const user = await requireUser(STAFF);
  const pending = await db
    .select({ id: items.id, serialNo: items.serialNo, propertyNo: items.propertyNo })
    .from(items)
    .where(and(eq(items.submissionId, submissionId), eq(items.status, "pending")));
  let added = 0;
  let updated = 0;
  let formId: number | undefined;
  for (const p of pending) {
    const match = await findMatch(p.serialNo, p.propertyNo);
    const r = await applyItem(p.id, match ? "update" : "add", user.id);
    formId = r.formId ?? formId;
    if (r.status === "added") added++;
    if (r.status === "updated") updated++;
  }
  refresh(formId);
  return { ok: `Approved: ${added} added${updated ? `, ${updated} updated` : ""}.` };
}
