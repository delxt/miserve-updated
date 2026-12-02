import "server-only";
import { and, asc, count, desc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { parseRange } from "@/lib/report-range";
import { STATUSES, type Status } from "@/lib/workflow";
import { automationTarget, networkAvailability, quarterlyMaintenance, resolutionTarget, responseTarget } from "@/lib/targets";
import { CHARTER_CLASSES, CHARTER_DAYS, charterClassOf, type CharterClass } from "@/lib/urgency";

/**
 * The MIS Accomplishment Report from the original MIServe: requests filed in a period,
 * filtered by status and technician, with a printable signed version.
 */

const { tickets, users, departments, siteSettings } = schema;
const tech = alias(users, "report_tech");

/** "done" = resolved or closed (what the office accomplished). */
export const REPORT_STATUSES = ["done", "all", ...STATUSES] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_PAGE_SIZE = 25;

export type ReportFilters = {
  range: ReturnType<typeof parseRange>;
  status: ReportStatus;
  techId: string;
  page: number;
};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;
const get = (sp: Params, k: string) => {
  const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

export function parseReportFilters(sp: Params): ReportFilters {
  const statusRaw = get(sp, "status");
  const techId = get(sp, "tech");
  return {
    range: parseRange(get(sp, "from") || null, get(sp, "to") || null),
    status: (REPORT_STATUSES as readonly string[]).includes(statusRaw) ? (statusRaw as ReportStatus) : "done",
    techId: /^[0-9a-f-]{36}$/i.test(techId) ? techId : "",
    page: Math.max(1, Number(get(sp, "page")) || 1),
  };
}

/** Query string for links that keep the current filters. */
export function reportQuery(f: ReportFilters, extra: Record<string, string | number> = {}) {
  const p = new URLSearchParams({ from: f.range.fromStr, to: f.range.toStr, status: f.status });
  if (f.techId) p.set("tech", f.techId);
  for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
  return p.toString();
}

function where(f: ReportFilters, withStatus = true) {
  const conds: SQL[] = [gte(tickets.createdAt, f.range.from), lt(tickets.createdAt, f.range.to)];
  if (f.techId) conds.push(eq(tickets.assignedToId, f.techId));
  if (withStatus) {
    if (f.status === "done") conds.push(inArray(tickets.status, ["resolved", "closed"]));
    else if (f.status !== "all") conds.push(eq(tickets.status, f.status as Status));
  }
  return and(...conds);
}

const rowSelect = {
  id: tickets.id,
  code: tickets.code,
  subject: tickets.subject,
  requestTypes: tickets.requestTypes,
  requestTypeSpecify: tickets.requestTypeSpecify,
  createdAt: tickets.createdAt,
  completedAt: sql<Date | null>`coalesce(${tickets.resolvedAt}, ${tickets.closedAt})`.mapWith((v) => (v ? new Date(v) : null)),
  requester: tickets.requesterName,
  office: departments.name,
  technician: tech.fullName,
  status: tickets.status,
};

/** One page of rows (or all rows when `all` is set, for print and CSV). */
export async function reportRows(f: ReportFilters, all = false) {
  const q = db
    .select(rowSelect)
    .from(tickets)
    .leftJoin(departments, eq(tickets.departmentId, departments.id))
    .leftJoin(tech, eq(tickets.assignedToId, tech.id))
    .where(where(f))
    .orderBy(desc(tickets.createdAt), desc(tickets.id));
  return all ? q : q.limit(REPORT_PAGE_SIZE).offset((f.page - 1) * REPORT_PAGE_SIZE);
}

/** Counts for the summary boxes (ignores the status filter so every box is meaningful). */
export async function reportCounts(f: ReportFilters) {
  const [[c], [shown]] = await Promise.all([
    db
      .select({
        total: count(),
        open: sql<number>`count(*) filter (where ${tickets.status} in ('pending','assigned','in_progress'))`.mapWith(Number),
        notCompleted: sql<number>`count(*) filter (where ${tickets.status} = 'on_hold')`.mapWith(Number),
        completed: sql<number>`count(*) filter (where ${tickets.status} = 'resolved')`.mapWith(Number),
        closed: sql<number>`count(*) filter (where ${tickets.status} = 'closed')`.mapWith(Number),
        cancelled: sql<number>`count(*) filter (where ${tickets.status} = 'cancelled')`.mapWith(Number),
      })
      .from(tickets)
      .where(where(f, false)),
    db.select({ n: count() }).from(tickets).where(where(f)),
  ]);
  return { ...c, shown: shown.n, pages: Math.max(1, Math.ceil(shown.n / REPORT_PAGE_SIZE)) };
}

export function technicianOptions() {
  return db
    .select({ id: users.id, name: users.fullName, position: users.position, role: users.role })
    .from(users)
    .where(inArray(users.role, ["technician", "admin"]))
    .orderBy(asc(users.fullName));
}

// ---- Signatories (kept in site_settings so they stay the same each month) ----

export const DEFAULT_SIGNATORIES = {
  sig1Name: "RODELOU G. TUYOR, MIT",
  sig1Title: "MIS Director",
  sig2Name: "ROWENA P. MONTESCLAROS",
  sig2Title: "Immediate Head",
  sig3Name: "LUZMINDA G. MACHETE, EdD",
  sig3Title: "Campus Director",
};
export type Signatories = typeof DEFAULT_SIGNATORIES;
export const SIGNATORY_KEYS = Object.keys(DEFAULT_SIGNATORIES) as (keyof Signatories)[];

export async function getSignatories(): Promise<Signatories> {
  const rows = await db
    .select()
    .from(siteSettings)
    .where(inArray(siteSettings.key, SIGNATORY_KEYS.map((k) => `report.${k}`)));
  const out = { ...DEFAULT_SIGNATORIES };
  for (const r of rows) out[r.key.slice(7) as keyof Signatories] = r.value;
  return out;
}

// ---- Performance targets (OPCR): response in 24 h, resolved in 3 working days, network up ----

/**
 * Requests filed in the period with their first MIS staff response (taking it, a reply to
 * the requester, or a status change — internal notes don't count) and completion time,
 * plus the network outages that touch the period.
 */
export async function performanceTargets(f: ReportFilters) {
  const { networkOutages, ticketEvents, maintenanceGrid, categories, recurringReports } = schema;
  const conds: SQL[] = [gte(tickets.createdAt, f.range.from), lt(tickets.createdAt, f.range.to)];
  if (f.techId) conds.push(eq(tickets.assignedToId, f.techId));
  const toDate = (v: unknown) => (v ? new Date(v as string) : null);
  const [raw, outages, visits, cats, recurring] = await Promise.all([
    db
      .select({
        createdAt: tickets.createdAt,
        status: tickets.status,
        requestTypes: tickets.requestTypes,
        categoryId: tickets.categoryId,
        completedAt: sql<Date | null>`coalesce(${tickets.resolvedAt}, ${tickets.closedAt})`.mapWith(toDate),
        // Ticket columns are written out with the table name: drizzle drops the prefix when
        // only one table is selected, which would make them point at the events table here.
        firstResponseAt: sql<Date | null>`(
          select min(e.created_at) from ${ticketEvents} e
          join ${users} u on u.id = e.actor_id
          where e.ticket_id = "tickets"."id"
            and e.type in ('comment', 'assignment', 'action', 'status_change')
            and not (e.type = 'comment' and e.internal)
            and u.role in ('technician', 'admin')
            and e.created_at >= "tickets"."created_at"
        )`.mapWith(toDate),
      })
      .from(tickets)
      .where(and(...conds)),
    db
      .select({
        id: networkOutages.id,
        startedAt: networkOutages.startedAt,
        endedAt: networkOutages.endedAt,
        cause: networkOutages.cause,
      })
      .from(networkOutages)
      .where(
        and(
          lt(networkOutages.startedAt, f.range.to),
          sql`(${networkOutages.endedAt} is null or ${networkOutages.endedAt} > ${f.range.from})`,
        ),
      )
      .orderBy(desc(networkOutages.startedAt)),
    db
      .select({ year: maintenanceGrid.year, month: maintenanceGrid.month, status: maintenanceGrid.status })
      .from(maintenanceGrid),
    db.select({ id: categories.id, name: categories.name, charterClass: categories.charterClass }).from(categories),
    db.select().from(recurringReports).orderBy(asc(recurringReports.name)),
  ]);
  // Each request's Citizen's Charter class, from its ticked types (else its main type).
  const catName = new Map(cats.map((c) => [c.id, c.name]));
  const byClass = Object.fromEntries(CHARTER_CLASSES.map((c) => [c, 0])) as Record<CharterClass, number>;
  const rows = raw.map((r) => {
    let names: string[] = [];
    try {
      const v = JSON.parse(r.requestTypes ?? "[]");
      if (Array.isArray(v)) names = v.map(String);
    } catch {}
    if (!names.length) names = [catName.get(r.categoryId) ?? ""];
    const cls = charterClassOf(names, cats);
    if (r.status !== "cancelled") byClass[cls]++;
    return { ...r, days: CHARTER_DAYS[cls] };
  });
  const now = new Date();
  return {
    response: responseTarget(rows, now),
    resolution: { ...resolutionTarget(rows, now), byClass },
    network: networkAvailability(outages, f.range.from, f.range.to, now),
    maintenance: quarterlyMaintenance(visits, f.range.from, f.range.to, now),
    // Period end as a Manila date ("2026-12-31").
    automation: automationTarget(recurring, new Date(f.range.to.getTime() - 1 + 8 * 3_600_000).toISOString().slice(0, 10)),
    recurring,
    outages,
  };
}
