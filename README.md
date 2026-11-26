# MIServe — Request MIS Support

A rebuild of the MIServe MIS support request system using **Next.js 16** (App Router, server actions), **PostgreSQL** (via Drizzle ORM), **Watermelon UI** components (shadcn registry, Radix + Tailwind 4), and **Vitest** (Vite-powered tests).

## Features

The public landing page follows the original MIServe page: header, ticket search, "Request MIS Support" hero with live stats, training gallery, services, team, FAQs, contact and the data-privacy footer. It is styled with the Qyubie UI style (Plus Jakarta Sans, royal purple + golden yellow on a lavender-grey page, soft-shadow white cards, split-screen sign-in, rounded app shell) and GSAP animations (turned off for visitors who prefer reduced motion). The staff pages were designed from scratch.

- **No account needed to ask for help.** The request form is on the landing page. On submit the requester gets:
  - a ticket number like `03032026-7755` (MMDDYYYY-#### in Manila time)
  - a private tracking link where they can reply, add files, cancel, confirm the fix or reopen, and rate the service
  - a printable **MIS Support Request Form** filled in automatically from what they typed (`/print/<ticket>`)
- **Ticket search** (`/track`) shows only the status, type and dates. The full details open with the private link, or with the ticket number plus the email used.
- **Protection for the public form:** honeypot field, per-IP rate limits (submit, search, unlock, login), required RA 10173 consent, and smaller upload limits for the public (3 files, 5 MB each).
- **Staff (sign in at `/login`):**
  - dashboard, request queue (All / Unassigned / Assigned to me), assignment, status workflow, internal notes and priority
  - filing a request on behalf of a walk-in or caller
  - reports with CSV export
- **Workflow:** Pending ? Assigned ? In Progress ? On Hold ? Resolved ? Closed (or Cancelled). On Hold and Cancelled need a reason from staff.
- **Admin:**
  - users, offices and categories
  - **Landing page** editor (`/admin/site`): contact email, Facebook link, team members with photos, FAQs, and gallery albums with photos
- **Assets to add:** put the official seal at `public/bisu-logo.png`. Until then a plain placeholder is shown.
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
| `npm test` | Vitest unit tests (workflow rules, report helpers) |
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
