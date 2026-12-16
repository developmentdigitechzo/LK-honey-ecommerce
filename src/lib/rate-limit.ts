import { NextRequest, NextResponse } from "next/server";

/**
 * Rate limiting.
 *  - rateLimit(): in-memory sliding window, per server PROCESS. Cheap, good against casual abuse, but on
 *    serverless every instance has its own counters, so treat it as best-effort.
 *  - rateLimitShared(): same rule stored in the shared store (lk_kv in Postgres when DATABASE_URL is set),
 *    used for logins so the limit holds across instances. Not strictly atomic, which is fine for throttling.
 *
 * Client IP: a header is only believed when the deployment says which edge sets it, because any client can
 * send any header and a fresh fake value per request would get a fresh rate-limit bucket.
 *   - x-vercel-forwarded-for: only on Vercel (VERCEL is set by the platform).
 *   - cf-connecting-ip: only when TRUST_CF=1 (the site sits behind Cloudflare and the origin only accepts Cloudflare).
 *   - x-real-ip: only when TRUST_X_REAL_IP=1 (your own nginx / proxy overwrites it).
 *   - X-Forwarded-For: the client-supplied left-most value is spoofable, so we take the entry
 *     TRUSTED_PROXY_HOPS from the right (default 1 = the address our own proxy saw).
 */
const buckets = new Map<string, number[]>();

type HeaderReq = { headers: { get(name: string): string | null } };

export function clientIp(req: HeaderReq): string {
  const env = process.env;
  const platform =
    (env.VERCEL ? req.headers.get("x-vercel-forwarded-for") : null) ||
    (env.TRUST_CF === "1" ? req.headers.get("cf-connecting-ip") : null) ||
    (env.TRUST_X_REAL_IP === "1" ? req.headers.get("x-real-ip") : null);
  if (platform) return platform.split(",")[0].trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
    return parts[Math.max(0, parts.length - hops)] || "unknown";
  }
  return "local";
}

function tooMany(retryAfter: number) {
  return NextResponse.json(
    { success: false, error: `Too many attempts. Please try again in ${Math.max(1, Math.ceil(retryAfter / 60))} minute(s).` },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

/** Returns a 429 response when `name` was called more than `max` times in `windowMs` from this IP, else null. */
export function rateLimit(req: HeaderReq, name: string, max: number, windowMs: number, extraKey = ""): NextResponse | null {
  const key = `${name}:${clientIp(req)}:${extraKey}`;
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return tooMany(Math.ceil((windowMs - (now - hits[0])) / 1000));
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of Array.from(buckets.entries())) if (v.every((t) => now - t > windowMs)) buckets.delete(k);
  }
  return null;
}

/** Clears the in-memory counter (e.g. after a successful login). */
export function resetRateLimit(req: HeaderReq, name: string, extraKey = ""): void {
  buckets.delete(`${name}:${clientIp(req)}:${extraKey}`);
}

const SHARED = "rate_limits";
const sharedId = (name: string, req: HeaderReq, extraKey: string) =>
  `${name}:${clientIp(req)}:${extraKey}`.replace(/[^a-zA-Z0-9:._@-]/g, "_").slice(0, 120);

/** Like rateLimit, but stored in the shared store so it holds across server instances. Also applies the in-memory limit. */
export async function rateLimitShared(req: HeaderReq, name: string, max: number, windowMs: number, extraKey = ""): Promise<NextResponse | null> {
  const local = rateLimit(req, name, max, windowMs, extraKey);
  if (local) return local;
  try {
    const { kvGet, kvPut } = await import("./kv-store");
    const id = sharedId(name, req, extraKey);
    const now = Date.now();
    const doc = (await kvGet<{ id: string; hits: number[] }>(SHARED, id)) || { id, hits: [] };
    const hits = (doc.hits || []).filter((t) => now - t < windowMs);
    if (hits.length >= max) return tooMany(Math.ceil((windowMs - (now - hits[0])) / 1000));
    hits.push(now);
    await kvPut(SHARED, { id, hits: hits.slice(-max) });
  } catch {
    // store unavailable: the in-memory limit above still applies
  }
  return null;
}

export async function resetRateLimitShared(req: HeaderReq, name: string, extraKey = ""): Promise<void> {
  resetRateLimit(req, name, extraKey);
  try {
    const { kvDelete } = await import("./kv-store");
    await kvDelete(SHARED, sharedId(name, req, extraKey));
  } catch {}
}
