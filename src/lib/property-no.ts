import "server-only";
import { and, eq, ilike, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { deriveOfficeCode, nextNumbers } from "@/lib/office-code";

const { departments, equipment } = schema;

/** The office's code; made from its name and saved the first time it's needed. */
export async function officeCode(departmentId: number) {
  const [d] = await db.select({ name: departments.name, code: departments.code }).from(departments).where(eq(departments.id, departmentId)).limit(1);
  if (!d) return null;
  if (d.code?.trim()) return d.code.trim().toUpperCase();
  let code = deriveOfficeCode(d.name);
  // Keep codes unique across offices (COS, COS2…).
  for (let n = 2; ; n++) {
    const [clash] = await db
      .select({ id: departments.id })
      .from(departments)
      .where(and(ilike(departments.code, code), ne(departments.id, departmentId)))
      .limit(1);
    if (!clash) break;
    code = `${deriveOfficeCode(d.name)}${n}`;
  }
  await db.update(departments).set({ code }).where(eq(departments.id, departmentId));
  return code;
}

/** The next `count` property numbers for an office, e.g. MIS-004, MIS-005. */
export async function nextPropertyNumbers(departmentId: number, count = 1) {
  const code = await officeCode(departmentId);
  if (!code) return Array<string | null>(count).fill(null);
  const used = await db.select({ p: equipment.propertyNo }).from(equipment).where(ilike(equipment.propertyNo, `${code}-%`));
  return nextNumbers(
    code,
    used.map((u) => u.p),
    count,
  );
}
