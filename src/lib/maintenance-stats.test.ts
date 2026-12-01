import { describe, expect, it } from "vitest";
import { percentTone, summarize, visitPercent, yearSummary, type Visit } from "./maintenance-stats";

const v = (departmentId: number, month: number, status: Visit["status"], totalUnits: number | null, maintainedUnits: number | null): Visit => ({
  departmentId,
  month,
  status,
  totalUnits,
  maintainedUnits,
});

describe("maintenance stats", () => {
  it("visit percent needs a done visit with counts", () => {
    expect(visitPercent(v(1, 1, "done", 10, 8))).toBe(80);
    expect(visitPercent(v(1, 1, "planned", 10, 8))).toBeNull();
    expect(visitPercent(v(1, 1, "done", null, null))).toBeNull();
  });

  it("office percent pools units across its done visits", () => {
    const s = summarize([v(1, 1, "done", 10, 10), v(1, 4, "done", 10, 5), v(1, 7, "planned", null, null)]);
    expect(s).toMatchObject({ scheduled: 3, done: 2, units: 20, maintained: 15, percent: 75 });
    expect(s.completion).toBe(66.7);
  });

  it("overall uses every office in the schedule and ignores others", () => {
    const { byOffice, overall } = yearSummary(
      [v(1, 1, "done", 10, 9), v(2, 1, "done", 30, 15), v(2, 6, "planned", null, null), v(9, 1, "done", 100, 0)],
      [1, 2],
    );
    expect(byOffice.get(1)?.percent).toBe(90);
    expect(byOffice.get(2)?.percent).toBe(50);
    expect(overall).toMatchObject({ scheduled: 3, done: 2, units: 40, maintained: 24, percent: 60 });
  });

  it("caps maintained at the units in the office and handles empty years", () => {
    expect(summarize([v(1, 1, "done", 5, 9)]).percent).toBe(100);
    expect(summarize([]).percent).toBeNull();
    expect(percentTone(95)).toBe("good");
    expect(percentTone(60)).toBe("fair");
    expect(percentTone(10)).toBe("poor");
  });
});
