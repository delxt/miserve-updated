import { describe, expect, it } from "vitest";
import { deriveOfficeCode, nextNumbers } from "./office-code";

describe("deriveOfficeCode", () => {
  it.each([
    ["Management Information System Office", "MIS"],
    ["College of Sciences", "COS"],
    ["College of Business and Management", "CBM"],
    ["College of Teacher Education", "CTE"],
    ["College of Fisheries and Marine Sciences", "CFMS"],
    ["Research, Innovation, and Extension Office", "RIE"],
    ["Health Services Office (Clinic)", "HS"],
    ["Library", "LIB"],
    ["Alumni Office", "ALU"],
    ["The Harpooner", "HAR"],
    ["BSCS Comp. Lab 1", "BSCSCL1"],
    ["University Registrar", "UR"],
  ])("%s → %s", (name, code) => {
    expect(deriveOfficeCode(name)).toBe(code);
  });
});

describe("nextNumbers", () => {
  it("continues after the highest number used", () => {
    expect(nextNumbers("MIS", ["MIS-001", "MIS-007", "COS-020", null, "mis-003"], 2)).toEqual(["MIS-008", "MIS-009"]);
  });
  it("starts at 001 and keeps wider numbers", () => {
    expect(nextNumbers("COS", [], 1)).toEqual(["COS-001"]);
    expect(nextNumbers("LIB", ["LIB-0042"], 1)).toEqual(["LIB-0043"]);
  });
});
