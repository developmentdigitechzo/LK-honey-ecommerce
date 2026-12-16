# Project audit: previous commerce engine (Zuhi Hijabs, ex Ilai Organics)

Scope: read-only audit of the PRISTINE copy at `/tmp/claude-0/s/516389724378/scratchpad/zuhi` (referred to below as `zuhi/`). Paths are relative to that copy unless noted. Baseline verified: `tsc --noEmit` passes, `next build` (Next 15.5.27) succeeds (re-run during this audit; output in the scratchpad).
Audience: LK Honey build team (Digitechzo). Findings marked **[C]** Critical, **[H]** High, **[M]** Medium, **[L]** Low.

## 1. Structure

| Area | Contents |
|---|---|
| `src/app` | App Router: 47 pages (26 under `/admin`), 68 route handlers under `src/app/api`, `layout.tsx`, `globals.css`, `sitemap.ts`, `robots.ts`, `manifest.ts`, self-hosted woff2 fonts |
| `src/lib` | 68 modules: stores (pg + JSON fallback), pricing, order service, auth/session, automations, WhatsApp, loyalty, AI helpers |
| `src/components` | `home/` (19), `shop/` (6), `common/` (7), `admin/` (5), `zuhi/` (9), `ai/` (6), `checkout/` (1) |
| `src/context` | `CartContext.tsx` (516 lines, localStorage cart), `AdminAuthContext.tsx` |
| `src/data` | Seed/fallback JSON (products, categories, coupons, customers, reviews, settings) and `kv/*.json`; `admin-credentials.json` |
| SQL | `supabase_schema.sql`, `cpanel_zuhi_hijabs_schema.sql`, `fix_cpanel_data.sql`, `migrations/*.sql` (4 hijab product/limit migrations), `scripts/generate_schema.js` |
| Hosting glue | `server.js` + `app.js` (cPanel/Passenger custom server, also chmods `.next`/`public`), `netlify.toml` (preview, noindex), `.github/workflows/deploy.yml` (SFTP to cPanel, manual, gated on one GitHub actor), `package.json` `zip` script is PowerShell-only |
| Docs | `ZUHI_HANDOVER.md` (271 lines, phases 1-3), `WHATSAPP_AUTOMATIONS_CHECKLIST.md` |

Size: 290 source files under `src`, about 65k lines (incl. data). Largest files: `CheckoutClient.tsx` 1693, `admin/products/new/page.tsx` 1579, `AccountClient.tsx` 1391, `admin/subscribers` 1320, `admin/orders` 1313, `ShopClient.tsx` 1245, `products-store.ts` 1116, `admin/combos` 1115. Large single-file admin pages are the main maintainability cost.

## 2. Stack and versions

Next.js `^15.1` (resolved 15.5.27), React 19, TypeScript 5.7, Tailwind CSS 3.4 (+ PostCSS/autoprefixer), `pg` 8, `razorpay` 2.9, `nodemailer` 10, `web-push` 4, `lucide-react` 0.468, `clsx`, `tailwind-merge`. No test runner, no linter config beyond `next lint`, no ORM, no state library. Fonts self-hosted (Playfair Display, Inter, Dancing Script). Node 20/22 expected.

## 3. Data layer

- `src/lib/db.ts`: lazy singleton `pg.Pool`. URL from `DATABASE_URL | POSTGRES_URL | SUPABASE_DB_URL`, else discrete `DB_*`. SSL with `rejectUnauthorized:false` when Supabase/`DB_SSL`/`VERCEL` (db.ts:20-27) **[M]** (no certificate verification). Pool max 3 on Vercel, 10 elsewhere. `queryDb()` swallows errors and returns `[]` (db.ts:81-91) **[M]**: a DB outage looks like "empty catalogue", not an error.
- **Dual-write/fallback pattern**: every store (`products-store`, `orders-store`, `customers-store`, `coupons-store`, `categories-store`, `reviews-store`, ...) tries Postgres first and falls back to a JSON file under `src/data/` (reads and writes with `fs`). Tables are mostly created lazily with `CREATE TABLE IF NOT EXISTS` inside the stores, plus the two SQL schema files; the two sources can drift.
- **Tables**: `products`, `categories`, `orders`, `order_items`, `customers`, `coupons`, `reviews`, `contact_messages`, `subscribers`, `store_settings`, `shipping_settings`, `site_images`, `spotlight_product`, `product_combos`, `bundles`, `everyday_needs(+_settings)`, `email_campaigns`, `admin_credentials`, `admin_users`, plus `zuhi_kv` (generic JSONB document store) and `zuhi_uploads` (BYTEA images).
- **`zuhi_kv`** (`src/lib/kv-store.ts`): `(collection,id,data JSONB)`; holds pending checkouts, WhatsApp queue/templates/rules/contacts, popups, announcements, blog, audit log, loyalty, team. `kvClaim` is an atomic status flip (good). `kvPutMany` loops single upserts (not transactional).
- **Fallback on serverless is NOT durable [H]**: on Vercel/Netlify the filesystem is read-only/ephemeral and every request can hit a different instance. Consequences found in code: `password-resets.ts` stores reset tokens only in `src/data/password-resets.json` (so on serverless `save()` fails silently and reset links never validate, password-resets.ts:2-3, 101-108); `session.ts` secret file (see 4); `saveCredentialsToFile` returns false; `upload/route.ts` skips disk when `VERCEL`; `instrumentation-node.ts` uses `setInterval` (a long-lived worker that does not exist on serverless). The code works correctly only with a Postgres `DATABASE_URL` configured. Without it on serverless, data silently vanishes.
- Catalogue model: `Product` has `variants[]` (`size, price, mrp, stock, maxOrderQuantity, sku, imageIndex, color, shades`), `priceTiers` (bulk), `hsnCode`, `inStock`, `status`. Per-size price and stock already exist; "500 g / 1 kg" fits `variants[].size`. Variants live inside a JSON column, not a table.
- `src/data/products.ts` is dead (old ghee/milk data, not imported; flagged in the handover itself).

## 4. Authentication and authorization

**Admin**
- Single super-admin credential row in `admin_credentials` (or `src/data/admin-credentials.json`), scrypt-hashed (`password.ts`, 16-byte salt, N default). Team members (`team.ts`, kv) have roles `super_admin | manager | staff`.
- Session = HMAC-SHA256 signed JSON cookie (`session.ts`), httpOnly, `sameSite=lax`, `secure` in production, 12 h admin / 30 d customer TTL. No server-side session table, so **no revocation**: changing the admin password or removing a team member does not invalidate existing cookies **[M]**.
- `src/middleware.ts` (runtime nodejs) is a deny-by-default gate for `/admin/*` pages and `/api/*`, with explicit `PUBLIC_GET/POST/PUT` allow-lists (middleware.ts:17-79) and per-role section rules (`permissions.ts`). This design is sound and worth keeping. Roles map to sections: staff cannot reach settings/marketing; manager cannot reach settings/team.
- Admin login rate limit 5/15 min per IP (`api/admin/login/route.ts:21`), but see rate limiting below.

**Customer**: email/phone + password (min 6 characters, `api/customers/route.ts:104` **[L]**), sign-up auto-logs in, Google OAuth (`api/auth/google`, `api/auth/callback/google`), password reset by emailed one-hour token (SHA-256 stored hash, single use; storage not durable on serverless, see 3), cart sync (`api/customers/cart`). Guests can check out; a CRM record is auto-created.

**Google OAuth [M]**: no `state` parameter and no PKCE (auth/google/route.ts:33-40), so login CSRF is possible; the callback does check `email_verified` (callback route ~line 68). The redirect URI is derived from `x-forwarded-host`/`host` (route.ts:5-14) rather than a fixed `APP_URL`; Google only accepts pre-registered URIs, which limits the impact, but a fixed base URL is safer.

## 5. Cart, checkout and Razorpay flow

Flow: `CartContext` (localStorage) -> `CheckoutClient` -> `POST /api/create-order` -> Razorpay Checkout -> browser calls `POST /api/orders {razorpay}` and Razorpay calls `POST /api/razorpay-webhook`; both converge in `finalizeOnlineOrder` (`order-service.ts`). COD goes `POST /api/orders` directly. `POST /api/verify-payment` is a standalone signature check that nothing depends on (redundant).

What is done well:
- Prices, delivery fee, discount and total are always recomputed server-side from DB data (`pricing.ts: priceCart`); the browser sends only id, quantity, size. `expectedTotal` mismatch returns 409 (create-order:41-52).
- Razorpay order is created from the server total (create-order:54-71); the full priced checkout is saved server-side (`pending-checkouts.ts`, kv) and the order is built from that, never from browser data.
- Signature checks use constant-time HMAC compare: payment signature (`razorpay.ts:15-31`) and webhook signature over the raw body (`razorpay-webhook/route.ts:175-183`); webhook returns 503 when the secret is unset and 500 on processing errors so Razorpay retries.
- Quantity caps (50 lines, 50 qty), per-variant `maxOrderQuantity`, coupon validated in `priceCart` via `validateCouponInDb` (min order, expiry, category scope, max discount) so the browser cannot choose a discount.

Concrete risks:
1. **[H] Idempotency is only in-process.** `finalizeOnlineOrder` dedupes the browser callback and the webhook with a module-level `Map` (`order-service.ts:309`). On serverless or a multi-process host the two calls run in different processes. The second guard (`pending.orderId`, order-service.ts:327-329) is a read-then-write on the kv row with no lock, and the third (scan all orders for a `notes` marker, order-service.ts:331-337) is O(n) and also racy. Two simultaneous callbacks can create two orders and decrement stock twice. Fix: atomic claim with `kvClaim` (pending -> processing) or a unique constraint on `razorpay_order_id`/`payment_id` in `orders`.
2. **[H] Stock is not atomic and not reserved.** Availability is checked in `resolveLines` (pricing.ts:82-88) and decremented later in `createOrderFromPriced` (order-service.ts:235-238) using a read-modify-write of the `variants` JSON (`products-store.ts:844-880`) with `Math.max(0, ...)`. Two buyers can pass the check and both pay for the last unit (overselling is silently clamped, no refund path). Online orders decrement only after payment succeeds. Fix: `UPDATE ... WHERE stock >= qty` in a transaction (or a `variants` table), and refund/flag when it fails.
3. **[H] Coupons have no usage limits.** The `Coupon` model (`coupons-store.ts:5-17`) has no `usageLimit`, per-customer limit or `usedCount`; an active code like a public coupon can be reused unlimited times by anyone. Only personal `ZP-`/`REF-` codes are tracked (`loyalty.ts`). Needed before running any real offer.
4. **[M] No payment amount cross-check at finalize.** `finalizeOnlineOrder` trusts the pending row and the signed order id; it does not compare the webhook `payment.amount` with `pending.total*100` or check `payment.status`. Razorpay enforces the order amount, so practical risk is low, but add the assertion and handle `payment.failed`/`order.paid` consistently.
5. **[M] COD is accepted by the server regardless of policy.** `POST /api/orders` accepts `"Cash on Delivery"` (orders/route.ts:110-117) while the UI copy says prepaid only (`CheckoutClient.tsx:1103`). The client has not decided online-only vs COD, so this needs a server-side config flag. COD orders also bypass any phone/address verification beyond the format check.
6. **[M] Abandoned pending checkouts and personal-coupon holds** are cleaned probabilistically (5% of calls, pending-checkouts.ts:461-469) and `kvList` scans the collection; fine at LK scale, wasteful later.
7. **[L] `payment_pending` WhatsApp reminder** fires on order creation before payment (create-order:88); depends on the automation worker (see 8).
8. **[L] Order lookups load every order** (`orders/route.ts:37-42` filters in memory for `?mine=1`; `getOrdersFromDb()` used for dedupe). OK for hundreds, not thousands.
9. No guest order-tracking endpoint exists (tracking requires a customer login). LK requires "order confirmation and tracking" for guests, so a signed-link/phone+order-id lookup must be added.

## 6. Orders and status

`Order.status`: `Processing | Shipped | Delivered | Cancelled`; `paymentStatus`: `Pending | Paid | Failed`; fields for `trackingId` and `trackingCourier`. Status updates (`PUT /api/orders`) validate against a whitelist (orders/route.ts:163-166), fire Shipped/Delivered WhatsApp events only on actual change, cancel restocks and reverses loyalty (async, errors swallowed `.catch(()=>{})`, order/stock state can diverge silently). `DELETE /api/orders` hard-deletes (no audit entry written in the handler **[L]**). LK needs the vocabulary New/Packed/Shipped/Delivered (+Cancelled): requires adding `Packed` and mapping `Processing` -> `New`.

## 7. Admin modules (26 pages)

dashboard, products (list/new/edit with variants + shades), categories, combos, bundles, everyday-needs, spotlight, top-collection, banners, orders, customers, reviews, messages (contact inbox), subscribers, popups & announcements, blog (rich editor), whatsapp & automations, loyalty (Zuhi Petals), copilot, settings (store info, SMTP, shipping tiers, admin password), team, audit log. About 60% are previous-brand specific (see matrix). Mobile admin shell has a bottom tab bar. Role gating is enforced in middleware, not only in UI.

## 8. Automations, WhatsApp, push

- `automations.ts` (729 lines): event -> queue (`wa_queue`) -> `runQueue` worker. 19+ rules (welcome, abandoned cart, browse nudge, review ask, win-back, back-in-stock, price drop, ...), consent-only, quiet hours, 2 marketing messages/week cap, retries, `kvClaim` to avoid double send.
- Worker is a `setInterval` in `instrumentation-node.ts` (every minute) plus `/api/cron/whatsapp`. **[H on Vercel]**: no persistent process, so the ticker never runs; a Vercel Cron or external pinger is mandatory. The cron endpoint accepts the secret in the query string (`api/cron/whatsapp/route.ts:22`) **[L]** (ends up in access logs); prefer header only.
- `whatsapp.ts`: two providers: Digitechzo gateway (plain text, no Meta approval) or Meta Cloud API; `WHATSAPP_DRY_RUN`. Inbound webhooks verify signatures (`verifyWhatsAppSignature`, `verifyDigitechzoSignature`). 21 templates in `wa-templates.ts` are hijab/Petals specific.
- Web push (`push.ts`, VAPID), broadcasts (`broadcasts.ts`), Zuhi Petals loyalty (`loyalty.ts` 472 lines), AI WhatsApp reply bot (`ai-bot.ts`), chat assistant (`api/chat`, `zuhi-brain.ts`, Anthropic/Gemini/OpenAI keys optional). None of this is in the LK brief; the brief wants only email + WhatsApp order confirmation and a WhatsApp floating button.
- Order email: `order-email.ts` + `mailer.ts` (SMTP from store settings or env). SMTP password is stored in plain text in `store_settings` / `store-settings.json` **[M]**.

## 9. SEO

Present: per-page metadata, Organization JSON-LD (`layout.tsx:149`), Product JSON-LD (`product/[slug]/page.tsx:266-305`), BreadcrumbList on categories, BlogPosting on blog, dynamic `sitemap.ts`, `robots.ts`, PWA `manifest.ts`, canonical/OG tags on most pages. Gaps: domain hard-coded to `zuhihijabs.in` in `sitemap.ts:10`, `robots.ts`, `whatsapp.ts:39` and 32 files; **no Google Analytics/GA4 anywhere** (only Meta Pixel + Conversions API); JSON-LD is injected with `JSON.stringify` into `dangerouslySetInnerHTML` without escaping `<` (product/[slug]/page.tsx:304, blog/[slug]/page.tsx:51, layout.tsx:149) **[L]** (admin-controlled text could close the script tag); sitemap and home are `force-dynamic`, so no caching; no FAQ/LocalBusiness schema, no Google Business Profile link; no hreflang (EN/Tamil undecided).

## 10. Performance

- `next.config.mjs:5` `images.unoptimized: true` plus `remotePatterns hostname '**'`: every image is served at source size. `public/` is 12 MB; 48 raw `<img>` tags vs 33 files importing `next/image`; many product images are admin uploads up to 4 MB (`api/upload`: no resize/WebP conversion server-side; `compress-image.ts` is client-side).
- Home (`app/page.tsx:32`) is `force-dynamic`: no ISR/edge caching of a mostly static page; sitemap also dynamic. All routes except `/categories`, `/manifest`, `/robots`, `/shade-mirror`, `/stylist`, `/_not-found` are `ƒ` (server-rendered on demand).
- Build output (this audit's `next build`): shared First Load JS 102 kB; `/` 156 kB, `/product/[slug]` 143 kB, `/checkout` 140 kB, `/shop` 136 kB, `/cart` 133 kB, `/category` 133 kB; admin pages 116-129 kB. Homepage 156 kB first-load is acceptable but heavy for 4G mobile once images and the animated cursor are counted.
- Decorative effects: `AnimatedCursor`, `FloatingLeaves`, `BotanicalBranch`, `useScrollScene`, `Motion.tsx` (CSS transform/opacity, reduced-motion honoured per handover). Cursor effects are useless on mobile-first and should be dropped.
- `.next` is 305 MB (dev artifact); no bundle analyzer configured.

## 11. Security findings

| # | Sev | Finding | Location |
|---|---|---|---|
| S1 | **C** | Hard-coded default admin password hash for the password `admin123`, used whenever `ADMIN_PASSWORD` is not set; email default `admin@zuhihijabs.in`. The same hash is committed in `src/data/admin-credentials.json` (not git-ignored). First login on a fresh deploy therefore uses a known password, and the value is inserted into the DB on first read. Replace with mandatory env bootstrap, fail closed. | `src/lib/admin-auth-store.ts:16-22`, `:179-185`; `src/data/admin-credentials.json` |
| S2 | **C** | Session secret falls back to a hard-coded string, or to `sha256(DATABASE_URL)`, when `SESSION_SECRET` is unset and the filesystem is read-only. Anyone who has this source can forge admin cookies on such a deploy. Must throw at startup in production if `SESSION_SECRET` is missing/short. | `src/lib/session.ts:18`, `:41-47` |
| S3 | **H** | Public PII disclosure: `GET /api/customers?lookup=<email or phone>` returns name, email, phone and full address of any customer with no authentication. Only protection is an in-memory 30/10 min limiter. Return only `{exists}`. | `src/app/api/customers/route.ts:36-53`; allow-listed in `middleware.ts:30` |
| S4 | **H** | Rate limiting is per-process memory keyed on the first `x-forwarded-for` value, which a client can set when not behind a proxy that overwrites it; on serverless each instance has its own map, so the admin-login 5/15 min and coupon/lookup limits are weak. Needs a shared store (DB/Redis/Vercel KV) and trusted-proxy IP handling. | `src/lib/rate-limit.ts:3-12`, `:16-45` |
| S5 | **H** | Idempotency and stock races on payment finalize (see 5.1, 5.2); coupons without usage limits (5.3). | `order-service.ts:309-337`, `products-store.ts:844-880`, `coupons-store.ts:5-17` |
| S6 | **M** | Upload validation is extension-only: no magic-byte check, SVG allowed and served same-origin as `image/svg+xml` from `/uploads/*` (stored XSS if an SVG with script is uploaded by any admin/staff account; staff role has the `catalog` section). Files up to 4 MB images / 25 MB videos written to disk or into a Postgres BYTEA row. | `src/app/api/upload/route.ts:8-19`, `:34-43`; `src/app/uploads/[...slug]/route.ts:9-17` |
| S7 | **M** | Google OAuth without `state`/PKCE (login CSRF) and host-header derived redirect URI. | `src/app/api/auth/google/route.ts:5-40`, `callback/google/route.ts:5-14` |
| S8 | **M** | Meta Pixel ID `1105006205921504` (previous brand's) is hard-coded as the default in code and listed in `.env.example`; if the new site is deployed without overriding it, LK traffic and purchases would be reported to the old brand's pixel. Remove defaults, require env. | `src/lib/meta-pixel.ts:1`, `src/lib/meta-capi.ts:5`, `.env.example:83-84` |
| S9 | **M** | Real-looking PII and operational data committed in the repo: `src/data/custom-customers.json` (a Gmail address and avatar URL), `src/data/kv/wa_contacts.json` (phone `917810028504`, email), `src/data/kv/audit_log.json` (admin email, IP `::1`, UA), `.env.example` `DIGITECHZO_DEVICE=917010681385` / `WHATSAPP_ADMIN_NUMBER=917010681385` (real store number). Runtime data directories must be git-ignored and seeds neutral. | `src/data/**`, `.env.example:30,41` |
| S10 | **M** | SMTP password stored in plain text in DB/JSON settings; admin API masks it on read but at rest it is cleartext. | `src/lib/store-settings.ts`, `src/data/store-settings.json` |
| S11 | **M** | DB TLS with `rejectUnauthorized:false`; `queryDb` swallows errors. | `src/lib/db.ts:27`, `:81-91` |
| S12 | **M** | Sessions cannot be revoked; admin password change does not invalidate existing cookies. | `src/lib/session.ts` |
| S13 | **L** | XSS surface review: `dangerouslySetInnerHTML` only for blog HTML (sanitised through the whitelist `sanitizeHtml` in `rich-html.ts`: strips script/style/iframe/svg, drops unknown tags and attributes, allow-lists link/img URL schemes, escapes `<` in text) and JSON-LD. The sanitizer is regex-based (not a parser) so keep it behind admin-only authoring and add tests; JSON-LD `<` escaping missing (see 9). The sanitizer is acceptable for LK if the blog is kept; otherwise remove the blog. | `src/lib/rich-html.ts:145-170`, `app/blog/[slug]/page.tsx:51,68` |
| S14 | **L** | `/api/test-db` leaks DB host/user diagnostics (admin-only via middleware, but the `ssl`/`host` query switches build ad-hoc pools); remove. | `src/app/api/test-db/route.ts` |
| S15 | **L** | Cron secret accepted in the query string; customer passwords min length 6; contact/review/chat endpoints rely on the same weak limiter and have no bot/captcha protection. | `api/cron/whatsapp/route.ts:22`, `api/customers/route.ts:104` |
| S16 | **L** | `.github/workflows/deploy.yml` deploys by SFTP gated on one GitHub username; irrelevant to LK, delete or replace. | `.github/workflows/deploy.yml` |

No live third-party API keys, tokens (`AIza`, `sk-`, `rzp_`, `wag_`, `EAA...`) were found in `src`, SQL, docs or workflows (grep). `.env` is git-ignored.

## 12. Tests

| Suite | What it covers | Limits |
|---|---|---|
| `tests/e2e/*.py` (phase1, phase2, bugfix, chat_ai, ai_features; 5 files, ~510 lines) | Black-box HTTP checks (about 200) against a running server with `ADMIN_PASSWORD`: WhatsApp automations, consent, loyalty/petals, popups, blog publish rules, role blocks, coupon/referral rules, AI helpers | Need a live server + (for one suite) Postgres + `requests`; tied to hijab/Petals features; mutate data; no CI hook |
| `tests/whatsapp/run.js` (426 lines) | Compiles real lib code and route handlers in a sandbox and exercises the 20 WhatsApp automations in dry-run | Depends on modules slated for removal |
| Other | None. No unit tests for pricing, shipping, coupons, session, sanitizer; no payment-flow test; no component tests; no Playwright; the repo has no `npm test` | |

Most of the existing tests will be invalidated by hijab-module removal. A new minimal suite is needed (see roadmap): pricing/variants/coupons/enquiry-only/stock, signature + idempotency, middleware allow-lists, sanitizer, plus Playwright at 375 px.

## 13. Previous-brand coupling hot spots (grep `zuhi|hijab|ilai`, case-insensitive)

Total: **2,007 matches in 181 of 290 `src` files** (plus SQL/docs/public).

| Directory | Files with hits | Matches |
|---|---|---|
| `src/app` (all) | 78 | 921 |
| of which `src/app/admin` | 22 | 269 |
| of which `src/app/api` | 20 | 103 |
| of which `src/app/shop` | 2 | 42 |
| of which `src/app/product` | 1 | 22 |
| `src/lib` | 46 | 556 |
| `src/data` | 15 | 218 |
| `src/components/home` | 16 | 140 |
| `src/components/zuhi` | 8 | 84 (whole dir is brand-named) |
| `src/components/shop` | 6 | 28 |
| `src/components/ai` | 4 | 20 |
| `src/components/admin` | 2 | 12 |
| `src/components/common` | 2 | 7 |
| `tests/` | 7 | 84 |
| `migrations/`, `scripts/` | 4 + 1 | 61 + 7 |
| `public/` | 1 | 6 (plus `public/images/zuhi/`, `hero-hijab*.png`, `zuhi-promise-model.jpg`, 12 MB of hijab imagery) |

Deeper structural coupling (not just strings): shipping model keyed on hijab/handbag/accessory item categories and Tamil Nadu hijab-count tiers (`shipping.ts`); `shades`/`color` variant fields and `bundle-shades.ts`; "Zuhi Petals" loyalty wired into orders, customers, checkout and account; DB table names `zuhi_kv`, `zuhi_uploads`; cookie names `zuhi_admin_session`/`zuhi_customer_session`; default DB name `zuhihijabs_db`; domain `zuhihijabs.in` in 32 files; `ShadeMirror`/`Stylist`/`HijabDrape` AI components; seed logic in `seed-sync.ts` (927 lines) that re-creates handbag and shimmer products.

## 14. Verdict

The commerce core (server-side pricing, Razorpay create/verify/webhook, kv store, deny-by-default middleware with roles, orders/customers/coupons/reviews/admin shell, SMTP/WhatsApp plumbing) is solid and reusable. The product catalogue layer, shipping rules, home/PDP UI, loyalty/AI/shade features and brand strings must be removed or rebuilt. The three blockers before any real deployment are S1, S2 and S3, followed by payment idempotency, stock atomicity and coupon limits.
