/**
 * Office performance targets (OPCR, Output 1: ICT Technical Support and Infrastructure):
 *   1. Respond to ≥80% of tickets within 24 hours from receipt.
 *   2. Resolve ≥85% of reported issues within their Citizen's Charter time (Simple 3,
 *      Complex 7, Highly technical 20 working days, from the request types).
 *   3. Keep ≥98% campus network availability.
 *   4. Conduct preventive maintenance every quarter (4 activities a year, 100%).
 * Pure helpers (no database), unit tested in targets.test.ts.
 *
 * Working days are Monday–Friday in Manila time. Holidays are not known to the system,
 * so a request filed before a holiday may count one day short.
 */

export const TARGETS = {
  response: { goal: 80, text: "Respond to at least 80% of ICT service tickets within 24 hours (Saturdays and Sundays not counted)." },
  resolution: { goal: 85, text: "Resolve at least 85% of reported ICT issues within three working days (or the Citizen's Charter time of the request type)." },
  network: { goal: 98, text: "Maintain at least 98% campus network availability." },
  maintenance: { goal: 100, text: "Conduct quarterly preventive maintenance.", goalLabel: "4 activities (100%)" },
  automation: { goal: 60, text: "Automate at least 60% of identified recurring MIS-generated institutional reports." },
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

const isWeekend = (manilaMs: number) => {
  const wd = new Date(manilaMs).getUTCDay();
  return wd === 0 || wd === 6;
};

/**
 * The moment `hours` of weekday time (Mon–Fri, Manila) after `from`: Saturday and Sunday
 * don't count, so a request filed Friday 5 PM has until Monday 5 PM for 24 hours.
 */
export function addWeekdayHours(from: Date, hours: number) {
  let t = from.getTime() + MANILA;
  let left = hours * HOUR;
  while (true) {
    const dayEnd = (Math.floor(t / DAY) + 1) * DAY;
    if (isWeekend(t)) {
      t = dayEnd;
      continue;
    }
    if (left <= 0) break;
    const step = Math.min(left, dayEnd - t);
    t += step;
    left -= step;
    if (left <= 0 && t < dayEnd) break;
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
  /** Working days allowed to resolve it (Citizen's Charter class); 3 when not given. */
  days?: number;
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

/**
 * Target 1: first response within 24 hours, not counting Saturday and Sunday.
 * Requests cancelled before anyone responded are left out.
 */
export function responseTarget(rows: TargetRow[], now: Date): TargetResult {
  let met = 0;
  let missed = 0;
  let pending = 0;
  for (const r of rows) {
    const due = addWeekdayHours(r.createdAt, 24).getTime();
    if (r.firstResponseAt) {
      if (r.firstResponseAt.getTime() <= due) met++;
      else missed++;
    } else if (r.status === "cancelled") continue;
    else if (now.getTime() <= due) pending++;
    else missed++;
  }
  return result(met, missed, pending);
}

/** Target 2: resolved within its charter time (default 3 working days). Cancelled requests are left out. */
export function resolutionTarget(rows: TargetRow[], now: Date): TargetResult {
  let met = 0;
  let missed = 0;
  let pending = 0;
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    const due = addWorkingDays(r.createdAt, r.days ?? 3).getTime();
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

/**
 * Target 4: preventive maintenance every quarter (4 activities a year). A quarter counts as
 * done only when every visit scheduled in it is marked done on the maintenance schedule.
 * A quarter that isn't over yet with visits still to do is "in progress"; one that ended
 * with visits left (or none scheduled) is missed. The % is quarters done out of all the
 * quarters in the period, so a year in progress shows how far along it is (3 of 4 = 75%).
 */
export type QuarterState = { label: string; state: "done" | "missed" | "pending"; done: number; total: number };

export function quarterlyMaintenance(
  visits: { year: number; month: number; status: string }[],
  from: Date,
  to: Date,
  now: Date,
): TargetResult & { quarters: QuarterState[] } {
  const tally = new Map<string, { done: number; total: number }>();
  for (const v of visits) {
    const k = `${v.year}-${Math.ceil(v.month / 3)}`;
    const t = tally.get(k) ?? { done: 0, total: 0 };
    t.total++;
    if (v.status === "done") t.done++;
    tally.set(k, t);
  }
  // Quarters in Manila time, from the one holding `from` to the one holding the period's last moment.
  const ym = (d: Date) => {
    const x = new Date(d.getTime() + MANILA);
    return [x.getUTCFullYear(), Math.floor(x.getUTCMonth() / 3) + 1] as const;
  };
  let [y, q] = ym(from);
  const [y2, q2] = ym(new Date(to.getTime() - 1));
  const quarters: QuarterState[] = [];
  let met = 0;
  let missed = 0;
  let pending = 0;
  while (y < y2 || (y === y2 && q <= q2)) {
    const ends = Date.UTC(q === 4 ? y + 1 : y, q === 4 ? 0 : q * 3, 1) - MANILA;
    const { done, total } = tally.get(`${y}-${q}`) ?? { done: 0, total: 0 };
    const state = total > 0 && done === total ? "done" : now.getTime() >= ends ? "missed" : "pending";
    if (state === "done") met++;
    else if (state === "missed") missed++;
    else pending++;
    quarters.push({ label: `Q${q} ${y}`, state, done, total });
    if (++q > 4) {
      q = 1;
      y++;
    }
  }
  const all = met + missed + pending;
  return { met, missed, pending, pct: met + missed ? Math.round((met / all) * 1000) / 10 : null, quarters };
}

/**
 * Target 5: share of the identified recurring reports that are automated by the end of
 * the period ("2026-12-31" style dates). Nothing identified yet → null.
 */
export function automationTarget(reports: { automatedOn: string | null }[], periodEnd: string): TargetResult {
  const met = reports.filter((r) => r.automatedOn && r.automatedOn <= periodEnd).length;
  return result(met, reports.length - met, 0);
}
