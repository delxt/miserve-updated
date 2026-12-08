/**
 * Request types follow the paper form F-ADF-MIS-001 ("Type of Request"): five columns
 * — Data, Hardware, Software, Network, Others. Categories are two levels deep and the
 * child names carry their parent ("Network › Setup"), so "Maintenance" under Hardware
 * and under Network are different boxes.
 */

export const OTHERS = "Others";
export const SEP = " › ";

export type TypeCategory = {
  id: number;
  name: string;
  parentId: number | null;
  sortOrder: number;
  priority?: "low" | "normal" | "high" | "urgent";
  charterClass?: string | null;
};
export type TypeItem = { id: number; name: string; label: string; child: boolean };

export const leaf = (name: string) => name.split(SEP).pop()!.trim();

/**
 * Lays the categories out like the paper: one column per top-level type with its
 * sub-types under it. A top-level type with no sub-types joins the column before it
 * (that's how "Website Content" sits under Data). "Others" is left out — it is its own
 * column with a "Pls. specify" box.
 */
export function typeColumns(cats: TypeCategory[]): TypeItem[][] {
  const byOrder = (a: TypeCategory, b: TypeCategory) => a.sortOrder - b.sortOrder || a.id - b.id;
  const tops = cats.filter((c) => c.parentId == null && c.name !== OTHERS).sort(byOrder);
  const cols: TypeItem[][] = [];
  for (const top of tops) {
    const kids = cats.filter((c) => c.parentId === top.id).sort(byOrder);
    const items: TypeItem[] = [
      { id: top.id, name: top.name, label: top.name, child: false },
      ...kids.map((k) => ({ id: k.id, name: k.name, label: leaf(k.name), child: true })),
    ];
    if (!kids.length && cols.length) cols[cols.length - 1].push(...items);
    else cols.push(items);
  }
  return cols;
}

export function parseTypes(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return (Array.isArray(v) ? v : [v]).map((x) => String(x).trim()).filter(Boolean);
  } catch {
    return json.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Whether a box is ticked. New tickets store full names; tickets from the old system
 * stored bare names ("Setup", "Maintenance"), which tick every box with that label.
 */
export function isTicked(selected: string[], item: { name: string; label: string }) {
  const sel = selected.map(norm);
  return sel.includes(norm(item.name)) || sel.includes(norm(item.label));
}

/** Selected values that match no box (old free-text types such as "Hardware Issue"). */
export function unmatchedTypes(selected: string[], cats: { name: string }[]) {
  const known = new Set(cats.flatMap((c) => [norm(c.name), norm(leaf(c.name))]));
  return selected.filter((s) => norm(s) !== norm(OTHERS) && !known.has(norm(s)));
}

export function othersTicked(selected: string[], specify: string | null | undefined, cats: { name: string }[]) {
  return (
    selected.some((s) => norm(s) === norm(OTHERS)) || !!specify?.trim() || unmatchedTypes(selected, cats).length > 0
  );
}

/** Readable list for tables and the tracking page. */
export function describeTypes(json: string | null | undefined, specify?: string | null) {
  const list = parseTypes(json).map((s) => (norm(s) === norm(OTHERS) && specify ? `Others: ${specify}` : s));
  if (specify && !parseTypes(json).some((s) => norm(s) === norm(OTHERS))) list.push(`Others: ${specify}`);
  return list;
}

/** "Action taken" choices on the paper form. */
export const ACTIONS = ["For Evaluation / Review / Diagnosis", "Approved", "Rejected"] as const;
export type ActionTaken = (typeof ACTIONS)[number];

/** Old rows stored a JSON array; new rows store the single choice. */
export function parseAction(v: string | null | undefined): string | null {
  const list = parseTypes(v);
  return list[0] ?? null;
}

const EVALUATION: ActionTaken = "For Evaluation / Review / Diagnosis";
const WORKING = ["assigned", "in_progress", "on_hold"];
const FINISHED = ["resolved", "closed", "cancelled"];

/**
 * "Action taken" follows the request's progress, so staff don't have to set it by hand:
 * taken or being worked on → For Evaluation; resolved/closed → Approved; cancelled by
 * MIS → Rejected. A choice staff made themselves is kept unless the request is reopened.
 * Returns the new value, or null when nothing should change.
 */
export function autoAction(current: string | null | undefined, from: string, to: string, byStaff: boolean): ActionTaken | null {
  const cur = parseAction(current);
  if (to === "resolved" || to === "closed") return cur === "Approved" || cur === "Rejected" ? null : "Approved";
  if (to === "cancelled") return byStaff && cur !== "Rejected" ? "Rejected" : null;
  if (WORKING.includes(to)) {
    if (!cur) return EVALUATION;
    if (FINISHED.includes(from) && cur !== EVALUATION) return EVALUATION;
  }
  return null;
}
