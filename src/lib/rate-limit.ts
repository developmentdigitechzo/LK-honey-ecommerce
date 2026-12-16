import { NextRequest, NextResponse } from "next/server";

/**
 * Rate limiting.
 *  - rateLimit(): in-memory sliding window, per server PROCESS. Cheap, good against casual abuse, but on
 *    serverless every instance has its own counters, so treat it as best-effort.
 *  - rateLimitShared(): same rule stored in the shared store, used for logins so the limit holds across instances.
 *    Default store: lk_kv (read-modify-write, not atomic, fine for throttling).
 *    With RATE_LIMIT_STORE=postgres (and DATABASE_URL set, or chosen automatically on serverless, see STORE below) it uses the atomic fixed-window table lk_rate_limits
 *    instead: one `INSERT ... ON CONFLICT DO UPDATE SET hits = hits + 1 RETURNING hits` per call, correct across
 *    any number of instances, and no Redis/Upstash needed.
 *  - rateLimitDistributed(): memory check + (when RATE_LIMIT_STORE=postgres) the same DB window. Use it for the few
 *    endpoints where a per-instance limit is not enough (login, OTP, order creation). Do NOT put it on read-heavy
 *    public endpoints: it costs one DB write per request.
 *  MULTI-INSTANCE NOTE: rateLimit() alone only counts per process. With N instances (Vercel, PM2 cluster) the
 *  effective limit is N x max. Turn on RATE_LIMIT_STORE=postgres for those deployments, or add an edge limit
 *  (Cloudflare / Vercel Firewall). See docs/PERFORMANCE.md.
 *
 * Client IP: a header is only believed when the deployment says which edge sets it, because any client can
 * send any header and a fresh fake value per request would get a fresh rate-limit bucket.
 *   - x-vercel-forwarded-for: only on Vercel (VERCEL is set by the platform).
 *   - cf-connecting-ip: only when TRUST_CF=1 (the site sits behind Cloudflare and the origin only accepts Cloudflare).
 *   - x-real-ip: only when TRUST_X_REAL_IP=1 (your own nginx / proxy overwrites it).
 *   - X-Forwarded-For: the client-supplied left-most value is spoofable, so we take the entry
 *     TRUSTED_PROXY_HOPS from the right (default 1 = the address our own proxy saw).
 *   - TRUST_PROXY=1: "a reverse proxy we run is in front of the app and appends the client address to
 *     X-Forwarded-For" (same as setting TRUSTED_PROXY_HOPS=1). See hasTrustedIpSource().
 *
 * STORE: by default the counters are per process. With RATE_LIMIT_STORE=postgres they live in Postgres. When
 * RATE_LIMIT_STORE is not set at all, Postgres is used automatically when a database is configured AND the platform
 * is serverless / multi-instance (VERCEL, NETLIFY, AWS Lambda, PM2 cluster, or MULTI_INSTANCE=1), because a
 * per-process counter is useless there. RATE_LIMIT_STORE=memory forces the per-process counters.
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

/**
 * True when the deployment tells us where a trustworthy client address comes from. Without one, every header that
 * carries an address is client-controlled (or absent), so per-IP limits must not be shared by "everyone".
 * Trusted sources: Vercel's platform header, TRUST_CF=1, TRUST_X_REAL_IP=1, TRUST_PROXY=1, or TRUSTED_PROXY_HOPS set.
 */
export function hasTrustedIpSource(env: Record<string, string | undefined> = process.env): boolean {
  return !!(
    env.VERCEL ||
    env.TRUST_CF === "1" ||
    env.TRUST_X_REAL_IP === "1" ||
    env.TRUST_PROXY === "1" ||
    (env.TRUSTED_PROXY_HOPS !== undefined && env.TRUSTED_PROXY_HOPS !== "" && Number(env.TRUSTED_PROXY_HOPS) > 0)
  );
}

/** Logs ONE warning per process when production runs without a trusted client-IP source (see hasTrustedIpSource). */
let warnedNoTrustedIp = false;
export function warnIfNoTrustedIpSource(env: Record<string, string | undefined> = process.env, log: (msg: string) => void = console.warn): boolean {
  if (env.NODE_ENV !== "production" || hasTrustedIpSource(env) || warnedNoTrustedIp) return false;
  warnedNoTrustedIp = true;
  log(
    "[security] No trusted client-IP source is configured (set TRUST_PROXY=1 or TRUSTED_PROXY_HOPS=<n> behind your own reverse proxy, " +
      "TRUST_CF=1 behind Cloudflare). The admin login falls back to a per-email lockout only. See docs/DEPLOYMENT_GUIDE.md."
  );
  return true;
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
  if (dbStoreOn()) return dbRateLimit(req, name, max, windowMs, extraKey);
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

/* ------------------------------------------------- Postgres fixed-window store */

type Queryable = { query(text: string, params?: any[]): Promise<{ rows: any[] }> };

export const RATE_LIMIT_TABLE_SQL = `CREATE TABLE IF NOT EXISTS lk_rate_limits (
  key VARCHAR(160) NOT NULL,
  window_start BIGINT NOT NULL,
  hits INT NOT NULL DEFAULT 0,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_lk_rate_limits_expires ON lk_rate_limits(expires_at);`;

/** Which store holds the counters (see the STORE note at the top). */
export function rateLimitStoreMode(env: Record<string, string | undefined> = process.env): "postgres" | "memory" {
  const v = (env.RATE_LIMIT_STORE || "").trim().toLowerCase();
  if (v === "postgres") return "postgres";
  if (v === "memory") return "memory";
  const dbConfigured = !!(env.DATABASE_URL || env.POSTGRES_URL || env.SUPABASE_DB_URL || env.DB_PASSWORD);
  const multiInstance = !!(env.VERCEL || env.NETLIFY || env.AWS_LAMBDA_FUNCTION_NAME || env.NODE_APP_INSTANCE || env.MULTI_INSTANCE === "1");
  return dbConfigured && multiInstance ? "postgres" : "memory";
}
const dbStoreOn = () => rateLimitStoreMode() === "postgres";
const tableReady: WeakMap<object, Promise<void>> = new WeakMap();

/**
 * Counts one hit for `key` in the current fixed window and returns the hit count and seconds until the window ends.
 * Atomic (single UPSERT), so concurrent instances cannot undercount. Exported for tests.
 */
export async function dbWindowHit(db: Queryable, key: string, windowMs: number, now = Date.now()): Promise<{ hits: number; retryAfter: number }> {
  let ready = tableReady.get(db);
  if (!ready) {
    ready = db.query(RATE_LIMIT_TABLE_SQL).then(() => undefined);
    tableReady.set(db, ready);
    ready.catch(() => tableReady.delete(db));
  }
  await ready;
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const res = await db.query(
    `INSERT INTO lk_rate_limits (key, window_start, hits, expires_at) VALUES ($1, $2, 1, $3)
     ON CONFLICT (key, window_start) DO UPDATE SET hits = lk_rate_limits.hits + 1 RETURNING hits`,
    [key, windowStart, windowStart + windowMs]
  );
  // housekeeping, ~1 call in 200: drop windows that ended
  if (Math.random() < 0.005) db.query("DELETE FROM lk_rate_limits WHERE expires_at < $1", [now - 60_000]).catch(() => {});
  return { hits: Number(res.rows[0]?.hits) || 1, retryAfter: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)) };
}

/** Postgres-backed check for `name`+IP. Returns a 429 response, or null (also null when the DB is unavailable: fail open). */
async function dbRateLimit(req: HeaderReq, name: string, max: number, windowMs: number, extraKey: string): Promise<NextResponse | null> {
  try {
    const { getDbPool } = await import("./db");
    const pool = getDbPool();
    if (!pool) return null;
    const { hits, retryAfter } = await dbWindowHit(pool, sharedId(name, req, extraKey), windowMs);
    return hits > max ? tooMany(retryAfter) : null;
  } catch {
    return null;
  }
}

/** In-memory limit first (cheap), then the shared Postgres window when RATE_LIMIT_STORE=postgres. */
export async function rateLimitDistributed(req: HeaderReq, name: string, max: number, windowMs: number, extraKey = ""): Promise<NextResponse | null> {
  const local = rateLimit(req, name, max, windowMs, extraKey);
  if (local) return local;
  return dbStoreOn() ? dbRateLimit(req, name, max, windowMs, extraKey) : null;
}

export async function resetRateLimitShared(req: HeaderReq, name: string, extraKey = ""): Promise<void> {
  resetRateLimit(req, name, extraKey);
  try {
    if (dbStoreOn()) {
      const { getDbPool } = await import("./db");
      await getDbPool()?.query("DELETE FROM lk_rate_limits WHERE key = $1", [sharedId(name, req, extraKey)]);
      return;
    }
    const { kvDelete } = await import("./kv-store");
    await kvDelete(SHARED, sharedId(name, req, extraKey));
  } catch {}
}
