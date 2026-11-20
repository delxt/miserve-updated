import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set (16+ characters).");
  return s;
}

/**
 * Secret tracking key for a public (no-account) request. It is derived from the ticket
 * with the server secret, so nothing extra is stored and it can't be guessed.
 */
export function trackingKey(t: { id: number; createdAt: Date }) {
  return createHmac("sha256", secret())
    .update(`track:${t.id}:${t.createdAt.toISOString()}`)
    .digest("base64url")
    .slice(0, 24);
}

export function checkTrackingKey(t: { id: number; createdAt: Date }, key: string | null | undefined) {
  if (!key) return false;
  const want = Buffer.from(trackingKey(t));
  const got = Buffer.from(key);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function trackingUrl(code: string, key: string) {
  return `/track/${encodeURIComponent(code)}?key=${encodeURIComponent(key)}`;
}

export async function clientIp() {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "local"
  );
}

// ---- Simple in-memory rate limiter (fine for one Node process) ----

const buckets = new Map<string, number[]>();

/** True when the caller is still under `limit` hits in the last `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return true;
}
