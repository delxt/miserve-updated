// Summary of the old MIServe dump: row counts and value spreads (no personal data printed).
// Usage: node scripts/old-dump/inspect.mjs <dump.sql>
import { parseDump } from "./parse-dump.mjs";

const data = parseDump(process.argv[2]);
const count = (rows, key) => {
  const m = {};
  for (const r of rows) m[r[key] ?? "NULL"] = (m[r[key] ?? "NULL"] ?? 0) + 1;
  return m;
};
for (const [t, rows] of Object.entries(data)) {
  const blobs = Object.keys(rows[0] ?? {}).filter((k) => rows.some((r) => Buffer.isBuffer(r[k])));
  console.log(`${t}: ${rows.length} rows${blobs.length ? `  (blob cols: ${blobs.join(", ")})` : ""}`);
}
const d = data;
console.log("\nuser_roles:", d.user_roles?.map((r) => `${r.role_id}=${r.role_name}${r.is_admin ? "(admin)" : ""}`).join(", "));
console.log("users by role_id:", count(d.users ?? [], "role_id"));
console.log("users with password:", (d.users ?? []).filter((u) => u.password).length, " google_id:", (d.users ?? []).filter((u) => u.google_id).length);
console.log("password hash prefixes:", count((d.users ?? []).filter((u) => u.password).map((u) => ({ p: String(u.password).slice(0, 4) })), "p"));
console.log("users designation sample:", [...new Set((d.users ?? []).map((u) => u.designation))].slice(0, 15));
console.log("tickets status:", count(d.tickets ?? [], "status"));
console.log("ticket_number samples:", (d.tickets ?? []).slice(0, 5).map((t) => t.ticket_number), "...", (d.tickets ?? []).slice(-3).map((t) => t.ticket_number));
console.log("tickets request_types samples:", (d.tickets ?? []).slice(0, 8).map((t) => t.request_types));
console.log("tickets with image:", (d.tickets ?? []).filter((t) => Buffer.isBuffer(t.image_blob) && t.image_blob.length).length);
console.log("tickets assigned:", (d.tickets ?? []).filter((t) => t.assigned_to).length);
console.log("tickets date range:", d.tickets?.[0]?.created_at, "→", d.tickets?.at(-1)?.created_at);
console.log("history status:", count(d.ticket_action_history ?? [], "status"));
console.log("history action_taken sample:", [...new Set((d.ticket_action_history ?? []).map((h) => h.action_taken))].slice(0, 10));
console.log("messages with file:", (d.ticket_messages ?? []).filter((m) => Buffer.isBuffer(m.image_blob) && m.image_blob.length).length, " file types:", count(d.ticket_messages ?? [], "file_type"));
console.log("request_types:", (d.request_types ?? []).map((r) => `${r.id}${r.parent_id ? "<" + r.parent_id : ""}:${r.name}`).join(" | "));
console.log("offices:", (d.office ?? []).length, (d.office ?? []).slice(0, 40).map((o) => o.office_name).join(" | "));
console.log("site_settings cols set:", Object.entries(d.site_settings?.[0] ?? {}).filter(([, v]) => v !== null).map(([k, v]) => `${k}${Buffer.isBuffer(v) ? `[blob ${v.length}]` : ""}`));
console.log("team:", (d.team_members ?? []).map((t) => `${t.name} / ${t.position} / avatar ${Buffer.isBuffer(t.avatar) ? t.avatar.length : 0} / deleted ${t.deleted_at ? "y" : "n"}`));
console.log("training_gallery:", (d.training_gallery ?? []).map((g) => `${g.id}:${g.title} (${g.date_conducted})`));
console.log("training images:", (d.training_gallery_images ?? []).map((i) => i.image_path).slice(0, 10));
console.log("equipment_inventory:", (d.equipment_inventory ?? []).length, " audit:", (d.equipment_audit_trail ?? []).length, " plans:", (d.maintenance_plans ?? []).length, " checklists:", (d.ict_maintenance_checklists ?? []).length, " checklist items:", (d.ict_checklist_items ?? []).length);
