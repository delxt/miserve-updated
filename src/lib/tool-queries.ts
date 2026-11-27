import "server-only";
import { and, asc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { EQUIPMENT_STATUS } from "@/lib/mis-tools";
import { db, schema } from "@/db";

const { users, departments } = schema;

export function officeOptions() {
  return db
    .select({ id: departments.id, name: departments.name, code: departments.code })
    .from(departments)
    .where(eq(departments.active, true))
    .orderBy(asc(departments.name));
}

/** Active MIS staff (technicians and admins). */
export function staffOptions() {
  return db
    .select({ id: users.id, name: users.fullName })
    .from(users)
    .where(and(eq(users.active, true), inArray(users.role, ["technician", "admin"])))
    .orderBy(asc(users.fullName));
}

/** Everyone with an active account (equipment holders). */
export function peopleOptions() {
  return db
    .select({ id: users.id, name: users.fullName })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.fullName));
}

/** Filters shared by the inventory page and its CSV export. */
export function equipmentFilter(f: { q?: string; type?: string; status?: string; office?: number }) {
  const { equipment } = schema;
  const conds: SQL[] = [];
  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, "\\$&")}%`;
    conds.push(
      or(
        ilike(equipment.name, like),
        ilike(equipment.serialNo, like),
        ilike(equipment.propertyNo, like),
        ilike(equipment.model, like),
        ilike(equipment.holderName, like),
      )!,
    );
  }
  if (f.type) conds.push(eq(equipment.type, f.type));
  if (f.status && (EQUIPMENT_STATUS as readonly string[]).includes(f.status))
    conds.push(eq(equipment.status, f.status as (typeof EQUIPMENT_STATUS)[number]));
  if (f.office) conds.push(eq(equipment.departmentId, f.office));
  return conds.length ? and(...conds) : undefined;
}
