import { describe, expect, it } from "vitest";
import { splitLinks } from "./linkify";

describe("splitLinks", () => {
  it("finds a link inside a message", () => {
    expect(splitLinks("Tan-awa https://miserve.bisucandijay.edu.ph/requests/12072026-8083 palihug")).toEqual([
      { text: "Tan-awa " },
      { text: "https://miserve.bisucandijay.edu.ph/requests/12072026-8083", href: "https://miserve.bisucandijay.edu.ph/requests/12072026-8083" },
      { text: " palihug" },
    ]);
  });
  it("leaves sentence punctuation out of the link", () => {
    expect(splitLinks("See http://a.com/x.")).toEqual([{ text: "See " }, { text: "http://a.com/x", href: "http://a.com/x" }, { text: "." }]);
    expect(splitLinks("(http://a.com/x)")[1]).toEqual({ text: "http://a.com/x", href: "http://a.com/x" });
    expect(splitLinks("http://en.wikipedia.org/wiki/A_(b)")[0].href).toBe("http://en.wikipedia.org/wiki/A_(b)");
  });
  it("plain text stays plain; javascript: is never a link", () => {
    expect(splitLinks("no links here")).toEqual([{ text: "no links here" }]);
    expect(splitLinks("javascript:alert(1)")).toEqual([{ text: "javascript:alert(1)" }]);
  });
});
