/**
 * Small in-process read cache for hot, rarely-changing data (catalogue, categories, public settings).
 *
 *  - TTL per entry (env CACHE_TTL_SECONDS scales the defaults; 0 turns the cache off).
 *  - Single flight: concurrent misses for one key share ONE loader call (protects the DB on a traffic spike).
 *  - Tag invalidation: a write calls invalidate("products") and every key of that tag is dropped. A load that
 *    started BEFORE the invalidation never repopulates the cache (generation check), so a stale read cannot
 *    survive a write in this process.
 *  - Stale-on-error: when the loader fails (pool exhausted, DB restart) an expired entry up to STALE_MAX_MS old
 *    is served instead of an error.
 *  - Values are cloned on the way out, so a caller that mutates a result cannot corrupt the cache.
 *
 * Scope: per server process. Other instances see a change after their TTL (default 15 s; admin reads bypass the cache).
 * Next.js ISR / Data Cache is invalidated separately with revalidateStorefront().
 */

export type CacheTag = "products" | "categories" | "settings";

const STALE_MAX_MS = 5 * 60_000;
const MAX_KEYS = 500;

interface Entry {
  value: unknown;
  expires: number;
  tag: CacheTag;
}

const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
const generation: Record<CacheTag, number> = { products: 0, categories: 0, settings: 0 };

/** Seconds multiplier/override. CACHE_TTL_SECONDS=0 disables caching; unset keeps each call's default. */
function ttlMsFor(defaultSeconds: number): number {
  const raw = process.env.CACHE_TTL_SECONDS;
  if (raw === undefined || raw === "") return defaultSeconds * 1000;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return defaultSeconds * 1000;
  return n === 0 ? 0 : Math.min(n, defaultSeconds * 4) * 1000;
}

const clone = <T>(v: T): T => (v === undefined || v === null || typeof v !== "object" ? v : structuredClone(v));

export interface CachedOptions {
  /** Default TTL in seconds when CACHE_TTL_SECONDS is unset. */
  ttlSeconds: number;
  /** Skip the cache entirely for this call (admin reads, money paths). The fresh value is not stored either. */
  fresh?: boolean;
}

/** Returns the cached value for `tag:key` or runs `loader` once (shared by all concurrent callers). */
export async function cached<T>(tag: CacheTag, key: string, opts: CachedOptions, loader: () => Promise<T>): Promise<T> {
  const ttl = ttlMsFor(opts.ttlSeconds);
  if (opts.fresh || ttl === 0) return loader();

  const k = `${tag}:${key}`;
  const now = Date.now();
  const hit = store.get(k);
  if (hit && hit.expires > now) return clone(hit.value as T);

  let p = inflight.get(k) as Promise<T> | undefined;
  if (!p) {
    const gen = generation[tag];
    p = loader()
      .then((value) => {
        if (generation[tag] === gen) {
          if (store.size >= MAX_KEYS) evict(now);
          store.set(k, { value, expires: Date.now() + ttl, tag });
        }
        return value;
      })
      .finally(() => {
        // Only remove OUR entry: invalidate() may already have replaced it with a newer load for the same key.
        if (inflight.get(k) === p) inflight.delete(k);
      });
    inflight.set(k, p);
  }
  try {
    return clone(await p);
  } catch (err) {
    if (hit && now - hit.expires < STALE_MAX_MS) {
      console.error(`[cache] ${k}: load failed, serving stale value:`, (err as Error)?.message);
      return clone(hit.value as T);
    }
    throw err;
  }
}

function evict(now: number) {
  for (const [k, e] of Array.from(store.entries())) if (now - e.expires > STALE_MAX_MS) store.delete(k);
  if (store.size >= MAX_KEYS) store.clear();
}

/** Drops every cached value of the given tags (call after any write that changes what readers see). */
export function invalidate(...tags: CacheTag[]): void {
  for (const tag of tags) {
    generation[tag]++;
    for (const [k, e] of Array.from(store.entries())) if (e.tag === tag) store.delete(k);
    for (const k of Array.from(inflight.keys())) if (k.startsWith(`${tag}:`)) inflight.delete(k);
  }
}

/** Test/diagnostic helper. */
export function cacheStats() {
  return { keys: store.size, inflight: inflight.size, generation: { ...generation } };
}

/* ------------------------------------------------------------------ Next.js */

const PATHS: Record<CacheTag, string[]> = {
  products: ["/", "/shop", "/sitemap.xml"],
  categories: ["/", "/shop", "/category", "/sitemap.xml"],
  settings: ["/"],
};

/**
 * Tells Next.js (ISR pages + Data Cache) that storefront data changed. Best effort: outside a Next request
 * (tests, scripts, cron) it silently does nothing. Safe to call on every write; ISR regenerates lazily on the
 * next visit, so this does not cause a rebuild storm.
 */
export function revalidateStorefront(...tags: CacheTag[]): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nc = require("next/cache") as typeof import("next/cache");
    const paths = new Set<string>();
    for (const t of tags) {
      try {
        nc.revalidateTag(t);
      } catch {}
      PATHS[t].forEach((p) => paths.add(p));
    }
    for (const p of Array.from(paths)) {
      try {
        nc.revalidatePath(p);
      } catch {}
    }
    if (tags.includes("products")) {
      try {
        nc.revalidatePath("/product/[slug]", "page");
        nc.revalidatePath("/category/[slug]", "page");
      } catch {}
    }
  } catch {
    // next/cache unavailable (plain node): nothing to do
  }
}

/** invalidate() + revalidateStorefront() in one call: use after every catalogue / settings write. */
export function invalidateAndRevalidate(...tags: CacheTag[]): void {
  invalidate(...tags);
  revalidateStorefront(...tags);
}

let stockTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * Stock changes on every order. The local cache is dropped immediately AND again ~1.5 s later (a caller inside a
 * transaction has not committed yet when it calls this, so a read in between could re-cache the old numbers).
 * The Next.js revalidation is coalesced to at most once per `windowMs` so a burst of orders cannot cause a
 * regeneration storm. Pass windowMs = 0 after a committed write to skip the delayed pass.
 */
export function onStockChanged(windowMs = 5000): void {
  invalidate("products", "categories");
  if (windowMs === 0) {
    revalidateCoalesced(5000);
    return;
  }
  const t = setTimeout(() => invalidate("products", "categories"), 1500);
  (t as any)?.unref?.();
  revalidateCoalesced(windowMs);
}

function revalidateCoalesced(windowMs: number) {
  if (stockTimer) return;
  stockTimer = setTimeout(() => {
    stockTimer = null;
    revalidateStorefront("products");
  }, windowMs);
  (stockTimer as any)?.unref?.();
}
