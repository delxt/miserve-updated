// Removes data made by local tests, keeping everything imported from the old system.
// Test data = tickets filed with an @example.com email, e2e/guest test accounts,
// and equipment / checklists whose names start with "E2E".
// Usage: node scripts/old-dump/clear-test-data.mjs [--yes]   (without --yes it only shows what it would delete)
import "dotenv/config";
import pg from "pg";
import { rm } from "node:fs/promises";
import path from "node:path";

const yes = process.argv.includes("--yes");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const q = async (sql, params = []) => (await client.query(sql, params)).rows;
const testUsers = await q(
  `select id, email from users where email like 'e2e.%@example.com' or email like 'guest%@example.com'`,
);
const tickets = await q(`select id, code from tickets where requester_email like '%@example.com' order by id`);
const equipment = await q(`select id, name from equipment where name like 'E2E %'`);
const checklists = await q(`select id, department from ict_checklists where department like 'E2E%'`);
console.log("test users:", testUsers.map((u) => u.email));
console.log("test tickets:", tickets.map((t) => t.code));
console.log("test equipment:", equipment.map((e) => e.name));
console.log("test checklists:", checklists.map((c) => c.department));

if (!yes) {
  console.log("\nDry run. Re-run with --yes to delete.");
  await client.end();
  process.exit(0);
}

await client.query("begin");
await client.query(`delete from tickets where id = any($1::int[])`, [tickets.map((t) => t.id)]); // events + attachments cascade
await client.query(`delete from equipment_repairs where equipment_id = any($1::int[]) or issue = 'Paper jam, roller worn'`, [
  equipment.map((e) => e.id),
]);
await client.query(`delete from equipment where id = any($1::int[])`, [equipment.map((e) => e.id)]);
await client.query(`delete from ict_checklists where id = any($1::int[])`, [checklists.map((c) => c.id)]);
await client.query(`delete from inventory_forms where title like 'E2E%'`);
await client.query(`delete from sessions where user_id = any($1::uuid[])`, [testUsers.map((u) => u.id)]);
await client.query(`delete from users where id = any($1::uuid[])`, [testUsers.map((u) => u.id)]);
await client.query("commit");

for (const t of tickets) {
  await rm(path.resolve(process.env.UPLOAD_DIR || "./storage/uploads", String(t.id)), { recursive: true, force: true });
}
console.log("\nDeleted.");
await client.end();
