import { describe, expect, it } from "vitest";
import { findNeededDate } from "./needed-date";

const at = (s: string) => new Date(`${s}T10:00:00+08:00`);

describe("findNeededDate", () => {
  it("reads 'Month day, year'", () => {
    expect(findNeededDate("Sound System for Graduation Practice in Cogtong Gym, June 15, 2026 at 8am-5pm", at("2026-06-09"))).toBe("2026-06-15");
    expect(findNeededDate("Internal Quality Audit on November 24, 2026, at 8:30 AM.", at("2026-11-19"))).toBe("2026-11-24");
  });
  it("takes the first day of a list or range", () => {
    expect(findNeededDate("Capability Building Activity on May 22, 23, and 25, 2026.", at("2026-05-11"))).toBe("2026-05-22");
    expect(findNeededDate("Capability Building Activity on April 27-29, 2026", at("2026-04-16"))).toBe("2026-04-27");
  });
  it("understands ugma / tomorrow", () => {
    expect(findNeededDate("palihug zoom link pra ugma phon meeting nila @ 9AM", at("2026-05-20"))).toBe("2026-05-21");
    expect(findNeededDate("Either tomorrow or sa Thursday ang orientation", at("2026-04-20"))).toBe("2026-04-21");
  });
  it("leaves out past dates", () => {
    expect(findNeededDate("My account was disabled since March 5, 2026", at("2026-03-26"))).toBeNull();
    expect(findNeededDate("disabled since march 5", at("2026-03-23"))).toBeNull();
  });
  it("rolls a yearless date into next year when filed late in the year", () => {
    expect(findNeededDate("Setup for the January 10 seminar", at("2026-12-03"))).toBe("2027-01-10");
  });
  it("reads Cebuano months, day-first and numeric dates", () => {
    expect(findNeededDate("Audio visual setup sa Disyembre 10", at("2026-12-03"))).toBe("2026-12-10");
    expect(findNeededDate("on the 12th of December", at("2026-12-03"))).toBe("2026-12-12");
    expect(findNeededDate("Program on 12/15/2026", at("2026-12-03"))).toBe("2026-12-15");
    expect(findNeededDate("event 2026-12-18", at("2026-12-03"))).toBe("2026-12-18");
  });
  it("ignores ticket numbers and text without dates", () => {
    expect(findNeededDate("See ticket 11252026-0274, printer jammed", at("2026-12-03"))).toBeNull();
    expect(findNeededDate("May I ask for help with my email?", at("2026-12-03"))).toBeNull();
  });
});
