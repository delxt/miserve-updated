"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { str } from "@/lib/mis-tools";

const { ictChecklists: lists, ictChecklistItems: items, departments } = schema;
const STATUSES = ["draft", "completed", "reviewed"] as const;

export async function saveChecklist(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser(["technician", "admin"]);
  const id = Number(form.get("id")) || null;
  const department = str(form.get("department"), 200);
  const departmentId = Number(form.get("departmentId")) || null;
  const checkDate = str(form.get("checkDate"), 10);
  if (!department) return { error: "Enter the department." };
  if (!checkDate || !/^\d{4}-\d{2}-\d{2}$/.test(checkDate)) return { error: "Choose the check date." };
  if (departmentId) {
    const [d] = await db.select({ id: departments.id }).from(departments).where(eq(departments.id, departmentId)).limit(1);
    if (!d) return { error: "Choose an office from the list." };
  }
  const statusRaw = String(form.get("status") ?? "");
  const status = (STATUSES as readonly string[]).includes(statusRaw) ? (statusRaw as (typeof STATUSES)[number]) : "draft";

  const count = Math.min(Number(form.get("itemCount")) || 0, 100);
  const rows: { section: string; text: string; checked: boolean; remarks: string | null; sortOrder: number }[] = [];
  for (let i = 0; i < count; i++) {
    const text = str(form.get(`text-${i}`), 1000);
    const section = str(form.get(`section-${i}`), 60);
    if (!text || !section) continue;
    rows.push({
      section,
      text,
      checked: form.get(`checked-${i}`) === "on",
      remarks: str(form.get(`remarks-${i}`), 500),
      sortOrder: i,
    });
  }
  if (!rows.length) return { error: "The checklist has no items." };

  const values = {
    department,
    departmentId,
    propertyNo: str(form.get("propertyNo"), 200),
    fundCluster: str(form.get("fundCluster"), 100),
    checkDate,
    status,
    notes: str(form.get("notes"), 3000),
    updatedAt: new Date(),
  };
  const savedId = await db.transaction(async (tx) => {
    let cid = id;
    if (cid) {
      const done = await tx.update(lists).set(values).where(eq(lists.id, cid)).returning({ id: lists.id });
      if (!done.length) return null;
      await tx.delete(items).where(eq(items.checklistId, cid));
    } else {
      const [row] = await tx
        .insert(lists)
        .values({ ...values, checkedById: user.id, checkedByName: user.fullName })
        .returning({ id: lists.id });
      cid = row.id;
    }
    await tx.insert(items).values(rows.map((r) => ({ ...r, checklistId: cid! })));
    return cid;
  });
  if (!savedId) return { error: "That checklist no longer exists." };
  revalidatePath("/checklists");
  revalidatePath(`/checklists/${savedId}`);
  if (!id) redirect(`/checklists/${savedId}?saved=1`);
  return { ok: "Checklist saved." };
}

export async function deleteChecklist(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  await db.delete(lists).where(eq(lists.id, Number(form.get("id"))));
  revalidatePath("/checklists");
  redirect("/checklists");
}
