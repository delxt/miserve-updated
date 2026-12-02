/**
 * How urgent a request is, worked out from the request types ticked on the form.
 *
 * Each request type (category) carries an urgency and a Citizen's Charter class. The
 * class follows RA 11032 (Ease of Doing Business): Simple = 3 working days, Complex =
 * 7 working days, Highly technical = 20 working days. Admins set both per type under
 * Admin → Categories, so they can match the office's own charter.
 */
import type { Priority } from "@/lib/workflow";

export const CHARTER_CLASSES = ["simple", "complex", "highly_technical"] as const;
export type CharterClass = (typeof CHARTER_CLASSES)[number];

export const CHARTER_LABELS: Record<CharterClass, string> = {
  simple: "Simple",
  complex: "Complex",
  highly_technical: "Highly technical",
};

export const CHARTER_DAYS: Record<CharterClass, number> = { simple: 3, complex: 7, highly_technical: 20 };

export const charterTime = (c: CharterClass) => `within ${CHARTER_DAYS[c]} working days`;

const P_RANK: Record<Priority, number> = { low: 0, normal: 1, high: 2, urgent: 3 };
const C_RANK: Record<CharterClass, number> = { simple: 0, complex: 1, highly_technical: 2 };

export type UrgencyCat = { name: string; priority: Priority; charterClass: string | null };

export const isCharterClass = (v: unknown): v is CharterClass => CHARTER_CLASSES.includes(v as CharterClass);

/**
 * The most urgent priority and the longest charter class among the ticked types.
 * "Others" or an unknown type counts as normal with no class. Nothing ticked → null.
 */
export function urgencyFor(picked: string[], cats: UrgencyCat[]): { priority: Priority; charterClass: CharterClass | null } | null {
  if (!picked.length) return null;
  const byName = new Map(cats.map((c) => [c.name, c]));
  let priority: Priority = "low";
  let charterClass: CharterClass | null = null;
  let any = false;
  for (const name of picked) {
    const c = byName.get(name);
    const p: Priority = c?.priority ?? "normal";
    if (!any || P_RANK[p] > P_RANK[priority]) priority = p;
    any = true;
    const k = c && isCharterClass(c.charterClass) ? c.charterClass : null;
    if (k && (!charterClass || C_RANK[k] > C_RANK[charterClass])) charterClass = k;
  }
  return { priority, charterClass };
}

/**
 * The Citizen's Charter class of a saved request, from its request types. New requests
 * store full names ("Data › Recovery"); ones from the old system store the short name
 * ("Recovery"), which matches any type ending in it (the longest class wins). The
 * longest class among the types applies; nothing known → Simple.
 */
export function charterClassOf(names: string[], cats: { name: string; charterClass: string | null }[]): CharterClass {
  const byName = new Map<string, CharterClass>();
  const put = (k: string, c: CharterClass) => {
    const cur = byName.get(k);
    if (!cur || C_RANK[c] > C_RANK[cur]) byName.set(k, c);
  };
  for (const c of cats) {
    if (!isCharterClass(c.charterClass)) continue;
    put(c.name, c.charterClass);
    const short = c.name.split("›").pop()!.trim();
    if (short !== c.name) put("~" + short, c.charterClass);
  }
  let out: CharterClass = "simple";
  for (const n of names) {
    const k = byName.get(n) ?? byName.get("~" + n.trim());
    if (k && C_RANK[k] > C_RANK[out]) out = k;
  }
  return out;
}
