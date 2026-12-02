import { charterClassOf } from "./urgency";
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

describe("charterClassOf", () => {
  const cats = [
    { name: "Data", charterClass: "simple" },
    { name: "Data › Recovery", charterClass: "complex" },
    { name: "Hardware › Maintenance", charterClass: "complex" },
    { name: "Software › Maintenance", charterClass: "highly_technical" },
    { name: "Website Content", charterClass: "simple" },
  ];
  it("uses the full type name", () => expect(charterClassOf(["Data › Recovery"], cats)).toBe("complex"));
  it("matches old short names, longest class wins", () => {
    expect(charterClassOf(["Recovery"], cats)).toBe("complex");
    expect(charterClassOf(["Maintenance"], cats)).toBe("highly_technical");
  });
  it("takes the longest class among the types; unknown is simple", () => {
    expect(charterClassOf(["Website Content", "Recovery"], cats)).toBe("complex");
    expect(charterClassOf(["Others"], cats)).toBe("simple");
    expect(charterClassOf([], cats)).toBe("simple");
  });
});
