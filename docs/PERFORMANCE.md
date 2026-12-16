# Performance and scaling (LK Honey Products)

Goal: stay fast and correct on sale days and WhatsApp-broadcast spikes (hundreds of visitors landing within a minute, a few orders per second).
No capacity number below is measured yet: see "Expected capacity" and run the load test (`npm run load`) on the real host before go-live.

## What was done

| Area | Change | Where |
|---|---|---|
| DB pool | Sized by env (`PG_POOL_MAX`, default 3 on Vercel / 10 elsewhere), idle timeout, connect timeout (fail fast: 8 s), client `query_timeout` (20 s), server `statement_timeout` (15 s) and `idle_in_transaction_session_timeout` (30 s), TCP keepalive, connection recycling (`PG_MAX_USES`), `application_name`. | `src/lib/db.ts` `poolOptionsFor` |
| Pooler safe | Transaction pooler (Supabase port 6543 / `?pgbouncer=true`, or `PG_POOLER=transaction`) is detected: no server-side startup parameters are sent (PgBouncer rejects them), no named prepared statements are used anywhere (`pg` only prepares when a query has a `name`; none do), the client-side timeout still applies. Transactions (`withTransaction`, stock `FOR UPDATE`) stay on one connection, which transaction mode allows. | `db.ts` |
| Pool exhaustion | `isDbBusyError()` recognises connect timeouts / "too many clients"; `/api/quote` and `/api/products` answer `503` with `Retry-After: 3` and a friendly message instead of a generic 500. Cached reads serve the last good value (up to 5 min old) when the DB is failing. `poolStats()` exposes total/idle/waiting. | `db.ts`, routes |
| Cold-start migrations | The runtime schema upgrade first runs a cheap probe and skips the `ALTER TABLE`s (which take an ACCESS EXCLUSIVE lock even when they change nothing) when the schema is already current; `lock_timeout 5s`; retried every 30 s after a failure instead of never. `DB_SKIP_RUNTIME_MIGRATIONS=1` skips it entirely after `npm run db:setup`. | `db.ts` |
| Indexes | Added for the actual queries (see below). Idempotent, in `db/schema.sql`. | `db/schema.sql` |
| Read cache | Catalogue (15 s TTL), categories (30 s), store settings (30 s): in-process, single-flight (a burst of misses = ONE query), cloned on read, stale-on-error. One query serves list, detail-by-id and detail-by-slug. | `src/lib/cache.ts`, stores |
| Invalidation | Every write function drops the cache immediately and calls `revalidateTag` / `revalidatePath` (no-op outside Next): product add/update/delete, stock decrement/restock (coalesced), category add/update/delete, settings update, JSON-mode saves. A load that started before a write cannot re-fill the cache with old data. Admin screens read with `{ fresh: true }` (always current, correct `updatedAt` for the editor's conflict check). | stores, `/api/products`, `/api/categories`, `/api/settings` |
| HTTP caching | Public GETs (`/api/products`, `/api/categories`, `/api/settings`) send `s-maxage` + `stale-while-revalidate` ONLY when the request has no admin/customer session cookie; logged-in requests get `private, no-store`; `Vary: Cookie`. `/api/quote` is `no-store`. Nothing per-user, order, customer, cart or admin is cacheable. | `src/lib/http-cache.ts` |
| Images / headers | `next/image` optimisation re-enabled (AVIF/WebP, device sizes, 30-day optimiser cache; `IMAGES_UNOPTIMIZED=1` to turn it off), gzip compression, security headers (nosniff, frame, referrer, permissions, HSTS), `poweredByHeader` off, `/brand/*` cached 1 day. | `next.config.mjs` |
| Rate limiting | Still in-memory per process by default. New optional shared limiter in Postgres: `RATE_LIMIT_STORE=postgres` (atomic fixed window in `lk_rate_limits`, no Redis/Upstash). Used by `rateLimitShared` (logins) and the new `rateLimitDistributed`. | `src/lib/rate-limit.ts` |
| Load test | autocannon, per-phase and mixed, exact p50/p95/p99. | `tests/load/run.mjs` |

### Indexes added (all `CREATE INDEX IF NOT EXISTS`)

| Index | Query it serves |
|---|---|
| `products(LOWER(slug))`, `products(status, sort_order)` | product detail by slug, storefront list |
| `customers(LOWER(TRIM(email)))`, `customers(RIGHT(REGEXP_REPLACE(phone..),10))` | login / lookup by email or phone (`customers-store.ts`) |
| `orders(UPPER(id))` | order tracking |
| `orders(LOWER(TRIM(customer_email)))`, `orders(RIGHT(REGEXP_REPLACE(customer_phone..),10))` | last-address lookup, order lookups |
| `orders(customer_id, created_at DESC)` | "my orders" |
| `orders(created_at DESC) WHERE needs_review` | review queue |
| `coupons(UPPER(code))` | coupon validate / redeem |
| `reviews(status, created_at DESC)`, `reviews(product_id)` | approved reviews, moderation |
| `lk_kv(collection, (data->>'status'))`, `lk_kv(collection, updated_at DESC)` | automation queue claims and listings (`kvClaim`) |
| already present | `orders.razorpay_order_id` (unique), `orders.idempotency_key` (unique), `orders(order_status)`, `orders(created_at)`, `orders(customer_id)`, `order_items(order_id)`, `lk_kv(collection,id)` PK, `coupon_redemptions(...)` |

Expression indexes only help when the query uses the same expression, so they were checked with `EXPLAIN` (phone, order id and coupon code use the new indexes). `getProductBySlugFromDb` now runs from the cached list, so the product table is read about once per 15 s per instance regardless of traffic.

On a large live database create the indexes outside the schema transaction with `CREATE INDEX CONCURRENTLY` to avoid a write lock. At LK's current size (a few hundred rows) the plain statements finish instantly.

## Storefront pages: what is needed for static / ISR (not done here: pages are owned by the storefront agent)

All of `/` (`src/app/page.tsx`), `/shop`, `/product/[slug]` declare `export const dynamic = "force-dynamic"`, so every visit renders on the server and hits the (now cached) stores. They contain no `cookies()` / `headers()` use, so they can be ISR:

1. `src/app/page.tsx`, `src/app/product/[slug]/page.tsx`, `src/app/category/[slug]/page.tsx`, `src/app/category/page.tsx`: replace `export const dynamic = "force-dynamic"` with `export const revalidate = 60`. For the product page also `export const dynamicParams = true` and `export async function generateStaticParams() { return []; }` (pages build on first visit, then are served from cache).
2. `src/app/shop/page.tsx`: reading `searchParams` makes the page dynamic. Remove the `searchParams` prop and let `CatalogBrowser` read the query string on the client (`useSearchParams`, wrapped in `<Suspense>`), then use `export const revalidate = 60`.
3. After admin changes to reviews (approve / hide) and site images, call `invalidateAndRevalidate("products")` from `@/lib/cache` (those pages render reviews and `home_*` images, which my stores do not own). Without it those changes show up within the 60 s `revalidate`.
4. Product / category / settings writes already call `revalidatePath` for `/`, `/shop`, `/category`, `/product/[slug]`, `/sitemap.xml`, so ISR pages update within one visit of a change.

Expected effect: a product page is served as pre-rendered HTML (milliseconds, CDN-cacheable) instead of one catalogue query plus a server render per visit.

## Expected capacity (reasoning, not measurements)

Uncached request path before: every page view and every `/api/quote` ran `SELECT * FROM products` (and settings via the kv table), so DB round trips scaled 1:1 with traffic and a pool of 3 to 10 connections became the ceiling (about 10 connections x ~100-200 queries/s each, minus contention: roughly 300-1,000 page views/s at best, far less with a Supabase pooler adding latency, and a slow query queues everything behind it).

Now:
- Catalogue, categories and settings reads cost no DB round trip on a cache hit (one load per instance per TTL, even with 1,000 simultaneous misses). A page view is CPU only (React render). With ISR it is not even that.
- Remaining DB work per order: create order, row-locked stock decrement, coupon redemption, customer upsert: a handful of small indexed statements in short transactions. With `PG_POOL_MAX=10` and ~15 ms transactions that is on the order of 100+ orders/s per instance, far above LK's realistic peak (a broadcast to a few thousand contacts converts at a few percent over minutes).
- The real limits are then: (a) CPU of the Node server for SSR (about 100-300 pages/s per vCPU for this page weight is typical for Next 15; ISR / CDN removes this), (b) the payment provider and WhatsApp API rate limits, (c) the Postgres connection limit (Supabase free tier direct: 60, pooler: more).

Treat the numbers above as hypotheses. Measure with `npm run load` (below) and record the result in this file.

## Recommended hosting

**Option A (recommended for spikes): Vercel + Supabase pooled connection**
- Vercel serves ISR pages and static assets from its CDN: spikes cost almost nothing and scale automatically. API routes run as serverless functions.
- Use the Supabase **transaction pooler** string (port 6543, `?pgbouncer=true`) as `DATABASE_URL`. Keep `PG_POOL_MAX=1` to `3` per function instance (default 3 on Vercel), so 100 concurrent instances = at most 300 pooler connections, not 300 Postgres connections.
- Caveats: in-process caches and the in-memory rate limiter are per instance (cold instances each load once; set `RATE_LIMIT_STORE=postgres`); the automation worker needs the cron route (`/api/cron/*` via Vercel Cron) because there is no long-lived process; uploads on serverless need DB storage (`lk_uploads`) as the engine already does.
- Region: pick the Supabase region and Vercel function region together (Mumbai `ap-south-1` / `bom1`) so each query is a few ms, not 200 ms.

**Option B: VPS (Hostinger VPS or similar) with PM2 + Nginx, `next start`**
- Fixed cost, a persistent process (the automation ticker, caches and in-memory limiter all behave), local disk. Run `pm2 start npm --name lk -- start -i 2` (cluster 2 on a 2 vCPU box) with `PG_POOL_MAX=10` per process, and Nginx in front with gzip/brotli, `proxy_cache` for `/_next/static` and `/_next/image`, and `TRUST_X_REAL_IP=1`.
- Add Cloudflare in front (free) for the CDN, TLS and DDoS protection; set `TRUST_CF=1` only if the origin accepts only Cloudflare.
- With 2 PM2 workers the in-memory rate limiter is per worker: set `RATE_LIMIT_STORE=postgres`.
- Direct Postgres (no pooler) is fine here: 2 workers x 10 = 20 connections.

**Option C: cPanel / Passenger via `server.js`**: works, one process, limited memory. Keep `PG_POOL_MAX` at 5 or less, `IMAGES_UNOPTIMIZED=1` if the host cannot run `sharp`, and rely on Cloudflare for caching. Not recommended for broadcast spikes.

## Environment variables added

| Variable | Default | Meaning |
|---|---|---|
| `PG_POOL_MAX` | 3 on Vercel, else 10 | max connections per process |
| `PG_IDLE_TIMEOUT_MS` | 10000 / 30000 | close idle connections |
| `PG_CONNECT_TIMEOUT_MS` | 8000 | max wait for a free connection before failing (-> 503 on quote/products) |
| `PG_STATEMENT_TIMEOUT_MS` | 15000 | server-side per-statement limit; 0 = off. Not sent through a transaction pooler unless set explicitly |
| `PG_QUERY_TIMEOUT_MS` | 20000 | client-side limit (works through any pooler); 0 = off |
| `PG_IDLE_IN_TX_TIMEOUT_MS` | 30000 | kills transactions left open (direct connections only) |
| `PG_MAX_USES` | 7500 | recycle a connection after N queries |
| `PG_POOLER` | auto | `transaction` / `session` / `direct` to override detection |
| `DB_SKIP_RUNTIME_MIGRATIONS` | unset | `1` after `npm run db:setup` to skip the cold-start schema check |
| `CACHE_TTL_SECONDS` | unset | `0` disables the in-process cache; a number caps the default TTLs (max 4x the default) |
| `RATE_LIMIT_STORE` | unset (= `postgres` automatically when a database is set on Vercel / Netlify / PM2 cluster / `MULTI_INSTANCE=1`, else per process) | `postgres` = shared atomic limiter for login, create-order, place-order, reorder, cart-capture; `memory` = force per process |
| `IMAGES_UNOPTIMIZED` | unset | `1` serves images as-is |

## Load test

```
npm run build && PORT=3000 npm start          # production build, never `next dev`
BASE_URL=http://localhost:3000 DURATION=20 CONNECTIONS=50 npm run load
```

Phases: `home`, `shop`, `product`, `api-products`, `quote` (POST), then `mix` (25% home, 20% shop, 30% product, 15% products API, 10% quote). Prints req/s, p50/p95/p99/max, connection errors, timeouts and non-2xx broken out by status. Exit code 1 when the error rate exceeds `MAX_ERROR_RATE` (default 1%) or p95 exceeds `P95_BUDGET_MS`. Options: `PHASES=product,mix`, `PRODUCT_SLUG`, `JSON_OUT=result.json`, `SPOOF_IP=0` (to test the quote rate limiter itself: it allows 120 quotes / 10 min / IP).
Run it from a different machine than the server for honest numbers, against a copy of production data, with `DATABASE_URL` pointing at the same kind of Postgres you will use live. Never point it at the live shop during business hours and never at the Razorpay live keys (it does not create orders).

## Go-live checklist for scale

- [ ] `npm run build` passes; run `npm start` (not dev) and `npm run load`: error rate under 1% and p95 under 500 ms for pages at 50 connections; record the numbers here.
- [ ] `DATABASE_URL` set; Supabase: transaction pooler string (6543) on Vercel, direct or session string on a VPS. `npm run db:setup` applied (creates the new indexes and `lk_rate_limits`).
- [ ] `PG_POOL_MAX` x number of instances is below the database/pooler connection limit (leave 20% headroom for admin tools and cron).
- [ ] `DB_SKIP_RUNTIME_MIGRATIONS=1` once `db:setup` has run on the live DB.
- [ ] Multi-instance (Vercel, PM2 cluster, more than one VPS): `RATE_LIMIT_STORE=postgres`; consider an edge limit (Cloudflare rules / Vercel Firewall) on `/api/quote`, `/api/create-order`, `/api/customers/login`.
- [ ] Trusted client-IP header configured for the host (`VERCEL`, `TRUST_CF=1`, or `TRUST_X_REAL_IP=1`, `TRUSTED_PROXY_HOPS`): without it all visitors can share one rate-limit bucket.
- [ ] Storefront pages switched to ISR (section above); verify `x-nextjs-cache: HIT` on `/` and a product page.
- [ ] Product photos: real files uploaded, `next/image` working on the host (`sharp` present), or `IMAGES_UNOPTIMIZED=1` with an external image CDN.
- [ ] CDN in front (Vercel or Cloudflare). Check `/api/products` returns `s-maxage` for an anonymous request and `private, no-store` with an admin cookie.
- [ ] Razorpay: webhook configured and live keys set; checkout is not part of the load test, so test one real payment separately.
- [ ] Alerts: Postgres connections / slow queries (Supabase dashboard), 5xx rate, function timeouts. Watch the `[cache]` and `[db]` console lines for "serving stale value" and "query timeout".
- [ ] Before a planned broadcast: warm the site (open `/`, `/shop` and each product once), check the DB is not paused (Supabase free tier pauses after inactivity), and stagger the WhatsApp send in batches (the broadcast sender already throttles).

## Known limits and follow-ups

- Cross-instance freshness: another instance sees a product/settings change after its TTL (15 to 30 s); price and stock at payment are still checked by the transactional stock decrement, but the *price* shown by `/api/quote` / used by create-order comes from the cached catalogue. If a price change must apply instantly everywhere, have `priceCart` call `getProductsFromDb("published", { fresh: true })` on the create-order path (not done: `src/lib/pricing.ts` is not owned by this task).
- `src/lib/order-service.ts` calls `decrementStockWithClient` inside its own transaction; the cache is invalidated there immediately and again 1.5 s later to cover the commit.
- Admin product list/edit currently call `/api/products` with no admin-only parameter: with `Vary: Cookie` and the admin cookie they get `private, no-store`, but a CDN that ignores `Vary` could serve an admin the cached public list. Safest fix: admin pages call `/api/products?scope=admin` (any distinct URL) so the shared-cache key differs.
- `kvList(collection)` loads a whole collection (e.g. the automation queue); it will need pagination / a status filter if collections reach tens of thousands of rows.
- Category/blog by-slug reads and the reviews/site-images reads used by the home page are not cached by this task.
