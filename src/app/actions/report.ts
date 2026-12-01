"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { SIGNATORY_KEYS } from "@/lib/accomplishment";

/** Saves the three signatories printed at the bottom of the accomplishment report. */
export async function saveSignatories(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["technician", "admin"]);
  for (const k of SIGNATORY_KEYS) {
    const value = String(form.get(k) ?? "").trim().slice(0, 150);
    if (!value) return { error: "Fill in every name and title." };
    await db
      .insert(schema.siteSettings)
      .values({ key: `report.${k}`, value })
      .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value } });
  }
  revalidatePath("/reports");
  return { ok: "Signatories saved." };
}
