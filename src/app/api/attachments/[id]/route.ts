import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { checkTrackingKey } from "@/lib/guest";
import { absolutePath } from "@/lib/uploads";
import { canView } from "@/lib/workflow";

export async function GET(req: Request, ctx: RouteContext<"/api/attachments/[id]">) {
  const id = z.string().uuid().safeParse((await ctx.params).id);
  if (!id.success) return new Response("Not found", { status: 404 });
  const key = new URL(req.url).searchParams.get("key");
  const user = key ? null : await getCurrentUser();
  if (!key && !user) return new Response("Sign in first", { status: 401 });

  const [row] = await db
    .select({ file: schema.attachments, ticket: schema.tickets })
    .from(schema.attachments)
    .innerJoin(schema.tickets, eq(schema.attachments.ticketId, schema.tickets.id))
    .where(eq(schema.attachments.id, id.data))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  const allowed = key ? checkTrackingKey(row.ticket, key) : canView(user!, row.ticket);
  if (!allowed) return new Response("Not found", { status: 404 });

  try {
    const data = await readFile(absolutePath(row.file.storagePath));
    // Pictures and PDFs open in the browser. SVG can carry scripts, so it is always downloaded.
    const inline =
      (row.file.mimeType.startsWith("image/") && !row.file.mimeType.includes("svg")) || row.file.mimeType === "application/pdf";
    return new Response(data, {
      headers: {
        "Content-Type": row.file.mimeType,
        "Content-Length": String(data.length),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(row.file.fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
