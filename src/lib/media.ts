import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

// Public landing-page images (team photos, gallery). Kept apart from request attachments,
// which are private and only served through the authenticated attachment route.
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function mediaRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.MEDIA_DIR || "./storage/media");
}

export function imageFiles(form: FormData, field: string): { files: File[]; error?: string } {
  const files = form
    .getAll(field)
    .filter((v): v is File => typeof v === "object" && v !== null && "size" in v && v.size > 0);
  for (const f of files) {
    if (!IMAGE_TYPES[f.type]) return { files: [], error: `${f.name}: only JPG, PNG, WebP or GIF images.` };
    if (f.size > MAX_IMAGE_BYTES) return { files: [], error: `${f.name} is larger than 8 MB.` };
  }
  return { files };
}

/**
 * Saves an image and returns its path under /media. Equipment photos are made light:
 * at most 1280px, WebP, phone rotation applied, and camera data (GPS etc.) removed.
 */
export async function saveImage(folder: "team" | "gallery" | "equipment", file: File) {
  const dir = path.join(/*turbopackIgnore: true*/ mediaRoot(), folder);
  await mkdir(dir, { recursive: true });
  const input = Buffer.from(await file.arrayBuffer());
  if (folder === "equipment" && file.type !== "image/gif") {
    try {
      const out = await sharp(input)
        .rotate()
        .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 72 })
        .toBuffer();
      const name = `${randomUUID()}.webp`;
      await writeFile(path.join(/*turbopackIgnore: true*/ dir, name), out);
      return `${folder}/${name}`;
    } catch {
      // Not an image sharp can read: keep the original.
    }
  }
  const name = `${randomUUID()}${IMAGE_TYPES[file.type]}`;
  await writeFile(path.join(/*turbopackIgnore: true*/ dir, name), input);
  return `${folder}/${name}`;
}

export async function removeImage(rel: string | null | undefined) {
  if (!rel) return;
  const root = mediaRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, rel);
  if (!full.startsWith(root + path.sep)) return;
  await unlink(full).catch(() => {});
}
