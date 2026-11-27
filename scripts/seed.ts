// Seeds offices, categories and the first admin account.
// Usage: npm run db:seed            (random admin password, printed once)
//        SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... npm run db:seed
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../src/db/schema";

const DEPARTMENTS = [
  ["Office of the Campus Director", "OCD"],
  ["Administrative Office", "ADMIN"],
  ["Registrar's Office", "REG"],
  ["Accounting Office", "ACCT"],
  ["Cashier's Office", "CASH"],
  ["Library", "LIB"],
  ["Guidance Office", "GUID"],
  ["Student Affairs", "OSA"],
  ["Research and Extension", "RDE"],
  ["MIS Office", "MIS"],
  ["College of Teacher Education", "CTE"],
  ["College of Business and Management", "CBM"],
  ["College of Fisheries and Marine Sciences", "CFMS"],
  ["College of Sciences", "COS"],
  ["College of Technology and Allied Sciences", "CTAS"],
] as const;

// "Type of Request" from the paper form F-ADF-MIS-001: main types and their sub-types.
const CATEGORIES: [string, string[]][] = [
  ["Data", ["Backup", "Recovery"]],
  ["Website Content", []],
  ["Hardware", ["Set up", "Maintenance"]],
  ["Software", ["Installation", "Maintenance"]],
  ["Network", ["Setup", "Configure", "Repair", "Maintenance"]],
  ["Others", []],
];

const FAQS = [
  [
    "What is MIServe?",
    "MIServe is the online help desk of the MIS office of BISU Candijay. Students, faculty and staff use it to ask for IT help (computers, internet, accounts, systems) and to follow the request until it is fixed.",
  ],
  [
    "Do I need to create an account to submit a request?",
    "No. Fill in the request form on this page. You will get a ticket number and a private tracking link right away.",
  ],
  [
    "How can I track the status of my request?",
    "Type your ticket number in \"Search Your Ticket\" at the top of the page to see its status. To see the full details and reply to the MIS staff, enter the email you used on the request, or open your private tracking link.",
  ],
  [
    "Can I attach images to my support request?",
    "Yes. You can attach up to 3 screenshots, photos or documents (5 MB each) when you submit the form, and more later when you reply.",
  ],
  [
    "I lost my ticket number. What should I do?",
    "Email the MIS office at the address below with your name and the date you filed the request, and we will look it up for you.",
  ],
] as const;

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  for (const [name, code] of DEPARTMENTS) {
    await db.insert(schema.departments).values({ name, code }).onConflictDoNothing();
  }
  // Only when there are no request types yet, so an import or admin edits are kept.
  if (!(await db.select({ id: schema.categories.id }).from(schema.categories).limit(1)).length) {
    for (const [i, [name, subs]] of CATEGORIES.entries()) {
      const [parent] = await db.insert(schema.categories).values({ name, sortOrder: i + 1 }).returning();
      for (const [j, sub] of subs.entries()) {
        await db.insert(schema.categories).values({ name: `${name} › ${sub}`, parentId: parent.id, sortOrder: j + 1 });
      }
    }
  }

  // Landing page content (only added when the tables are still empty).
  if (!(await db.select({ id: schema.teamMembers.id }).from(schema.teamMembers).limit(1)).length) {
    await db.insert(schema.teamMembers).values([
      { name: "Rodelou G. Tuyor", position: "Director, Management Information System", sortOrder: 1 },
      { name: "Marvin R. Mula-an", position: "Technician, Management Information System", sortOrder: 2 },
      { name: "Jhoel Kenneth P. Gulle", position: "System Administrator, Management Information System", sortOrder: 3 },
    ]);
  }
  if (!(await db.select({ id: schema.faqs.id }).from(schema.faqs).limit(1)).length) {
    await db.insert(schema.faqs).values(
      FAQS.map(([question, answer], i) => ({ question, answer, sortOrder: i + 1 })),
    );
  }
  await db
    .insert(schema.siteSettings)
    .values({ key: "contactEmail", value: "mis.candijay@bisu.edu.ph" })
    .onConflictDoNothing();
  if (!(await db.select({ id: schema.galleryAlbums.id }).from(schema.galleryAlbums).limit(1)).length) {
    await db.insert(schema.galleryAlbums).values({ title: "MIServe and Google Chat Training" });
  }

  const email = (process.env.SEED_ADMIN_EMAIL || "admin@miserve.local").toLowerCase();
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) {
    console.log(`Admin ${email} already exists; left unchanged.`);
  } else {
    const password = process.env.SEED_ADMIN_PASSWORD || randomBytes(9).toString("base64url");
    const [mis] = await db
      .select({ id: schema.departments.id })
      .from(schema.departments)
      .where(eq(schema.departments.code, "MIS"));
    await db.insert(schema.users).values({
      email,
      fullName: "MIS Administrator",
      role: "admin",
      requesterType: "staff",
      departmentId: mis?.id ?? null,
      passwordHash: await bcrypt.hash(password, 10),
    });
    console.log("Admin account created:");
    console.log(`  email:    ${email}`);
    if (!process.env.SEED_ADMIN_PASSWORD) console.log(`  password: ${password}   (shown once - change it after signing in)`);
  }
  await pool.end();
  console.log("Seed done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
