import { readFile } from "node:fs/promises";
import path from "node:path";
import { mediaRoot } from "@/lib/media";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/workflow";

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
  // Equipment photos are for MIS staff only (checked on the resolved path).
  const priv = path.relative(root, full).split(path.sep)[0] === "equipment";
  if (priv) {
    const user = await getCurrentUser();
    if (!user || !isStaff(user.role)) return new Response("Not found", { status: 404 });
  }
  try {
    const data = await readFile(full);
    return new Response(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": priv ? "private, max-age=3600" : "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
