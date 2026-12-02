import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { checkTrackingKey } from "@/lib/guest";
import { liveBus, type LiveEvent } from "@/lib/live";
import { isStaff } from "@/lib/workflow";

export const dynamic = "force-dynamic";

const CODE_IN_PATH = /^\/(?:requests|track)\/([^/?#]+)/;

/** Who filed a request (cached briefly), to send requesters only their own changes. */
const owners = new Map<string, { id: string | null; at: number }>();
async function ownerOf(code: string) {
  const hit = owners.get(code);
  if (hit && Date.now() - hit.at < 60_000) return hit.id;
  const [row] = await db.select({ id: schema.tickets.requesterId }).from(schema.tickets).where(eq(schema.tickets.code, code)).limit(1);
  owners.set(code, { id: row?.id ?? null, at: Date.now() });
  if (owners.size > 2000) owners.clear();
  return row?.id ?? null;
}

/**
 * Live updates (Server-Sent Events). MIS staff hear about every change; a signed-in
 * requester about their own requests and notices; a guest (tracking link: ?code=&key=)
 * about that one request. Each event only says what changed; the page re-reads itself.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const user = await getCurrentUser();
  let allow: (e: LiveEvent) => boolean | Promise<boolean>;
  if (user && isStaff(user.role)) {
    allow = () => true;
  } else if (user) {
    allow = async (e) => {
      if (e.userIds?.includes(user.id)) return true;
      const code = e.path?.match(CODE_IN_PATH)?.[1];
      return !!code && (await ownerOf(decodeURIComponent(code))) === user.id;
    };
  } else {
    const code = url.searchParams.get("code") ?? "";
    const key = url.searchParams.get("key") ?? "";
    const [t] = code
      ? await db.select({ id: schema.tickets.id, createdAt: schema.tickets.createdAt }).from(schema.tickets).where(eq(schema.tickets.code, code)).limit(1)
      : [];
    if (!t || !checkTrackingKey(t, key)) return new Response("Not allowed", { status: 401 });
    allow = (e) => e.path?.match(CODE_IN_PATH)?.[1] === code;
  }

  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          cleanup();
        }
      };
      send("retry: 5000\n: connected\n\n");
      const onChange = async (e: LiveEvent) => {
        if (await allow(e)) send(`data: ${JSON.stringify({ path: e.path ?? null, notice: !!e.userIds })}\n\n`);
      };
      liveBus.on("change", onChange);
      // Keeps proxies from closing a quiet connection.
      const ping = setInterval(() => send(": ping\n\n"), 25_000);
      cleanup = () => {
        clearInterval(ping);
        liveBus.off("change", onChange);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
