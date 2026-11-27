"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { imageFiles, removeImage, saveImage } from "@/lib/media";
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

  const holderId = str(form.get("holderId"), 40);
  let holderName = str(form.get("holderName"), 200);
  if (holderId) {
    const [h] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, holderId)).limit(1);
    if (!h) return { error: "Choose a holder from the list." };
    holderName = h.fullName;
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
    const [row] = await db
      .insert(equipment)
      .values({ ...values, photoPath, createdById: user.id })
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
