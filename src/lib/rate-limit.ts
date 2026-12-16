import { NextRequest, NextResponse } from "next/server";

/** Small in-memory sliding-window limiter (per server process). */
const buckets = new Map<string, number[]>();

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}

/**
 * Returns a 429 response when `key` made more than `max` calls in `windowMs`, otherwise null.
 * Usage: const limited = rateLimit(req, "admin-login", 5, 15 * 60_000); if (limited) return limited;
 */
export function rateLimit(
  req: NextRequest,
  name: string,
  max: number,
  windowMs: number,
  extraKey = ""
): NextResponse | null {
  const key = `${name}:${clientIp(req)}:${extraKey}`;
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);

  if (hits.length >= max) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
    buckets.set(key, hits);
    return NextResponse.json(
      { success: false, error: `Too many attempts. Please try again in ${Math.ceil(retryAfter / 60)} minute(s).` },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  hits.push(now);
  buckets.set(key, hits);

  // Opportunistic cleanup so the map cannot grow forever
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t > windowMs)) buckets.delete(k);
    }
  }
  return null;
}

/** Clears the counter for a key after a successful action (e.g. successful login). */
export function resetRateLimit(req: NextRequest, name: string, extraKey = ""): void {
  buckets.delete(`${name}:${clientIp(req)}:${extraKey}`);
}
