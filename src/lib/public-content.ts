import "server-only";
import { asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { existsSync } from "node:fs";
import path from "node:path";
import { db, schema } from "@/db";

const { tickets, teamMembers, faqs, galleryAlbums, galleryPhotos, siteSettings, categories } = schema;

export const DEFAULT_SETTINGS = {
  contactEmail: "mis.candijay@bisu.edu.ph",
  facebookUrl: "",
  officeName: "Office of the Management Information System",
  campusName: "BISU Candijay Campus",
  // Public site colors ("" = default). Hex like #211470; see landing-theme.ts.
  navColor: "",
  buttonColor: "",
} as const;
export type SiteSettings = { -readonly [K in keyof typeof DEFAULT_SETTINGS]: string };

export async function getSettings(): Promise<SiteSettings> {
  const rows = await db.select().from(siteSettings);
  const out: SiteSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in out) out[r.key as keyof SiteSettings] = r.value;
  return out;
}

/** Live numbers for the hero. People are counted once per email address. */
export async function landingStats() {
  const [resolved, people] = await Promise.all([
    db
      .select({ n: count() })
      .from(tickets)
      .where(inArray(tickets.status, ["resolved", "closed"]))
      .then((r) => r[0]?.n ?? 0),
    db
      .select({
        type: tickets.requesterType,
        n: sql<number>`count(distinct lower(${tickets.requesterEmail}))::int`,
      })
      .from(tickets)
      .groupBy(tickets.requesterType),
  ]);
  const by = (t: string) => people.find((p) => p.type === t)?.n ?? 0;
  return { resolved, students: by("student"), faculty: by("faculty"), staff: by("staff") };
}

export function activeTeam() {
  return db
    .select()
    .from(teamMembers)
    .where(eq(teamMembers.active, true))
    .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.id));
}

export function activeFaqs() {
  return db
    .select()
    .from(faqs)
    .where(eq(faqs.active, true))
    .orderBy(asc(faqs.sortOrder), asc(faqs.id));
}

export async function galleryWithPhotos() {
  const albums = await db
    .select()
    .from(galleryAlbums)
    .where(eq(galleryAlbums.active, true))
    .orderBy(desc(galleryAlbums.createdAt));
  if (!albums.length) return [];
  const photos = await db
    .select()
    .from(galleryPhotos)
    .where(inArray(galleryPhotos.albumId, albums.map((a) => a.id)))
    .orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.id));
  return albums.map((a) => ({ ...a, photos: photos.filter((p) => p.albumId === a.id) }));
}

/** Status-only view for the public ticket search. No names, descriptions or files. */
export type PublicTicketSummary = {
  code: string | null;
  status: (typeof tickets.$inferSelect)["status"];
  category: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  assigned: boolean;
};

export async function publicTicketSummary(code: string): Promise<PublicTicketSummary | null> {
  const [row] = await db
    .select({
      code: tickets.code,
      status: tickets.status,
      category: categories.name,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      resolvedAt: tickets.resolvedAt,
      assigned: sql<boolean>`${tickets.assignedToId} is not null`,
    })
    .from(tickets)
    .innerJoin(categories, eq(tickets.categoryId, categories.id))
    .where(eq(tickets.code, code))
    .limit(1);
  return row ?? null;
}

/** Whether an optional image placed in /public exists (logo, team photos). */
export function publicFileExists(rel: string) {
  return existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", rel));
}
