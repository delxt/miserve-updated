import "server-only";
import { EventEmitter } from "node:events";
import { revalidatePath as nextRevalidatePath } from "next/cache";

/**
 * Real-time updates. Every change the app saves is announced here, and /api/live passes
 * it on to open browsers (Server-Sent Events), which then refresh what they show.
 *
 * The bus lives in memory, so it works for one server process (pm2 runs a single
 * `next start`). Events carry no data — only which page changed and, for notices, which
 * users — so nothing private leaks; each browser re-reads what it is allowed to see.
 */
export type LiveEvent = {
  /** The page that changed, e.g. "/requests/12032026-0001" or "/equipment". */
  path?: string;
  /** Users who got a new notification. */
  userIds?: string[];
};

const g = globalThis as typeof globalThis & { __miserveLive?: EventEmitter };
export const liveBus: EventEmitter =
  g.__miserveLive ??
  (g.__miserveLive = (() => {
    const e = new EventEmitter();
    e.setMaxListeners(0);
    return e;
  })());

export function publish(e: LiveEvent) {
  liveBus.emit("change", e);
}

/** next/cache revalidatePath that also tells open browsers the page changed. */
export function revalidatePath(path: string, type?: "page" | "layout") {
  nextRevalidatePath(path, type);
  publish({ path });
}
