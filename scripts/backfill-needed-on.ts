/**
 * One-time: reads the "needed on" date from open requests that don't have one yet.
 * Only dates from today on are saved, so no reminders go out for past events.
 *   npx tsx scripts/backfill-needed-on.ts
 */
import "dotenv/config";
import pg from "pg";
import { findNeededDate, manilaDay } from "../src/lib/needed-date";

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const today = manilaDay(new Date());
  const { rows } = await db.query(
    `select id, code, subject, description, created_at from tickets
   where needed_on is null and status in ('pending', 'assigned', 'in_progress', 'on_hold')`,
  );
  let n = 0;
  for (const r of rows) {
    const day = findNeededDate(`${r.subject}\n${r.description}`, r.created_at);
    if (!day || day < today) continue;
    await db.query(`update tickets set needed_on = $1 where id = $2`, [
      day,
      r.id,
    ]);
    console.log(`${r.code} → ${day}`);
    n++;
  }
  console.log(`${n} of ${rows.length} open request(s) got a date.`);
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
