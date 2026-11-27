// Imports data from the original MIServe (PHP/MariaDB) SQL dump into this app's PostgreSQL.
//
// Usage:
//   node scripts/old-dump/import.mjs <dump.sql> [--old-site <folder>] [--with-requester-accounts] [--yes]
// Without --yes it only prints what it would do.
//
// Re-runnable: offices, request types and staff are matched by name/email and updated;
// tickets are matched by ticket number and existing ones are skipped, so a newer dump
// from the live server can be imported later with the same command.
//
// The dump holds personal data. Nothing from it is written into the repository:
// files go to the git-ignored storage/ folders only.
import "dotenv/config";
import pg from "pg";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { parseDump } from "./parse-dump.mjs";

const args = process.argv.slice(2);
const dumpPath = args.find((a) => !a.startsWith("--"));
const flag = (n) => args.includes(n);
const opt = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const YES = flag("--yes");
const WITH_REQUESTERS = flag("--with-requester-accounts");
const OLD_SITE = opt("--old-site");
if (!dumpPath) {
  console.error("Usage: node scripts/old-dump/import.mjs <dump.sql> [--old-site <folder>] [--yes]");
  process.exit(1);
}

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || "./storage/media");

// ---- helpers -------------------------------------------------------------

/** MariaDB DATETIME columns hold Manila wall-clock time (the PHP app sets Asia/Manila). */
const manila = (v) => (v ? new Date(`${String(v).replace(" ", "T")}+08:00`) : null);
/** TIMESTAMP columns were dumped in UTC (the dump sets time_zone = +00:00). */
const utc = (v) => (v ? new Date(`${String(v).replace(" ", "T")}Z`) : null);
const clean = (v) => {
  const s = v === null || v === undefined ? "" : String(v).trim();
  return s === "" ? null : s;
};
const fullName = (u) => [u.firstname, u.middlename, u.lastname].map(clean).filter(Boolean).join(" ");

/** "Hardware Issue" or '["Network","Others"]' → ["Hardware Issue"] / ["Network","Others"] */
function typeList(v) {
  const s = clean(v);
  if (!s) return [];
  if (s.startsWith("[")) {
    try {
      const a = JSON.parse(s);
      if (Array.isArray(a)) return a.map(String).filter(Boolean);
    } catch {
      /* fall through */
    }
  }
  return [s];
}
const jsonList = (v) => {
  const a = typeList(v);
  return a.length ? a.join(", ") : null;
};

const STATUS = {
  open: "pending",
  assigned: "assigned",
  "in progress": "in_progress",
  "not completed": "on_hold",
  completed: "resolved",
  closed: "closed",
  cancelled: "cancelled",
};
const mapStatus = (s, assigned) => {
  const v = STATUS[String(s ?? "open").trim().toLowerCase()] ?? "pending";
  return v === "pending" && assigned ? "assigned" : v;
};

// Old role ids → new role. 1-3 are requesters (student/faculty/staff).
const ROLE = { 4: "admin", 5: "technician", 6: "admin", 7: "technician", 8: "technician" };
// Old role names become the printed position (MIS Director, Secretary, OJT, …).
const ROLE_NAME = { 4: "MIS Director", 5: "MIS Technician", 6: "MIS System Administrator", 7: "Secretary", 8: "OJT" };
const REQUESTER_TYPE = { 1: "student", 2: "faculty", 3: "staff" };

function sniffImage(buf) {
  const h = buf.subarray(0, 12).toString("hex");
  if (h.startsWith("89504e47")) return ["image/png", ".png"];
  if (h.startsWith("ffd8ff")) return ["image/jpeg", ".jpg"];
  if (h.startsWith("47494638")) return ["image/gif", ".gif"];
  if (h.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP") return ["image/webp", ".webp"];
  if (h.startsWith("25504446")) return ["application/pdf", ".pdf"];
  return null;
}

// ---- read the dump -------------------------------------------------------

const d = parseDump(dumpPath);
const users = d.users ?? [];
const userById = new Map(users.map((u) => [u.user_id, u]));
const officeById = new Map((d.office ?? []).map((o) => [o.office_id, clean(o.office_name)]));
const staffOld = users.filter((u) => ROLE[u.role_id]);
const tickets = d.tickets ?? [];

console.log(`Dump: ${path.basename(dumpPath)}`);
console.log(`  offices ${officeById.size}, request types ${(d.request_types ?? []).length}`);
console.log(`  users ${users.length} (staff ${staffOld.length}, requesters ${users.length - staffOld.length})`);
console.log(`  tickets ${tickets.length}, history ${(d.ticket_action_history ?? []).length}, messages ${(d.ticket_messages ?? []).length}`);
console.log(`  requester accounts: ${WITH_REQUESTERS ? "will be imported" : "NOT imported (details are copied onto their tickets)"}`);

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const q = async (sql, p = []) => (await db.query(sql, p)).rows;

const existingCodes = new Set((await q(`select code from tickets`)).map((r) => r.code));
const newTickets = tickets.filter((t) => clean(t.ticket_number) && !existingCodes.has(clean(t.ticket_number)));
console.log(`  tickets new: ${newTickets.length}, already imported: ${tickets.length - newTickets.length}`);

if (!YES) {
  console.log("\nDry run. Re-run with --yes to import.");
  await db.end();
  process.exit(0);
}

const report = {};
const bump = (k, n = 1) => (report[k] = (report[k] ?? 0) + n);

await db.query("begin");
try {
  // ---- offices -----------------------------------------------------------
  const deptId = new Map(); // old office_id → new id
  for (const [oldId, name] of officeById) {
    if (!name || name.toLowerCase() === "none") continue;
    const [row] = await q(
      `insert into departments (name) values ($1)
       on conflict (name) do update set name = excluded.name returning id`,
      [name],
    );
    deptId.set(oldId, row.id);
    bump("offices");
  }

  // ---- request types → categories (two levels) ---------------------------
  const catByOldId = new Map();
  const types = [...(d.request_types ?? [])].sort((a, b) => (a.parent_id ?? 0) - (b.parent_id ?? 0));
  for (const t of types) {
    const parent = t.parent_id ? catByOldId.get(t.parent_id) : null;
    // Sub-types repeat names ("Maintenance" under Hardware/Software/Network), so they are stored as "Parent › Child".
    const name = parent ? `${parent.name} › ${clean(t.name)}` : clean(t.name);
    const [row] = await q(
      `insert into categories (name, parent_id, sort_order, active) values ($1, $2, $3, $4)
       on conflict (name) do update set parent_id = excluded.parent_id, sort_order = excluded.sort_order, active = excluded.active
       returning id, name`,
      [name, parent?.id ?? null, t.sort_order ?? 0, t.is_active !== 0],
    );
    catByOldId.set(t.id, row);
    bump("request types");
  }
  const topByName = new Map(
    [...catByOldId.entries()]
      .filter(([oldId]) => !(d.request_types ?? []).find((t) => t.id === oldId)?.parent_id)
      .map(([, c]) => [c.name.toLowerCase(), c]),
  );
  // Catch-all for types that are not in request_types (e.g. "Hardware Issue").
  const [others] = await q(
    `insert into categories (name, sort_order) values ('Others', 999)
     on conflict (name) do update set name = excluded.name returning id, name`,
  );
  const categoryFor = (list) => {
    for (const n of list) {
      const key = n.toLowerCase();
      const hit = topByName.get(key) ?? [...topByName.values()].find((c) => key.startsWith(c.name.toLowerCase()));
      if (hit) return hit.id;
    }
    return others.id;
  };

  // ---- staff accounts ----------------------------------------------------
  const newUserId = new Map(); // old user_id → new uuid
  const importUser = async (u, role) => {
    const email = clean(u.email)?.toLowerCase();
    if (!email) return null;
    // PHP's $2y$ bcrypt is the same algorithm as $2b$; bcryptjs reads $2b$.
    const hash = u.password ? String(u.password).replace(/^\$2y\$/, "$2b$") : `!disabled-${randomUUID()}`;
    const [row] = await q(
      `insert into users (email, password_hash, full_name, role, requester_type, id_number, department_id, active, created_at, position)
       values ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)
       on conflict (email) do update set
         password_hash = excluded.password_hash, full_name = excluded.full_name, role = excluded.role,
         requester_type = coalesce(excluded.requester_type, users.requester_type),
         id_number = coalesce(excluded.id_number, users.id_number),
         department_id = coalesce(excluded.department_id, users.department_id),
         position = coalesce(users.position, excluded.position)
       returning id`,
      [
        email,
        hash,
        fullName(u) || email,
        role,
        REQUESTER_TYPE[u.role_id] ?? (role === "requester" ? null : "staff"),
        clean(u.ismis_id),
        deptId.get(u.office_id) ?? null,
        utc(u.created_at) ?? new Date(),
        clean(u.designation) || ROLE_NAME[u.role_id] || null,
      ],
    );
    newUserId.set(u.user_id, row.id);
    return row.id;
  };
  for (const u of staffOld) {
    await importUser(u, ROLE[u.role_id]);
    bump(`staff (${ROLE[u.role_id]})`);
  }
  if (WITH_REQUESTERS) {
    for (const u of users.filter((x) => !ROLE[x.role_id])) {
      await importUser(u, "requester");
      bump("requester accounts");
    }
  }

  // ---- tickets -----------------------------------------------------------
  const nameOf = (oldId) => {
    const u = userById.get(oldId);
    return u ? fullName(u) || clean(u.email) : "Requester";
  };
  const staffUuid = (oldId) => (ROLE[userById.get(oldId)?.role_id] ? newUserId.get(oldId) ?? null : null);

  for (const t of newTickets) {
    const r = userById.get(t.requester_id) ?? {};
    const list = typeList(t.request_types);
    const assigned = staffUuid(t.assigned_to);
    const status = mapStatus(t.status, assigned);
    const createdAt = manila(t.created_at) ?? new Date();
    const doneAt = manila(t.complete_at);
    const updatedAt = utc(t.updated_at) ?? doneAt ?? createdAt;

    const [row] = await q(
      `insert into tickets (
         code, requester_id, requester_name, requester_email, requester_phone, requester_type, requester_id_number,
         department_id, category_id, subject, description, priority, status, assigned_to_id,
         request_types, request_type_specify, action_taken, further_actions, remarks,
         created_at, updated_at, resolved_at, closed_at)
       values ($1,$2,$3,$4,null,$5,$6,$7,$8,$9,$10,'normal',$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       returning id, created_at`,
      [
        clean(t.ticket_number),
        WITH_REQUESTERS ? newUserId.get(t.requester_id) ?? null : null,
        fullName(r) || "Requester",
        clean(r.email)?.toLowerCase() ?? null,
        REQUESTER_TYPE[r.role_id] ?? null,
        clean(r.ismis_id),
        deptId.get(r.office_id) ?? null,
        categoryFor(list),
        clean(t.title) ?? "(no title)",
        clean(t.description) ?? "",
        status,
        assigned,
        list.length ? JSON.stringify(list) : null,
        clean(t.request_type_specify),
        jsonList(t.action_taken),
        clean(t.further_actions),
        clean(t.remarks),
        createdAt,
        updatedAt,
        status === "resolved" || status === "closed" ? doneAt ?? updatedAt : null,
        status === "closed" || status === "cancelled" ? doneAt ?? updatedAt : null,
      ],
    );
    const ticketId = row.id;
    bump("tickets");

    // timeline: created, then history + messages in time order
    const events = [
      { at: createdAt, type: "created", actorOld: t.requester_id, toStatus: "pending" },
      ...(d.ticket_action_history ?? [])
        .filter((h) => h.ticket_id === t.id)
        .map((h) => ({ at: manila(h.created_at), type: "history", h })),
      ...(d.ticket_messages ?? [])
        .filter((m) => m.ticket_id === t.id)
        .map((m) => ({ at: manila(m.created_at), type: "message", m })),
    ].sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));

    let current = "pending";
    for (const e of events) {
      if (e.type === "created") {
        await q(
          `insert into ticket_events (ticket_id, actor_id, actor_name, type, to_status, created_at)
           values ($1, null, $2, 'created', 'pending', $3)`,
          [ticketId, nameOf(e.actorOld), e.at],
        );
      } else if (e.type === "history") {
        const h = e.h;
        const to = mapStatus(h.status, staffUuid(h.assigned_to));
        const body = [
          jsonList(h.action_taken) && `Action taken: ${jsonList(h.action_taken)}`,
          staffUuid(h.assigned_to) && `Assigned to ${nameOf(h.assigned_to)}`,
          clean(h.further_actions) && `Further actions: ${clean(h.further_actions)}`,
          clean(h.remarks) && `Remarks: ${clean(h.remarks)}`,
        ]
          .filter(Boolean)
          .join("\n");
        await q(
          `insert into ticket_events (ticket_id, actor_id, actor_name, type, from_status, to_status, body, created_at)
           values ($1, $2, $3, 'status_change', $4, $5, $6, $7)`,
          [ticketId, staffUuid(h.updated_by), nameOf(h.updated_by), current, to, body || null, e.at],
        );
        current = to;
        bump("history events");
      } else {
        const m = e.m;
        const isStaffMsg = !!staffUuid(m.user_id);
        await q(
          `insert into ticket_events (ticket_id, actor_id, actor_name, type, body, created_at)
           values ($1, $2, $3, 'comment', $4, $5)`,
          [ticketId, isStaffMsg ? staffUuid(m.user_id) : null, nameOf(m.user_id), clean(m.message) ?? "(file)", e.at],
        );
        bump("messages");
        if (Buffer.isBuffer(m.image_blob) && m.image_blob.length) {
          await saveAttachment(ticketId, m.image_blob, clean(m.file_name), clean(m.file_type), {
            uploaderId: isStaffMsg ? staffUuid(m.user_id) : null,
            uploaderName: nameOf(m.user_id),
            at: e.at,
          });
        }
      }
    }

    if (Buffer.isBuffer(t.image_blob) && t.image_blob.length) {
      await saveAttachment(ticketId, t.image_blob, null, null, {
        uploaderId: null,
        uploaderName: fullName(r) || "Requester",
        at: createdAt,
      });
    }
  }

  async function saveAttachment(ticketId, buf, fileName, fileType, who) {
    const sniff = sniffImage(buf);
    const type = sniff?.[0] ?? fileType ?? "application/octet-stream";
    const ext = sniff?.[1] ?? (path.extname(fileName ?? "") || ".bin");
    const dir = path.join(UPLOAD_DIR, String(ticketId));
    await mkdir(dir, { recursive: true });
    const stored = `${randomUUID()}${ext}`;
    await writeFile(path.join(dir, stored), buf);
    await q(
      `insert into attachments (ticket_id, uploader_id, uploader_name, file_name, mime_type, size, storage_path, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [ticketId, who.uploaderId, who.uploaderName, fileName ?? `attachment${ext}`, type, buf.length, `${ticketId}/${stored}`, who.at],
    );
    bump("attachments");
  }

  // ---- site settings -----------------------------------------------------
  const s = (d.site_settings ?? [])[0];
  if (clean(s?.contact_email)) {
    await q(
      `insert into site_settings (key, value) values ('contactEmail', $1)
       on conflict (key) do update set value = excluded.value`,
      [clean(s.contact_email)],
    );
    bump("settings");
  }

  // ---- team photos (match by name; the current team list is kept) ---------
  const team = await q(`select id, name, photo_path from team_members`);
  const lastName = (n) => n.toLowerCase().split(/\s+/).at(-1);
  for (const old of d.team_members ?? []) {
    if (old.deleted_at) continue;
    const hit = team.find((m) => lastName(m.name) === lastName(old.name));
    if (!hit) {
      bump("team members only in the dump (not added)");
      console.log(`  note: "${old.name}" (${old.position}) is in the old team list but not on the current page`);
      continue;
    }
    if (!hit.photo_path && Buffer.isBuffer(old.avatar) && old.avatar.length) {
      const sniff = sniffImage(old.avatar);
      if (sniff) {
        await mkdir(path.join(MEDIA_DIR, "team"), { recursive: true });
        const rel = `team/${randomUUID()}${sniff[1]}`;
        await writeFile(path.join(MEDIA_DIR, rel), old.avatar);
        await q(`update team_members set photo_path = $1 where id = $2`, [rel, hit.id]);
        hit.photo_path = rel;
        bump("team photos (from dump)");
      }
    }
  }

  // ---- files from the old site folder --------------------------------------
  if (OLD_SITE) {
    const logo = path.join(OLD_SITE, "logo", "bisu.png");
    if (existsSync(logo)) {
      await copyFile(logo, path.resolve("public", "bisu-logo.png"));
      bump("logo");
    }
    // Team photos kept in uploads/avatars by role.
    const byFile = [
      ["misdirector.png", "tuyor"],
      ["mulaan.png", "mula-an"],
      ["missysadmin.jpeg", "gulle"],
    ];
    for (const [file, last] of byFile) {
      const src = path.join(OLD_SITE, "uploads", "avatars", file);
      const hit = team.find((m) => lastName(m.name) === last);
      if (!hit || hit.photo_path || !existsSync(src)) continue;
      await mkdir(path.join(MEDIA_DIR, "team"), { recursive: true });
      const rel = `team/${randomUUID()}${path.extname(file).toLowerCase() === ".jpeg" ? ".jpg" : path.extname(file)}`;
      await copyFile(src, path.join(MEDIA_DIR, rel));
      await q(`update team_members set photo_path = $1 where id = $2`, [rel, hit.id]);
      hit.photo_path = rel;
      bump("team photos (from uploads)");
    }
  }

  await db.query("commit");
} catch (e) {
  await db.query("rollback");
  console.error("Import failed, nothing was changed:", e);
  process.exit(1);
}

console.log("\nImported:");
for (const [k, v] of Object.entries(report)) console.log(`  ${k}: ${v}`);
const counts = await q(`
  select (select count(*) from departments) offices, (select count(*) from categories) categories,
         (select count(*) from users) users, (select count(*) from tickets) tickets,
         (select count(*) from ticket_events) events, (select count(*) from attachments) attachments`);
console.log("Database now:", counts[0]);
await db.end();
