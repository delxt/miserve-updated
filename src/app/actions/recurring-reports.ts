"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";

const { recurringReports } = schema;
const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max) || null;

/** Adds or edits a recurring institutional report on the automation list (MIS staff). */
export async function saveRecurringReport(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const id = Number(form.get("id")) || null;
  const name = text(form.get("name"), 200);
  const automated = form.get("automated") === "on";
  const automatedOn = automated ? text(form.get("automatedOn"), 10) : null;
  const system = automated ? text(form.get("system"), 120) : null;
  const notes = text(form.get("notes"), 1000);
  if (!name || name.length < 3) return { error: "Enter the name of the report." };
  if (automated && (!automatedOn || !/^\d{4}-\d{2}-\d{2}$/.test(automatedOn))) return { error: "Enter when it was automated." };
  const values = { name, automatedOn, system, notes };
  if (id) await db.update(recurringReports).set(values).where(eq(recurringReports.id, id));
  else await db.insert(recurringReports).values({ ...values, createdById: user.id });
  revalidatePath("/reports");
  return { ok: id ? "Report updated." : "Report added." };
}

export async function deleteRecurringReport(id: number): Promise<ActionState> {
  await requireUser(["technician", "admin"]);
  await db.delete(recurringReports).where(eq(recurringReports.id, Number(id)));
  revalidatePath("/reports");
  return { ok: "Report removed from the list." };
}
