/**
 * Office codes for property numbers (MIS-001, COS-012…). Pure helpers, unit tested.
 *
 * A code is made from the office name's initials: "Management Information System Office"
 * → MIS, "College of Business and Management" → CBM, "College of Fisheries and Marine
 * Sciences" → CFMS. Words already in capitals stay whole ("BSCS Comp. Lab 1" → BSCSCL1).
 * Short results get help: "College of Sciences" → COS, "Library" → LIB.
 */
const SKIP = new Set(["of", "and", "the", "&", "for", "in", "on"]);

export function deriveOfficeCode(name: string) {
  const clean = name.replace(/\(.*?\)/g, " ").replace(/[^A-Za-z0-9\s]/g, " ").trim();
  let words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1 && /^office$/i.test(words[words.length - 1])) words = words.slice(0, -1);
  const hasOf = words.some((w) => w.toLowerCase() === "of");
  const kept = words.filter((w) => !SKIP.has(w.toLowerCase()));
  let code = kept.map((w) => (/^[A-Z0-9]{2,}$/.test(w) ? w : /^\d+$/.test(w) ? w : w[0].toUpperCase())).join("");
  if (code.length === 2 && hasOf) code = code[0] + "O" + code.slice(1);
  if (code.length < 2) code = (kept[0] ?? clean).replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
  return code.slice(0, 10) || "OFC";
}

/** Next numbers in an office's series, after the highest one already used. */
export function nextNumbers(code: string, used: (string | null)[], count: number) {
  const re = new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`, "i");
  let max = 0;
  let width = 3;
  for (const u of used) {
    const m = u?.match(re);
    if (m) {
      max = Math.max(max, Number(m[1]));
      width = Math.max(width, m[1].length);
    }
  }
  return Array.from({ length: count }, (_, i) => `${code}-${String(max + i + 1).padStart(width, "0")}`);
}
