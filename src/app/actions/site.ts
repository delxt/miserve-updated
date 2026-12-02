"use server";

import { revalidatePath } from "@/lib/live";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";
import { imageFiles, removeImage, saveImage } from "@/lib/media";
import { DEFAULT_SETTINGS } from "@/lib/public-content";

const { teamMembers, faqs, galleryAlbums, galleryPhotos, siteSettings } = schema;

function done(msg: string): ActionState {
  revalidatePath("/");
  revalidatePath("/admin/site");
  return { ok: msg };
}

const idOpt = z.coerce.number().int().positive().optional().catch(undefined);
const order = z.coerce.number().int().min(0).max(999).catch(0);
const activeFlag = z.enum(["true", "false"]).catch("true").transform((v) => v === "true");

// ---- Settings ----

const hexOrBlank = z.string().trim().regex(/^(#[0-9a-fA-F]{6})?$/, "Pick a color from the list.");

const settingsSchema = z.object({
  contactEmail: z.string().trim().email("Enter a valid contact email."),
  facebookUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https:\/\/(www\.)?(facebook|fb)\.com\//i.test(v), "Use a full https://facebook.com/… link."),
  officeName: z.string().trim().min(2).max(150),
  campusName: z.string().trim().min(2).max(150),
  navColor: hexOrBlank,
  buttonColor: hexOrBlank,
});

// Each form sends only its own fields; only those are saved.
const settingsPartial = settingsSchema.partial();

export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const parsed = settingsPartial.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof typeof DEFAULT_SETTINGS)[]) {
    const value = parsed.data[key];
    if (value === undefined) continue;
    await db
      .insert(siteSettings)
      .values({ key, value })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value } });
  }
  return done("Settings saved.");
}

// ---- Team ----

const teamSchema = z.object({
  id: idOpt,
  name: z.string().trim().min(2, "Enter a name.").max(120),
  position: z.string().trim().min(2, "Enter a position.").max(150),
  sortOrder: order,
  active: activeFlag,
});

export async function saveTeamMember(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const parsed = teamSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { files, error } = imageFiles(form, "photo");
  if (error) return { error };
  const v = parsed.data;
  let photoPath: string | undefined;
  if (files[0]) photoPath = await saveImage("team", files[0]);

  if (v.id) {
    const [old] = await db.select().from(teamMembers).where(eq(teamMembers.id, v.id));
    if (!old) return { error: "Not found." };
    await db
      .update(teamMembers)
      .set({ name: v.name, position: v.position, sortOrder: v.sortOrder, active: v.active, ...(photoPath ? { photoPath } : {}) })
      .where(eq(teamMembers.id, v.id));
    if (photoPath) await removeImage(old.photoPath);
    return done("Team member saved.");
  }
  await db.insert(teamMembers).values({ name: v.name, position: v.position, sortOrder: v.sortOrder, photoPath });
  return done("Team member added.");
}

export async function deleteTeamMember(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const id = Number(form.get("id"));
  const [old] = await db.delete(teamMembers).where(eq(teamMembers.id, id)).returning();
  if (old) await removeImage(old.photoPath);
  return done("Removed.");
}

// ---- FAQs ----

const faqSchema = z.object({
  id: idOpt,
  question: z.string().trim().min(4, "Enter the question.").max(200),
  answer: z.string().trim().min(2, "Enter the answer.").max(3000),
  sortOrder: order,
  active: activeFlag,
});

export async function saveFaq(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const parsed = faqSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...v } = parsed.data;
  if (id) await db.update(faqs).set(v).where(eq(faqs.id, id));
  else await db.insert(faqs).values(v);
  return done(id ? "FAQ saved." : "FAQ added.");
}

export async function deleteFaq(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  await db.delete(faqs).where(eq(faqs.id, Number(form.get("id"))));
  return done("Removed.");
}

// ---- Gallery ----

const albumSchema = z.object({
  id: idOpt,
  title: z.string().trim().min(2, "Enter a title.").max(150),
  description: z.string().trim().max(500).optional().transform((v) => v || null),
  heldOn: z.string().trim().max(60).optional().transform((v) => v || null),
  active: activeFlag,
});

export async function saveAlbum(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const parsed = albumSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { files, error } = imageFiles(form, "photos");
  if (error) return { error };
  // keeps one upload under the 52 MB request limit
  if (files.length > 6) return { error: "Upload up to 6 photos at a time." };
  const { id, ...v } = parsed.data;
  let albumId = id;
  if (albumId) await db.update(galleryAlbums).set(v).where(eq(galleryAlbums.id, albumId));
  else [{ id: albumId }] = await db.insert(galleryAlbums).values(v).returning({ id: galleryAlbums.id });
  for (const [i, f] of files.entries()) {
    await db.insert(galleryPhotos).values({ albumId: albumId!, path: await saveImage("gallery", f), sortOrder: i });
  }
  return done(files.length ? `Saved with ${files.length} new photo(s).` : "Album saved.");
}

export async function deleteAlbum(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const id = Number(form.get("id"));
  const photos = await db.select().from(galleryPhotos).where(eq(galleryPhotos.albumId, id));
  await db.delete(galleryAlbums).where(eq(galleryAlbums.id, id));
  for (const p of photos) await removeImage(p.path);
  return done("Album removed.");
}

export async function deletePhoto(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser(["admin"]);
  const [old] = await db.delete(galleryPhotos).where(eq(galleryPhotos.id, Number(form.get("id")))).returning();
  if (old) await removeImage(old.path);
  return done("Photo removed.");
}
