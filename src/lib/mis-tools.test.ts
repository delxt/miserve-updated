import { describe, expect, it } from "vitest";
import { CHECKLIST_SECTIONS, fromManilaInput, manilaToday, moneyOrNull, toManilaInput } from "./mis-tools";

describe("Manila date inputs", () => {
  it("reads datetime-local values as Manila time and writes them back", () => {
    const d = fromManilaInput("2026-02-25T10:10")!;
    expect(d.toISOString()).toBe("2026-02-25T02:10:00.000Z");
    expect(toManilaInput(d)).toBe("2026-02-25T10:10");
    expect(fromManilaInput("")).toBeNull();
    expect(fromManilaInput("not a date")).toBeNull();
  });
  it("gives today's Manila date even late in the UTC day", () => {
    expect(manilaToday(new Date("2026-11-26T17:30:00Z"))).toBe("2026-11-27");
  });
});

describe("moneyOrNull", () => {
  it("accepts commas and the peso sign", () => {
    expect(moneyOrNull("₱68,900")).toBe("68900.00");
    expect(moneyOrNull("450.5")).toBe("450.50");
    expect(moneyOrNull("")).toBeNull();
    expect(moneyOrNull("-5")).toBe("invalid");
    expect(moneyOrNull("abc")).toBe("invalid");
  });
});

describe("ICT checklist template", () => {
  it("has the 18 items of form F-ADF-MIS-004", () => {
    expect(CHECKLIST_SECTIONS.flatMap((s) => s.items)).toHaveLength(18);
  });
});
