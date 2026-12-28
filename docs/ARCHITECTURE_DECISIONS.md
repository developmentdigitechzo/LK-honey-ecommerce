# Architecture Decision Records: LK Honey Products

Status values: Proposed, Accepted (technical, team can proceed), Needs approval (client or founder must confirm before it is final).
Evidence for every decision is in `docs/PROJECT_AUDIT.md`.

| ADR | Decision | Status |
|---|---|---|
| 1 | Keep Next.js 15 + `pg`/Postgres engine; Supabase only as Postgres host | Accepted (founder to confirm Supabase as host) |
| 2 | Hosting: Vercel (recommended) with Postgres + object storage; cPanel/VPS as fallback | **Needs approval** (client budget, domain, hosting preference) |
| 3 | Astryx design system with `lk-honey` theme; Tailwind kept; progressive migration | Accepted (user chose Astryx) |
| 4 | Remove hijab-specific modules | Accepted |
| 5 | Razorpay test mode until client KYC | **Needs approval** (client must complete KYC; COD vs online-only is undecided) |
| 6 | Catalogue rules: per-size variants, enquiry-only items, stock untracked until set | **Needs approval** (nuts price/sizes, stock, GST) |
| 7 | Brand config centralised in `src/config/brand.ts` | Accepted |
| 8 | AI-generated imagery policy | **Needs approval** (founder/client sign-off on use of illustrative visuals) |

---

## ADR-1: Keep the existing Next.js 15 + pg/Postgres engine

**Context.** The brief proposes Next.js + Tailwind + Supabase + Vercel + Razorpay (proposed, not confirmed). The inherited engine already implements cart, server-side pricing, Razorpay create/verify/webhook, orders, coupons, reviews, customers, admin roles and a deny-by-default middleware, all on a `pg` pool (`src/lib/db.ts`) with a `kv-store` document table. Migrating to the Supabase JS SDK would mean rewriting about 25 store modules and re-testing the payment path, for no feature the brief needs.

**Decision.** Keep Next.js 15 App Router, React 19, TypeScript, Tailwind 3 and the `pg` data layer. Supabase may still be used as the managed Postgres host by setting `DATABASE_URL` (use the pooler URL on Vercel). Do not add the Supabase SDK, Supabase Auth or RLS. Authorization stays in `src/middleware.ts` plus route handlers. Real tables (orders, products, variants, coupons) get a clean schema in `db/`; the JSON fallback stays for local dev only.

**Consequences.**
- Lowest risk and fastest path to a working store; payment code is reused.
- We own migrations and backups (Supabase gives daily backups on paid plans; confirm plan).
- Must fix the audit blockers inside this engine: atomic stock (`UPDATE ... WHERE stock >= qty`), unique constraints for payment idempotency, coupon usage counters, durable rate limiting.
- The JSON fallback must fail loudly in production (no silent data loss).
- If the client later wants Supabase Auth/Storage, Storage can be adopted alone (ADR-2) without changing the data layer.

---

## ADR-2: Hosting: Vercel vs cPanel/Node (`server.js`)

**Context.** The engine supports both. Vercel: git deploys, previews, CDN, free SSL, easy env management; serverless means a read-only filesystem, no long-lived worker, per-instance memory. cPanel/Passenger (`server.js`, `app.js`): fixed monthly cost, persistent process (the `setInterval` automation worker and the in-memory rate limiter and idempotency map actually work), local disk for uploads, but weak deploy tooling (zip/SFTP), Node-version and memory limits, harder SSL/CDN and no preview URLs. A Tirunelveli small business likely already has or expects inexpensive hosting; this is unknown (see pending list).

**Decision.** Recommend **Vercel (Hobby for staging, Pro for production) + Supabase Postgres (Mumbai/Singapore region) + object storage**, because it needs no server administration and gives preview deployments for client review. Required consequences of that choice:
- JSON fallback is not durable on Vercel: `DATABASE_URL` is mandatory; production boot must fail if it is missing.
- Uploads: stop writing to `public/uploads` and the `zuhi_uploads` BYTEA table; use Supabase Storage or Vercel Blob (public bucket, image-only MIME + magic-byte checks, resize to WebP on upload). On a VPS, local disk behind a persistent volume is acceptable.
- The automation worker, WhatsApp queue and payment reminders move to Vercel Cron hitting `/api/cron/*` with a header secret; the in-process ticker is removed.
- Rate limiting and payment idempotency must not rely on process memory (use DB/KV based limiter and DB constraints).
- Password-reset tokens move from a JSON file to the kv/DB table.
Fallback option: a small VPS (Hostinger VPS or similar) running `next start` under PM2/Nginx if the client prefers a fixed Indian-hosted cost; then local disk uploads and the ticker are acceptable, and `server.js`/`app.js` can be dropped in favour of standard `next start`.

**Consequences.** Vercel costs rise with traffic and team seats (Hobby terms forbid commercial use, so Pro is needed for the live shop). Need a custom domain and DNS access from the client. Decision must be confirmed with the client/founder before the deployment-prep wave.

---

## ADR-3: Astryx design system with the `lk-honey` theme

**Context.** The user selected Meta's `@astryxdesign/core` as the UI system. The inherited UI is hand-built Tailwind with hijab-specific colour overrides (`tailwind.config.ts` remaps emerald/green to plum) and heavy decorative components. The new brand needs a premium, honey/amber, mobile-first look with smooth motion.

**Decision.** Adopt Astryx as the component and token layer with a custom `lk-honey` theme (owned by the design agent: `src/theme/**`, `astryx-themes.*`, `layout.tsx`, `globals.css`). Keep Tailwind CSS 3 for layout/utility styling, wired to the Astryx theme through its tailwind-theme tokens so there is a single source for colour, radius, spacing and type; no hard-coded hex values in components. Migrate progressively: new storefront pages and the admin are built on Astryx components; legacy components are replaced rather than restyled; the legacy colour remap in `tailwind.config.ts` is deleted. Motion uses CSS transform/opacity and respects `prefers-reduced-motion`; the cursor/leaf effects are dropped.

**Consequences.**
- Consistent, accessible components with less custom CSS; theming in one place.
- Two styling systems coexist during migration; need a rule: Astryx first, Tailwind for layout only.
- New dependency risk (package maturity, SSR/RSC compatibility, bundle size). Mitigation: verify with `next build`, measure first-load JS per page, keep a thin wrapper layer in `src/components/brand/` so components can be swapped.
- Brand colour is pending client confirmation; theme tokens are the only place to change it.

---

## ADR-4: Remove hijab-specific modules

**Context.** The engine carries features built for the hijab boutique that the LK brief does not ask for and that embed the old brand: Zuhi Petals loyalty and referral, Shade Mirror / Stylist / Hijab drape AI, Zuhi Assist chatbot and AI WhatsApp reply bot, shades/color variants, bundles, combos, spotlight, top collection, everyday needs, occasions, copilot, style intelligence, 21 WhatsApp templates, 19 automation rules, broadcasts, web push, hijab-count shipping tiers, 4 hijab SQL migrations and the `seed-sync` catalogue top-ups.

**Decision.** Delete these modules and their pages, routes, tables, tests and seed data (backend agent owns the deletion; layout changes are reported to the design agent). Keep only the generic engine pieces listed as "Reuse" in `docs/REUSE_AND_REBUILD_MATRIX.md`. Items with real LK value but different shape are rebuilt, not ported: shipping (flat/weight/pincode based, pending client delivery terms), WhatsApp templates (order confirmation, shipped, delivered), reviews (verified-buyer aware). Loyalty, broadcasts and abandoned-cart automation are deferred until after launch and only if the client asks. Acceptance: `grep -ri "zuhi\|hijab\|ilai" src` is empty and no table or cookie carries the old name.

**Consequences.** About 60% of admin pages and 40% of lib modules go. Existing e2e tests are discarded and replaced. Some automations the client may like later (abandoned cart, win-back) must be rebuilt from scratch on the cleaner foundation. Less surface area to secure and test.

---

## ADR-5: Razorpay test mode until client KYC

**Context.** Live keys require the client's Razorpay account with completed KYC (PAN, GSTIN if applicable, bank account, FSSAI-related business details). None of this is available. The client has not decided between online-only and COD.

**Decision.** Build and demo only with Razorpay test keys (`rzp_test_*`) and a test webhook secret; keys live in environment variables, never in git. A visible "test mode" banner shows on staging. Server-side COD acceptance becomes a config flag (`brand.ts` or settings) defaulting to off until the client decides. Go-live is blocked by the human checklist in the roadmap (live keys, webhook URL and secret, a real small-value payment test and refund).

**Consequences.** No real money can move before KYC; demos use UPI/card test credentials. The code must treat missing live keys as a clear "payments not set up" state, not a crash. Webhook must be configured in the live dashboard separately from test.

---

## ADR-6: Catalogue rules

**Context.** Client products: Eucalyptus Honey 500 g Rs 750 / 1 kg Rs 1,499; Wild Forest Honey Rs 850 / Rs 1,700; Kashmir Saffron Honey Rs 950 / Rs 1,900; Honey Mixed Nuts 350 g, price pending. Stock quantities, GST inclusion, certificates and lab reports are unknown. The inherited model already has per-variant price/stock inside `Product.variants`.

**Decision.**
1. **Per-size variants**: each honey is one product with variants `500 g` and `1 kg`, each with its own price, optional MRP, SKU and stock. The cart, order line and server pricing key on product id + variant size (already how `priceCart` works).
2. **Enquiry-only items**: a product (or variant) with no price is flagged `enquiryOnly`. It is shown with a "Enquire on WhatsApp" action, cannot be added to the cart, and the server rejects it in `resolveLines` (the current code returns "not available" for price <= 0; make it explicit and tested). Honey Mixed Nuts is seeded this way.
3. **Stock untracked until set**: `stock` undefined or null means unlimited and in stock; a number means tracked and decremented atomically; 0 means out of stock. The admin must show the difference clearly ("Not tracked").
4. **No invented data**: no health claims, certificates, ratings or reviews seeded. Certificate/lab-report blocks render only when a file is uploaded. Prices stay in the product table/seed, not in components.
5. Prices are stored as GST-inclusive rupee integers by default until the client answers the GST question; the checkout shows "inclusive of taxes" only when confirmed.

**Consequences.** Needs a small schema addition (`enquiryOnly`, optional `variants` table or JSON column with constraints). Nuts price/sizes will be a data change only. Admin must support per-size price and stock editing. Search/filters (honey type, size, price) are built on variant data.

---

## ADR-7: Brand configuration in one place

**Context.** The old engine scatters brand name, phone, email, address, domain, social links and colours across 181 files, which is what made the rebrand risky.

**Decision.** `src/config/brand.ts` is the single source for identity: name, legal name, tagline, logo paths, contact (Kishore, +91 90806 29743, kishoremadhuram@gmail.com, KTC Nagar, Tirunelveli), WhatsApp number and message template, social handles (empty until supplied), base URL from `NEXT_PUBLIC_APP_URL`, FSSAI/GSTIN (empty until supplied), Google Business Profile URL (later), GA/Meta Pixel IDs read from env only, feature flags (COD enabled, reviews enabled, language). Product and price data stays in the product store/seed. Components, metadata, sitemap, robots, emails and WhatsApp messages import from this file; a lint/grep test fails the build on literal phone numbers or domains outside it. No default pixel or analytics IDs.

**Consequences.** Changing a phone number or domain is a one-line change; client-pending items plug into this file (see `CLIENT_PENDING_INFORMATION.md`). Requires a refactor pass over all inherited strings, accepted as part of ADR-4.

---

## ADR-8: AI-generated imagery policy

**Context.** Real logo and product photos are not yet available; Gemini can generate placeholder visuals (`GEMINI_API_KEY` in `.env`, never committed). Honey is a food product regulated by FSSAI: misleading imagery or claims create legal and trust risk.

**Decision.**
- Real logo and real photos always take priority and replace generated assets as soon as received.
- Generated images are illustrative only (hero textures, category backgrounds, banners, story visuals). They must not depict the actual LK jar, label, packaging, certificates, lab reports, people claiming to be customers, or the owner.
- Prompts and the model used are recorded in `docs/IMAGE_PROMPTS.md`; files live in `public/images/lk/` as optimised WebP with alt text.
- Product detail images use real photos; until supplied, a neutral, clearly generic placeholder is shown, not a fake jar.
- No generated "reviews", ratings, badges or certificates.
- The key is read from the environment on the developer machine only; no client-side use.

**Consequences.** Launch may look less rich if photos are late; the client must be told that AI visuals are temporary. A founder/client sign-off is needed on using illustrative imagery at all on the live site. Asset swap must be a file replacement, not a code change.
