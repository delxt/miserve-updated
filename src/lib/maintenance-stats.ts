/**
 * Maintenance schedule numbers.
 *
 * - A visit's maintained % = units maintained ÷ ICT units in the office on that visit.
 * - An office's (or the whole year's) maintained % = all units maintained ÷ all units
 *   checked, over the visits marked done that have counts. Visits without counts
 *   don't count either way.
 * - Schedule completion = done visits ÷ all scheduled visits (planned + done).
 */

export type Visit = {
  departmentId: number;
  month: number;
  status: "planned" | "done";
  totalUnits: number | null;
  maintainedUnits: number | null;
};

export type Summary = {
  scheduled: number;
  done: number;
  completion: number | null; // %
  units: number;
  maintained: number;
  percent: number | null; // %
  visitsWithCounts: number;
};

export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null);

export function visitPercent(v: Pick<Visit, "status" | "totalUnits" | "maintainedUnits">) {
  if (v.status !== "done" || v.totalUnits == null || v.maintainedUnits == null) return null;
  return pct(v.maintainedUnits, v.totalUnits);
}

export function summarize(visits: Visit[]): Summary {
  let done = 0;
  let units = 0;
  let maintained = 0;
  let visitsWithCounts = 0;
  for (const v of visits) {
    if (v.status !== "done") continue;
    done++;
    if (v.totalUnits != null && v.maintainedUnits != null && v.totalUnits > 0) {
      units += v.totalUnits;
      maintained += Math.min(v.maintainedUnits, v.totalUnits);
      visitsWithCounts++;
    }
  }
  return {
    scheduled: visits.length,
    done,
    completion: pct(done, visits.length),
    units,
    maintained,
    percent: pct(maintained, units),
    visitsWithCounts,
  };
}

/** Per-office summaries plus the overall one for the year. */
export function yearSummary(visits: Visit[], officeIds: number[]) {
  const byOffice = new Map<number, Summary>();
  for (const id of officeIds) byOffice.set(id, summarize(visits.filter((v) => v.departmentId === id)));
  const inSchedule = new Set(officeIds);
  return { byOffice, overall: summarize(visits.filter((v) => inSchedule.has(v.departmentId))) };
}

/** Green from 90%, amber from 50%, red below. */
export function percentTone(p: number | null): "good" | "fair" | "poor" | "none" {
  if (p == null) return "none";
  return p >= 90 ? "good" : p >= 50 ? "fair" : "poor";
}
