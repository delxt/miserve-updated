import { readFile } from "node:fs/promises";
import path from "node:path";
import { mediaRoot } from "@/lib/media";

// Public images for the landing page (team photos, gallery). Only these types are served.
const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const parts = (await ctx.params).path;
  const root = mediaRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, ...parts);
  const type = TYPES[path.extname(full).toLowerCase()];
  if (!full.startsWith(root + path.sep) || !type) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(full);
    return new Response(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
