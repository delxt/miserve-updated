# MIServe — Request MIS Support

A rebuild of the MIServe MIS support request system using **Next.js 16** (App Router, server actions), **PostgreSQL** (via Drizzle ORM), **Watermelon UI** components (shadcn registry, Radix + Tailwind 4), and **Vitest** (Vite-powered tests).

## Features

The public landing page follows the original MIServe page: header, ticket search, "Request MIS Support" hero with live stats, training gallery, services, team, FAQs, contact and the data-privacy footer. It is styled with the Qyubie UI style (Plus Jakarta Sans, royal purple + golden yellow on a lavender-grey page, soft-shadow white cards, split-screen sign-in, rounded app shell) and GSAP animations (turned off for visitors who prefer reduced motion). The staff pages were designed from scratch.

- **No account needed to ask for help.** The request form is on the landing page. On submit the requester gets:
  - a ticket number like `03032026-7755` (MMDDYYYY-#### in Manila time)
  - a private tracking link where they can reply, add files, cancel, confirm the fix or reopen, and rate the service
  - the printable **Request Support Form F-ADF-MIS-001** filled in automatically (`/print/<ticket>`), with the real BISU letterhead, the ticked request types, and the MIS part (action taken, further actions, status, checked by)
- **Type of request** is picked like on the paper form: tick every box that applies (Data, Hardware, Software, Network and their sub-types, Others + specify).
- **Ticket search** (`/track`) shows only the status, type and dates. The full details open with the private link, or with the ticket number plus the email used.
- **Protection for the public form:** honeypot field, per-IP rate limits (submit, search, unlock, login), required RA 10173 consent, and smaller upload limits for the public (3 files, 5 MB each).
- **Staff (sign in at `/login`):**
  - dashboard, request queue (All / Unassigned / Assigned to me), assignment, status workflow, internal notes and priority
  - filing a request on behalf of a walk-in or caller
  - **action taken** (For Evaluation / Approved / Rejected), further actions and remarks, kept in the history
  - **Messages** inbox with unread marks when a requester replies (badge in the menu)
  - **Equipment inventory** (`/equipment`): owner office, current holder (M.R.), fund cluster, purchase cost, photo, CSV export, printable inventory tag and QR sticker, and a **repair history** per item (`/equipment/repairs`)
  - **Maintenance schedule** (`/maintenance`): office × month grid per year (planned → done), printable as F-ADF-MIS-005
  - **ICT maintenance checklists** (`/checklists`): the 18-item checklist per office visit, printable as F-ADF-MIS-004
  - reports with CSV export
- **Workflow:** Pending → Assigned → In Progress → On Hold → Resolved → Closed (or Cancelled). On Hold and Cancelled need a reason from staff.
- **Admin:**
  - users (with a printed position, e.g. MIS Technician, OJT), offices and categories
  - **Password requests**: "Forgot password" sends a request; the admin approves it and gets a one-time temporary password to pass on; the user must choose a new one at the next sign-in
  - optional **Google sign-in** for staff: set `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (and optionally `GOOGLE_HOSTED_DOMAIN`) in `.env`
  - **Landing page** editor (`/admin/site`): contact email, Facebook link, team members with photos, FAQs, and gallery albums with photos
- **Data from the old system:** `node scripts/old-dump/import.mjs <dump.sql> --old-site <old folder> --yes` imports offices, request types, staff (old passwords keep working), tickets with history and messages, equipment, repair history, ICT checklists and the maintenance schedule. It can be run again with a newer dump; nothing is duplicated.

## Setup (local)

1. **Create the database.** Run this once as the PostgreSQL superuser:
   ```
   psql -U postgres -f db-setup.local.sql
   ```
   `db-setup.local.sql` and `.env` were generated with a random password and are git-ignored. On another machine, copy `.env.example` to `.env` and create your own role and database.
2. Install packages and create the tables:
   ```
   npm install
   npm run db:migrate
   npm run db:seed
   ```
   The seed adds the offices, the categories, and an admin account `admin@miserve.local` with a random password. The password is printed once. Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to choose your own.
3. Start the app:
   ```
   npm run dev
   ```
   Then open http://localhost:3012.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3012 |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Vitest unit tests (workflow rules, request types, report and tool helpers) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run db:generate` | New SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed offices, categories, and the admin account |

## Layout

- `src/db/schema.ts`: tables (users, sessions, departments, categories, tickets, ticket_events, attachments)
- `src/lib/workflow.ts`: the rules for who can see, assign, and change a request (unit tested)
- `src/lib/auth.ts`: database-backed sessions (`miserve_session` cookie, bcrypt passwords)
- `src/app/actions/*`: server actions for every change
- `src/app/(app)/*`: signed-in pages; `src/app/(auth)/*`: login and register
- `src/components/ui/*`: Watermelon UI components (`@watermelon` registry in `components.json`)
- `storage/uploads/`: attachment files (git-ignored)
