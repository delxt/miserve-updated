/**
 * Office performance targets (OPCR, Output 1: ICT Technical Support and Infrastructure):
 *   1. Respond to ≥95% of tickets within 24 hours from receipt.
 *   2. Resolve ≥90% of reported issues within 3 working days from receipt.
 *   3. Keep ≥95% campus network availability.
 * Pure helpers (no database), unit tested in targets.test.ts.
 *
 * Working days are Monday–Friday in Manila time. Holidays are not known to the system,
 * so a request filed before a holiday may count one day short.
 */

export const TARGETS = {
  response: { goal: 95, text: "Respond to at least 95% of ICT service tickets recorded in MIServe within 24 hours from receipt." },
  resolution: { goal: 90, text: "Resolve at least 90% of reported ICT issues within three working days from receipt of the service request." },
  network: { goal: 95, text: "Maintain at least 95% campus network availability." },
} as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MANILA = 8 * HOUR;

/** The moment `n` working days (Mon–Fri, Manila) after `from`, at the same time of day. */
export function addWorkingDays(from: Date, n: number) {
  let t = from.getTime() + MANILA; // Manila wall clock, as if UTC
  let added = 0;
  while (added < n) {
    t += DAY;
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) added++;
  }
  return new Date(t - MANILA);
}

export type TargetRow = {
  createdAt: Date;
  status: string;
  /** First thing MIS staff did on it (took it, replied, changed its status). */
  firstResponseAt: Date | null;
  /** When it was resolved (or closed). */
  completedAt: Date | null;
};

export type TargetResult = {
  met: number;
  missed: number;
  /** Not yet due (still inside the time limit and not done) — left out of the %. */
  pending: number;
  /** % met of those counted, or null when nothing counted yet. */
  pct: number | null;
};

const result = (met: number, missed: number, pending: number): TargetResult => ({
  met,
  missed,
  pending,
  pct: met + missed ? Math.round((met / (met + missed)) * 1000) / 10 : null,
});

/** Target 1: first response within 24 hours. Requests cancelled before anyone responded are left out. */
export function responseTarget(rows: TargetRow[], now: Date): TargetResult {
  let met = 0;
  let missed = 0;
  let pending = 0;
  for (const r of rows) {
    const due = r.createdAt.getTime() + 24 * HOUR;
    if (r.firstResponseAt) {
      if (r.firstResponseAt.getTime() <= due) met++;
      else missed++;
    } else if (r.status === "cancelled") continue;
    else if (now.getTime() <= due) pending++;
    else missed++;
  }
  return result(met, missed, pending);
}

/** Target 2: resolved within 3 working days. Cancelled requests are left out. */
export function resolutionTarget(rows: TargetRow[], now: Date): TargetResult {
  let met = 0;
  let missed = 0;
  let pending = 0;
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    const due = addWorkingDays(r.createdAt, 3).getTime();
    if (r.completedAt) {
      if (r.completedAt.getTime() <= due) met++;
      else missed++;
    } else if (now.getTime() <= due) pending++;
    else missed++;
  }
  return result(met, missed, pending);
}

/**
 * Target 3: % of the period the network was up, from logged outages. Only the part of
 * the period that has already happened counts; an outage still going on runs until now.
 */
export function networkAvailability(
  outages: { startedAt: Date; endedAt: Date | null }[],
  from: Date,
  to: Date,
  now: Date,
): { pct: number | null; downMinutes: number; periodMinutes: number } {
  const end = Math.min(to.getTime(), now.getTime());
  const start = from.getTime();
  if (end <= start) return { pct: null, downMinutes: 0, periodMinutes: 0 };
  // Merge overlapping outages so the same minutes aren't counted twice.
  const spans = outages
    .map((o) => [Math.max(o.startedAt.getTime(), start), Math.min((o.endedAt ?? now).getTime(), end)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let down = 0;
  let curA = -1;
  let curB = -1;
  for (const [a, b] of spans) {
    if (a > curB) {
      if (curB > curA) down += curB - curA;
      curA = a;
      curB = b;
    } else curB = Math.max(curB, b);
  }
  if (curB > curA) down += curB - curA;
  const period = end - start;
  return {
    pct: Math.round((1 - down / period) * 10000) / 100,
    downMinutes: Math.round(down / 60_000),
    periodMinutes: Math.round(period / 60_000),
  };
}
