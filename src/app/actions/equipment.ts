"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { imageFiles, removeImage, saveImage } from "@/lib/media";
import { nextPropertyNumbers } from "@/lib/property-no";
import {
  EQUIPMENT_STATUS,
  REPAIR_STATUS,
  REPAIR_TYPES,
  fromManilaInput,
  moneyOrNull,
  str,
} from "@/lib/mis-tools";

const { equipment, equipmentRepairs, users, tickets } = schema;
const STAFF = ["technician", "admin"] as const;

function pick<T extends readonly string[]>(list: T, v: FormDataEntryValue | null, fallback: T[number]): T[number] {
  const s = String(v ?? "");
  return (list as readonly string[]).includes(s) ? (s as T[number]) : fallback;
}

export async function saveEquipment(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser([...STAFF]);
  const id = Number(form.get("id")) || null;
  const name = str(form.get("name"), 200);
  const type = str(form.get("type"), 100);
  if (!name) return { error: "Enter the equipment name." };
  if (!type) return { error: "Choose the equipment type." };
  const cost = moneyOrNull(form.get("purchaseCost"));
  const value = moneyOrNull(form.get("currentValue"));
  if (cost === "invalid" || value === "invalid") return { error: "Enter amounts as numbers, e.g. 68900.00." };
  const { files, error } = imageFiles(form, "photo");
  if (error) return { error };

  // One holder field: a typed name is linked to the matching account when there is one.
  const holderName = str(form.get("holderName"), 200);
  let holderId: string | null = null;
  if (holderName) {
    const [h] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.active, true), sql`lower(${users.fullName}) = ${holderName.toLowerCase()}`))
      .limit(1);
    holderId = h?.id ?? null;
  }
  const purchaseDate = str(form.get("purchaseDate"), 10);
  const values = {
    name,
    type,
    serialNo: str(form.get("serialNo"), 200),
    model: str(form.get("model"), 200),
    propertyNo: str(form.get("propertyNo"), 100),
    departmentId: Number(form.get("departmentId")) || null,
    holderId: holderId || null,
    holderName,
    releasedAt: fromManilaInput(str(form.get("releasedAt"), 20)),
    expectedReturnAt: fromManilaInput(str(form.get("expectedReturnAt"), 20)),
    status: pick(EQUIPMENT_STATUS, form.get("status"), "active"),
    location: str(form.get("location"), 200),
    description: str(form.get("description"), 3000),
    notes: str(form.get("notes"), 3000),
    fundCluster: str(form.get("fundCluster"), 100),
    purchaseDate: purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) ? purchaseDate : null,
    purchaseCost: cost,
    currentValue: value,
    updatedAt: new Date(),
  };

  let savedId = id;
  if (id) {
    const [old] = await db.select({ photoPath: equipment.photoPath }).from(equipment).where(eq(equipment.id, id)).limit(1);
    if (!old) return { error: "That item no longer exists." };
    let photoPath = old.photoPath;
    if (files[0]) {
      photoPath = await saveImage("equipment", files[0]);
      await removeImage(old.photoPath);
    } else if (form.get("removePhoto") === "on") {
      await removeImage(old.photoPath);
      photoPath = null;
    }
    await db.update(equipment).set({ ...values, photoPath }).where(eq(equipment.id, id));
  } else {
    const photoPath = files[0] ? await saveImage("equipment", files[0]) : null;
    // No property no. typed: the office's next one (MIS-004…).
    const propertyNo = values.propertyNo ?? (values.departmentId ? (await nextPropertyNumbers(values.departmentId))[0] : null);
    const [row] = await db
      .insert(equipment)
      .values({ ...values, propertyNo, photoPath, createdById: user.id })
      .returning({ id: equipment.id });
    savedId = row.id;
  }
  revalidatePath("/equipment");
  revalidatePath(`/equipment/${savedId}`);
  return { ok: id ? "Equipment updated." : `${name} added to the inventory.` };
}

export async function deleteEquipment(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const id = Number(form.get("id"));
  const [old] = await db.delete(equipment).where(eq(equipment.id, id)).returning({ photoPath: equipment.photoPath });
  if (old) await removeImage(old.photoPath);
  revalidatePath("/equipment");
  redirect("/equipment");
}

export async function saveRepair(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser([...STAFF]);
  const id = Number(form.get("id")) || null;
  const equipmentId = Number(form.get("equipmentId")) || null;
  let snapshot = {
    equipmentName: str(form.get("equipmentName"), 200),
    equipmentSerial: str(form.get("equipmentSerial"), 200),
    equipmentType: str(form.get("equipmentType"), 100),
  };
  if (equipmentId) {
    const [e] = await db.select().from(equipment).where(eq(equipment.id, equipmentId)).limit(1);
    if (!e) return { error: "That item no longer exists." };
    snapshot = { equipmentName: e.name, equipmentSerial: e.serialNo, equipmentType: e.type };
  }
  const equipmentName = snapshot.equipmentName;
  if (!equipmentName) return { error: "Choose the equipment, or type its name." };

  const est = moneyOrNull(form.get("costEstimate"));
  const actual = moneyOrNull(form.get("actualCost"));
  if (est === "invalid" || actual === "invalid") return { error: "Enter amounts as numbers, e.g. 450.00." };

  const technicianId = str(form.get("technicianId"), 40);
  let technicianName = str(form.get("technicianName"), 200);
  if (technicianId) {
    const [t] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, technicianId)).limit(1);
    technicianName = t?.fullName ?? technicianName;
  }
  if (!technicianName) technicianName = user.fullName;

  const ticketCode = str(form.get("ticketCode"), 30);
  let ticketId: number | null = null;
  if (ticketCode) {
    const [t] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.code, ticketCode)).limit(1);
    if (!t) return { error: `No request with ticket number ${ticketCode}.` };
    ticketId = t.id;
  }

  const status = pick(REPAIR_STATUS, form.get("status"), "pending");
  const values = {
    equipmentId,
    ...snapshot,
    equipmentName,
    ticketId,
    issue: str(form.get("issue"), 3000),
    type: pick(REPAIR_TYPES, form.get("type"), "repair"),
    technicianName,
    technicianId: technicianId || null,
    status,
    costEstimate: est,
    actualCost: actual,
    partsReplaced: str(form.get("partsReplaced"), 1000),
    notes: str(form.get("notes"), 3000),
    location: str(form.get("location"), 200),
    startedAt: fromManilaInput(str(form.get("startedAt"), 20)),
    completedAt: fromManilaInput(str(form.get("completedAt"), 20)) ?? (status === "completed" ? new Date() : null),
    updatedAt: new Date(),
  };
  if (id) await db.update(equipmentRepairs).set(values).where(eq(equipmentRepairs.id, id));
  else await db.insert(equipmentRepairs).values({ ...values, createdById: user.id });

  // Keep the item's status in step with open repairs.
  if (equipmentId && (status === "in_progress" || status === "pending")) {
    await db.update(equipment).set({ status: "in_repair", updatedAt: new Date() }).where(eq(equipment.id, equipmentId));
  }
  revalidatePath("/equipment");
  revalidatePath("/equipment/repairs");
  if (equipmentId) revalidatePath(`/equipment/${equipmentId}`);
  return { ok: id ? "Repair record updated." : "Repair record added." };
}

export async function deleteRepair(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const id = Number(form.get("id"));
  const [row] = await db
    .delete(equipmentRepairs)
    .where(eq(equipmentRepairs.id, id))
    .returning({ equipmentId: equipmentRepairs.equipmentId });
  revalidatePath("/equipment/repairs");
  if (row?.equipmentId) revalidatePath(`/equipment/${row.equipmentId}`);
  return { ok: "Repair record deleted." };
}

/**
 * Next property number in a series: "PC-009" → "PC-010", "LAB1-PC9" → "LAB1-PC10".
 * Without trailing digits, "-02", "-03"… is added.
 */
function nextPropertyNo(base: string, step: number): string {
  if (step === 0) return base;
  const m = base.match(/^(.*?)(\d+)$/);
  if (!m) return `${base}-${String(step + 1).padStart(2, "0")}`;
  const n = String(Number(m[2]) + step).padStart(m[2].length, "0");
  return `${m[1]}${n}`;
}

/**
 * Quick add from the inventory page: one item, or several identical ones at once
 * (e.g. 20 lab desktops) with numbered property numbers.
 */
export async function quickAddEquipment(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser([...STAFF]);
  const name = str(form.get("name"), 200);
  const type = str(form.get("type"), 100);
  if (!name) return { error: "Type the item name." };
  if (!type) return { error: "Choose the type." };
  const qty = Math.min(Math.max(Number(form.get("quantity")) || 1, 1), 100);
  const propertyNo = str(form.get("propertyNo"), 100);
  const base = {
    name,
    type,
    departmentId: Number(form.get("departmentId")) || null,
    location: str(form.get("location"), 200),
    status: "active" as const,
    createdById: user.id,
  };
  // Blank property no.: the office's next numbers (MIS-004, MIS-005…).
  const auto = !propertyNo && base.departmentId ? await nextPropertyNumbers(base.departmentId, qty) : null;
  const rows = [];
  for (let i = 0; i < qty; i++) {
    rows.push({ ...base, propertyNo: propertyNo ? nextPropertyNo(propertyNo, i) : (auto?.[i] ?? null) });
  }
  await db.insert(equipment).values(rows);
  revalidatePath("/equipment");
  return { ok: qty === 1 ? `${name} added.` : `${qty} × ${name} added.` };
}

export type ImportRow = {
  name: string;
  type: string;
  serialNo?: string;
  model?: string;
  propertyNo?: string;
  office?: string;
  location?: string;
  holder?: string;
  purchaseDate?: string;
  purchaseCost?: string;
  fundCluster?: string;
  status?: string;
  notes?: string;
};

/** Bulk add from rows pasted from Excel / Google Sheets (checked again here). */
export async function importEquipment(rows: ImportRow[]): Promise<ActionState & { added?: number; skipped?: string[] }> {
  const user = await requireUser([...STAFF]);
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Nothing to import." };
  if (rows.length > 1000) return { error: "Import up to 1,000 rows at a time." };
  const offices = await db.select({ id: schema.departments.id, name: schema.departments.name, code: schema.departments.code }).from(schema.departments);
  const officeId = (v?: string) => {
    const k = (v ?? "").trim().toLowerCase();
    if (!k) return null;
    return offices.find((o) => o.name.toLowerCase() === k || (o.code ?? "").toLowerCase() === k)?.id ?? null;
  };
  const STATUS: Record<string, (typeof EQUIPMENT_STATUS)[number]> = {
    active: "active",
    serviceable: "active",
    inactive: "inactive",
    unserviceable: "inactive",
    "in repair": "in_repair",
    in_repair: "in_repair",
    "under repair": "in_repair",
    retired: "retired",
    disposed: "retired",
  };
  const skipped: string[] = [];
  const values = [];
  for (const [i, r] of rows.entries()) {
    const name = String(r.name ?? "").trim().slice(0, 200);
    const type = String(r.type ?? "").trim().slice(0, 100) || "Other";
    if (!name) {
      skipped.push(`Row ${i + 1}: no name`);
      continue;
    }
    const cost = moneyOrNull(r.purchaseCost ?? "");
    const date = String(r.purchaseDate ?? "").trim();
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date)
        ? (() => {
            const [m, d, y] = date.split("/");
            return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
          })()
        : null;
    values.push({
      name,
      type,
      serialNo: r.serialNo?.trim().slice(0, 200) || null,
      model: r.model?.trim().slice(0, 200) || null,
      propertyNo: r.propertyNo?.trim().slice(0, 100) || null,
      departmentId: officeId(r.office),
      location: r.location?.trim().slice(0, 200) || null,
      holderName: r.holder?.trim().slice(0, 200) || null,
      purchaseDate: isoDate,
      purchaseCost: cost === "invalid" ? null : cost,
      fundCluster: r.fundCluster?.trim().slice(0, 100) || null,
      status: STATUS[(r.status ?? "").trim().toLowerCase()] ?? "active",
      notes: r.notes?.trim().slice(0, 3000) || null,
      createdById: user.id,
    });
  }
  // Rows with an office but no property no. get the office's next numbers.
  const needs = new Map<number, number>();
  for (const v of values) if (!v.propertyNo && v.departmentId) needs.set(v.departmentId, (needs.get(v.departmentId) ?? 0) + 1);
  for (const [dept, n] of needs) {
    const nums = await nextPropertyNumbers(dept, n);
    for (const v of values) if (!v.propertyNo && v.departmentId === dept) v.propertyNo = nums.shift() ?? null;
  }
  if (values.length) await db.insert(equipment).values(values);
  revalidatePath("/equipment");
  return { ok: `${values.length} item${values.length === 1 ? "" : "s"} added.`, added: values.length, skipped };
}
