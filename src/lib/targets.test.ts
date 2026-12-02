import { describe, expect, it } from "vitest";
import { addWeekdayHours, addWorkingDays, automationTarget, networkAvailability, quarterlyMaintenance, resolutionTarget, responseTarget, type TargetRow } from "./targets";

// Manila time helper: m("2026-12-04 10:00") → that wall-clock time in Manila.
const m = (s: string) => new Date(s.replace(" ", "T") + ":00+08:00");

describe("addWorkingDays", () => {
  it("skips the weekend", () => {
    // Thursday 10:00 + 3 working days = Tuesday 10:00
    expect(addWorkingDays(m("2026-12-03 10:00"), 3)).toEqual(m("2026-12-08 10:00"));
  });
  it("counts from Monday when filed on a weekend", () => {
    // Saturday 10:00 → Mon (1), Tue (2), Wed (3)
    expect(addWorkingDays(m("2026-12-05 10:00"), 3)).toEqual(m("2026-12-09 10:00"));
  });
  it("uses Manila days, not UTC days", () => {
    // Friday 07:00 Manila is Thursday in UTC; still Fri → Wed
    expect(addWorkingDays(m("2026-12-04 07:00"), 3)).toEqual(m("2026-12-09 07:00"));
  });
});

const row = (p: Partial<TargetRow>): TargetRow => ({ createdAt: m("2026-12-01 09:00"), status: "resolved", firstResponseAt: null, completedAt: null, ...p });

describe("responseTarget", () => {
  const now = m("2026-12-10 12:00");
  it("counts met, missed and not-yet-due", () => {
    const r = responseTarget(
      [
        row({ firstResponseAt: m("2026-12-01 15:00") }), // 6 h → met
        row({ firstResponseAt: m("2026-12-03 09:00") }), // 48 h → missed
        row({ status: "pending" }), // never answered, long ago → missed
        row({ createdAt: m("2026-12-10 08:00"), status: "pending" }), // 4 h old → pending
        row({ status: "cancelled" }), // cancelled before any answer → left out
      ],
      now,
    );
    expect(r).toEqual({ met: 1, missed: 2, pending: 1, pct: 33.3 });
  });
  it("is null when nothing counts", () => {
    expect(responseTarget([], now).pct).toBeNull();
  });
});

describe("resolutionTarget", () => {
  it("uses three working days", () => {
    const now = m("2026-12-20 12:00");
    const r = resolutionTarget(
      [
        // Thu 10:00, due Tue 10:00
        row({ createdAt: m("2026-12-03 10:00"), completedAt: m("2026-12-08 09:00") }), // met
        row({ createdAt: m("2026-12-03 10:00"), completedAt: m("2026-12-08 11:00") }), // missed
        row({ createdAt: m("2026-12-03 10:00"), status: "on_hold" }), // still open, overdue → missed
        row({ createdAt: m("2026-12-18 10:00"), status: "in_progress" }), // Fri, due Wed → pending
        row({ status: "cancelled" }), // left out
      ],
      now,
    );
    expect(r).toEqual({ met: 1, missed: 2, pending: 1, pct: 33.3 });
  });
});

describe("networkAvailability", () => {
  const from = m("2026-12-01 00:00");
  const to = m("2026-12-11 00:00"); // 10 days = 14,400 min
  it("merges overlapping outages and counts only the period", () => {
    const r = networkAvailability(
      [
        { startedAt: m("2026-12-02 08:00"), endedAt: m("2026-12-02 20:00") }, // 12 h
        { startedAt: m("2026-12-02 18:00"), endedAt: m("2026-12-03 02:00") }, // overlaps, +6 h
        { startedAt: m("2026-11-30 22:00"), endedAt: m("2026-12-01 02:00") }, // 2 h inside the period
      ],
      from,
      to,
      m("2026-12-20 00:00"),
    );
    expect(r.downMinutes).toBe(20 * 60);
    expect(r.pct).toBe(91.67);
  });
  it("only counts time that has passed, and an open outage runs until now", () => {
    const r = networkAvailability([{ startedAt: m("2026-12-02 00:00"), endedAt: null }], from, to, m("2026-12-03 00:00"));
    expect(r.periodMinutes).toBe(2 * 24 * 60);
    expect(r.pct).toBe(50);
  });
  it("is 100% with no outages", () => {
    expect(networkAvailability([], from, to, m("2026-12-20 00:00")).pct).toBe(100);
  });
});

describe("quarterlyMaintenance", () => {
  const year = [m("2026-01-01 00:00"), m("2027-01-01 00:00")] as const;
  const v = (month: number, status = "done") => ({ year: 2026, month, status });
  it("a quarter is done only when all its scheduled visits are done", () => {
    const visits = [v(1), v(2), v(4), v(5, "planned"), v(7), v(9), v(10), v(11), v(12, "planned")];
    const r = quarterlyMaintenance(visits, ...year, m("2026-12-03 10:00"));
    expect(r.quarters.map((q) => q.state)).toEqual(["done", "missed", "done", "pending"]);
    expect(r.quarters[3]).toMatchObject({ done: 2, total: 3 });
    expect(r.pct).toBe(50); // 2 of 4 quarters done so far
  });
  it("is 100% when every quarter's visits are all done", () => {
    const visits = [3, 6, 9, 12].map((month) => v(month));
    expect(quarterlyMaintenance(visits, ...year, m("2027-01-05 10:00")).pct).toBe(100);
  });
  it("shows 75% while the last quarter still has visits to do", () => {
    const visits = [v(1), v(4), v(7), v(10), v(12, "planned")];
    const r = quarterlyMaintenance(visits, ...year, m("2026-12-03 10:00"));
    expect(r.pct).toBe(75);
    expect(r.quarters[3].state).toBe("pending");
  });
  it("only looks at quarters inside the period", () => {
    const r = quarterlyMaintenance([], m("2026-11-01 00:00"), m("2026-12-01 00:00"), m("2026-12-03 10:00"));
    expect(r.quarters.map((q) => q.label)).toEqual(["Q4 2026"]);
    expect(r.pct).toBeNull();
  });
});

describe("resolutionTarget with charter time", () => {
  it("gives complex requests 7 working days", () => {
    // Thu Dec 3 + 7 working days = Mon Dec 14; resolved Fri Dec 11
    const rows = [row({ createdAt: m("2026-12-03 10:00"), completedAt: m("2026-12-11 10:00"), days: 7 })];
    expect(resolutionTarget(rows, m("2026-12-20 10:00")).met).toBe(1);
    expect(resolutionTarget([{ ...rows[0], days: 3 }], m("2026-12-20 10:00")).missed).toBe(1);
  });
});

describe("addWeekdayHours", () => {
  it("adds plain hours on weekdays", () => {
    expect(addWeekdayHours(m("2026-12-01 09:00"), 24)).toEqual(m("2026-12-02 09:00"));
  });
  it("skips Saturday and Sunday", () => {
    // Friday 17:00 + 24 h → Monday 17:00
    expect(addWeekdayHours(m("2026-12-04 17:00"), 24)).toEqual(m("2026-12-07 17:00"));
  });
  it("starts the clock on Monday when filed on a weekend", () => {
    expect(addWeekdayHours(m("2026-12-05 10:00"), 24)).toEqual(m("2026-12-08 00:00"));
  });
  it("a Thursday-midnight filing runs into Monday, not Saturday", () => {
    // Thu 00:00 + 48 h = Sat 00:00 → weekend skipped → Mon 00:00
    expect(addWeekdayHours(m("2026-12-03 00:00"), 48)).toEqual(m("2026-12-07 00:00"));
  });
  it("a Friday filing answered Monday morning is on time", () => {
    const r = responseTarget([row({ createdAt: m("2026-12-04 16:00"), firstResponseAt: m("2026-12-07 09:00") })], m("2026-12-10 12:00"));
    expect(r.met).toBe(1);
  });
});

describe("automationTarget", () => {
  it("counts reports automated by the end of the period", () => {
    const reps = [{ automatedOn: "2026-03-01" }, { automatedOn: "2027-02-01" }, { automatedOn: null }];
    expect(automationTarget(reps, "2026-12-31")).toMatchObject({ met: 1, missed: 2, pct: 33.3 });
    expect(automationTarget(reps, "2027-12-31").pct).toBe(66.7);
  });
  it("is null when no reports are listed", () => expect(automationTarget([], "2026-12-31").pct).toBeNull());
});
