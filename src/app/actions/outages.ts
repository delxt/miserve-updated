"use server";

import { revalidatePath } from "@/lib/live";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";

const { networkOutages } = schema;

/** "2026-12-02T08:30" typed in Manila time → Date. */
const manila = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
  const d = new Date(`${s}:00+08:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Logs a campus network outage (MIS staff). Leave the end empty while it's still down. */
export async function saveOutage(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const startedAt = manila(form.get("startedAt"));
  const endedAt = form.get("endedAt") ? manila(form.get("endedAt")) : null;
  const cause = String(form.get("cause") ?? "").trim().slice(0, 300);
  const id = Number(form.get("id")) || null;
  if (!startedAt) return { error: "Enter when the network went down." };
  if (form.get("endedAt") && !endedAt) return { error: "Enter a valid time it came back." };
  if (endedAt && endedAt <= startedAt) return { error: "The time it came back must be after it went down." };
  if (startedAt > new Date()) return { error: "The start can't be in the future." };
  if (cause.length < 3) return { error: "Say briefly what was down or why." };
  if (id) await db.update(networkOutages).set({ startedAt, endedAt, cause }).where(eq(networkOutages.id, id));
  else await db.insert(networkOutages).values({ startedAt, endedAt, cause, createdById: user.id });
  revalidatePath("/reports");
  return { ok: id ? "Outage updated." : endedAt ? "Outage logged." : "Outage logged — mark when it's back up." };
}

export async function deleteOutage(id: number): Promise<ActionState> {
  await requireUser(["technician", "admin"]);
  await db.delete(networkOutages).where(eq(networkOutages.id, Number(id)));
  revalidatePath("/reports");
  return { ok: "Outage removed." };
}
