import { describe, expect, it } from "vitest";
import { autoAction, describeTypes, isTicked, othersTicked, parseAction, parseTypes, typeColumns, unmatchedTypes } from "./request-types";

const cats = [
  { id: 19, name: "Data", parentId: null, sortOrder: 1 },
  { id: 25, name: "Data › Backup", parentId: 19, sortOrder: 1 },
  { id: 26, name: "Data › Recovery", parentId: 19, sortOrder: 2 },
  { id: 20, name: "Website Content", parentId: null, sortOrder: 2 },
  { id: 21, name: "Hardware", parentId: null, sortOrder: 3 },
  { id: 27, name: "Hardware › Set up", parentId: 21, sortOrder: 1 },
  { id: 28, name: "Hardware › Maintenance", parentId: 21, sortOrder: 2 },
  { id: 23, name: "Network", parentId: null, sortOrder: 5 },
  { id: 34, name: "Network › Maintenance", parentId: 23, sortOrder: 4 },
  { id: 24, name: "Others", parentId: null, sortOrder: 6 },
];

describe("typeColumns", () => {
  it("follows the paper form: Website Content under Data, Others left out", () => {
    const cols = typeColumns(cats);
    expect(cols.map((c) => c.map((i) => i.label))).toEqual([
      ["Data", "Backup", "Recovery", "Website Content"],
      ["Hardware", "Set up", "Maintenance"],
      ["Network", "Maintenance"],
    ]);
  });
});

describe("isTicked", () => {
  const hwMaint = { name: "Hardware › Maintenance", label: "Maintenance" };
  const netMaint = { name: "Network › Maintenance", label: "Maintenance" };
  it("ticks only the exact box for new tickets", () => {
    expect(isTicked(["Hardware › Maintenance"], hwMaint)).toBe(true);
    expect(isTicked(["Hardware › Maintenance"], netMaint)).toBe(false);
  });
  it("ticks boxes by label for old tickets", () => {
    expect(isTicked(["Maintenance"], netMaint)).toBe(true);
    expect(isTicked(["network"], { name: "Network", label: "Network" })).toBe(true);
  });
});

describe("Others", () => {
  it("is ticked by the Others box, the specify text, or an unknown old type", () => {
    expect(othersTicked(["Network", "Others"], null, cats)).toBe(true);
    expect(othersTicked(["Network"], "printer", cats)).toBe(true);
    expect(othersTicked(["Hardware Issue"], null, cats)).toBe(true);
    expect(othersTicked(["Network"], null, cats)).toBe(false);
    expect(unmatchedTypes(["Hardware Issue", "Network", "Others"], cats)).toEqual(["Hardware Issue"]);
  });
});

describe("parsing", () => {
  it("reads JSON arrays and plain text", () => {
    expect(parseTypes('["Network","Others"]')).toEqual(["Network", "Others"]);
    expect(parseTypes("Network, Data")).toEqual(["Network", "Data"]);
    expect(parseTypes(null)).toEqual([]);
    expect(parseAction('["Approved"]')).toBe("Approved");
    expect(parseAction("Approved")).toBe("Approved");
  });
  it("describes types with the Others text", () => {
    expect(describeTypes('["Network","Others"]', "printer jam")).toEqual(["Network", "Others: printer jam"]);
    expect(describeTypes('["Network"]', "x")).toEqual(["Network", "Others: x"]);
  });
});

describe("autoAction", () => {
  it("follows the work", () => {
    expect(autoAction(null, "pending", "assigned", true)).toBe("For Evaluation / Review / Diagnosis");
    expect(autoAction(null, "assigned", "in_progress", true)).toBe("For Evaluation / Review / Diagnosis");
    expect(autoAction("For Evaluation / Review / Diagnosis", "in_progress", "resolved", true)).toBe("Approved");
    expect(autoAction("Approved", "resolved", "closed", false)).toBeNull();
    expect(autoAction(null, "assigned", "cancelled", true)).toBe("Rejected");
  });
  it("keeps a staff choice while working; resets on reopen", () => {
    expect(autoAction("Approved", "assigned", "in_progress", true)).toBeNull();
    expect(autoAction("Rejected", "in_progress", "resolved", true)).toBeNull();
    expect(autoAction("Approved", "resolved", "in_progress", true)).toBe("For Evaluation / Review / Diagnosis");
  });
  it("a requester cancelling doesn't mark it rejected", () => {
    expect(autoAction(null, "pending", "cancelled", false)).toBeNull();
  });
});
