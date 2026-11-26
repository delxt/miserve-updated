// Removes the e2e test data and the made-up offices/categories before the real import.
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
const tickets = await q(`select id, code from tickets order by id`);
const faqs = await q(`select id, question from faqs where question like 'Is MIServe free?%'`);
console.log("test users:", testUsers.map((u) => u.email));
console.log("tickets (all are test tickets):", tickets.map((t) => t.code));
console.log("test FAQs:", faqs.map((f) => f.question));

if (!yes) {
  console.log("\nDry run. Re-run with --yes to delete.");
  await client.end();
  process.exit(0);
}

await client.query("begin");
await client.query(`delete from tickets`); // events + attachments cascade
await client.query(`delete from faqs where question like 'Is MIServe free?%'`);
await client.query(`delete from sessions where user_id = any($1::uuid[])`, [testUsers.map((u) => u.id)]);
await client.query(`delete from users where id = any($1::uuid[])`, [testUsers.map((u) => u.id)]);
// Made-up offices/categories are replaced by the real ones from the old system.
await client.query(`update users set department_id = null`);
await client.query(`delete from departments`);
await client.query(`delete from categories`);
await client.query("commit");

for (const t of tickets) {
  await rm(path.resolve(process.env.UPLOAD_DIR || "./storage/uploads", String(t.id)), { recursive: true, force: true });
}
console.log("\nDeleted.");
await client.end();
