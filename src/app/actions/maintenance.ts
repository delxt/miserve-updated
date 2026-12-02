"use server";

import { revalidatePath } from "@/lib/live";
import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { str } from "@/lib/mis-tools";

const { maintenanceGrid: grid, maintenanceOffices: offices, maintenancePrepared: prepared } = schema;
const STAFF: ("technician" | "admin")[] = ["technician", "admin"];

const validYear = (y: number) => Number.isInteger(y) && y >= 2000 && y <= 2100;

/**
 * Cycles one cell of the yearly schedule: empty → planned → done → empty.
 * Returns the new state so the grid can show it straight away.
 */
export async function toggleCell(departmentId: number, year: number, month: number) {
  const user = await requireUser(STAFF);
  if (!validYear(year) || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(departmentId)) {
    return { error: "Invalid cell." } as const;
  }
  const where = and(eq(grid.departmentId, departmentId), eq(grid.year, year), eq(grid.month, month));
  const [cell] = await db.select({ id: grid.id, status: grid.status }).from(grid).where(where).limit(1);
  let next: "planned" | "done" | null;
  if (!cell) {
    await db.insert(grid).values({ departmentId, year, month, status: "planned", createdById: user.id }).onConflictDoNothing();
    next = "planned";
  } else if (cell.status === "planned") {
    await db.update(grid).set({ status: "done", updatedAt: new Date() }).where(eq(grid.id, cell.id));
    next = "done";
  } else {
    await db.delete(grid).where(eq(grid.id, cell.id));
    next = null;
  }
  revalidatePath("/maintenance");
  return { status: next } as const;
}

export async function addScheduleOffice(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(STAFF);
  const departmentId = Number(form.get("departmentId"));
  if (!departmentId) return { error: "Choose an office." };
  const [{ top }] = await db.select({ top: max(offices.sortOrder) }).from(offices);
  await db
    .insert(offices)
    .values({ departmentId, sortOrder: (top ?? 0) + 1 })
    .onConflictDoNothing();
  revalidatePath("/maintenance");
  return { ok: "Office added to the schedule." };
}

export async function removeScheduleOffice(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(STAFF);
  const departmentId = Number(form.get("departmentId"));
  await db.delete(offices).where(eq(offices.departmentId, departmentId));
  revalidatePath("/maintenance");
  return { ok: "Office removed from the schedule. Its marks are kept." };
}

export async function savePrepared(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(STAFF);
  const year = Number(form.get("year"));
  if (!validYear(year)) return { error: "Invalid year." };
  const date = str(form.get("preparedDate"), 10);
  const values = {
    preparedBy: str(form.get("preparedBy"), 200),
    position: str(form.get("position"), 200),
    preparedDate: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    updatedAt: new Date(),
  };
  await db
    .insert(prepared)
    .values({ year, ...values })
    .onConflictDoUpdate({ target: prepared.year, set: values });
  revalidatePath("/maintenance");
  return { ok: "Prepared-by details saved." };
}

export async function clearYear(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const year = Number(form.get("year"));
  if (!validYear(year)) return { error: "Invalid year." };
  await db.delete(grid).where(eq(grid.year, year));
  revalidatePath("/maintenance");
  return { ok: `All marks for ${year} were cleared.` };
}

const visitSchema = z
  .object({
    departmentId: z.coerce.number().int().positive(),
    year: z.coerce.number().int().min(2000).max(2100),
    month: z.coerce.number().int().min(1).max(12),
    status: z.enum(["none", "planned", "done"]),
    totalUnits: z.union([z.literal(""), z.coerce.number().int().min(0, "Units can't be negative.").max(10000)]).optional(),
    maintainedUnits: z.union([z.literal(""), z.coerce.number().int().min(0, "Units can't be negative.").max(10000)]).optional(),
    visitedOn: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.totalUnits === "" || v.maintainedUnits === "" || v.totalUnits === undefined || v.maintainedUnits === undefined || v.maintainedUnits <= v.totalUnits, {
    message: "Units maintained can't be more than the units in the office.",
  });

/** Saves one scheduled visit: planned or done, and how many ICT units were maintained. */
export async function saveVisit(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(STAFF);
  const parsed = visitSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const where = and(eq(grid.departmentId, v.departmentId), eq(grid.year, v.year), eq(grid.month, v.month));
  if (v.status === "none") {
    await db.delete(grid).where(where);
    revalidatePath("/maintenance");
    return { ok: "Visit removed from the schedule." };
  }
  const num = (x: number | "" | undefined) => (x === "" || x === undefined ? null : x);
  const values = {
    status: v.status,
    totalUnits: num(v.totalUnits),
    maintainedUnits: v.status === "done" ? num(v.maintainedUnits) : null,
    visitedOn: v.status === "done" && v.visitedOn ? v.visitedOn : null,
    notes: v.notes || null,
    updatedAt: new Date(),
  };
  await db
    .insert(grid)
    .values({ departmentId: v.departmentId, year: v.year, month: v.month, createdById: user.id, ...values })
    .onConflictDoUpdate({ target: [grid.departmentId, grid.year, grid.month], set: values });
  revalidatePath("/maintenance");
  return { ok: v.status === "done" ? "Visit saved as done." : "Visit planned." };
}
