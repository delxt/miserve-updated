import { describe, expect, it } from "vitest";
import { charterTime, urgencyFor, type UrgencyCat } from "./urgency";

const cats: UrgencyCat[] = [
  { name: "Network", priority: "normal", charterClass: "simple" },
  { name: "Network › Repair", priority: "urgent", charterClass: "complex" },
  { name: "Website Content", priority: "low", charterClass: "simple" },
  { name: "Data › Recovery", priority: "high", charterClass: "highly_technical" },
];

describe("urgencyFor", () => {
  it("returns null when nothing is ticked", () => {
    expect(urgencyFor([], cats)).toBeNull();
  });
  it("takes the most urgent priority and the longest class", () => {
    expect(urgencyFor(["Network", "Network › Repair"], cats)).toEqual({ priority: "urgent", charterClass: "complex" });
    expect(urgencyFor(["Website Content", "Data › Recovery"], cats)).toEqual({ priority: "high", charterClass: "highly_technical" });
  });
  it("keeps a low type low", () => {
    expect(urgencyFor(["Website Content"], cats)).toEqual({ priority: "low", charterClass: "simple" });
  });
  it("treats Others and unknown types as normal with no class", () => {
    expect(urgencyFor(["Others"], cats)).toEqual({ priority: "normal", charterClass: null });
    expect(urgencyFor(["Website Content", "Others"], cats)).toEqual({ priority: "normal", charterClass: "simple" });
  });
  it("words the charter time", () => {
    expect(charterTime("complex")).toBe("within 7 working days");
  });
});
