# TESTING REPORT: LK Honey Products

## Run 3 (2026-12-16, QA engineer, branch `claude/magical-ramanujan-ze9nyw` at b72e734)

Scope: every automated check on a PRODUCTION build (`NODE_ENV=production next build` then `next start`), at 375px and 1280px where the spec supports a viewport. Run from worktree `/home/user/LK-honey-ecommerce/.claude/worktrees/agent-a9202d73d0f34b213` (clean at start, clean at end; no tracked file changed, no source edited, nothing pushed). Data: JSON fallback in temp dirs (`LK_DATA_DIR`) and a throwaway Postgres 16.15 on 127.0.0.1:55441 (databases `lk_qa`, `lk_deploy`, `lk_demo`, `qa_*`).

### Verdict

- No Critical finding. Typecheck, unit tests, brand grep, and every e2e suite pass on HEAD except where a result is explained below as a harness or test-data problem.
- Storefront-conversion TimeoutError (`Apply WELCOME10`) is a test-data/env problem, not a regression (see Triage 1).
- One real layout finding (Medium): the "Illustrative artwork" note on the Honey Mixed Nuts scroll story is hidden behind the mobile bottom bar at 768px (see F-A).
- Admin screens load, save and show the new tiles, notes, tags, Razorpay line and enquiry-only helper. Role matrix matches `src/lib/permissions.ts` with 0 mismatches.
- Demo data: seed and visibility checks pass (purge not run); the demo coupon DEMO10 is live and gives a visitor a discount (D-04 confirmed, must be purged before launch).
- Lint: NOT VERIFIED (no ESLint config; `next lint` exits 1 non-interactively).

### Results by area

Each row is the exact command and its counts. Viewports: 375 and 1280 unless marked.

| Area | Command (run from worktree, server on `http://localhost:3121`) | Result | Pass/Fail |
|---|---|---|---|
| Typecheck | `npx tsc --noEmit` | exit 0 | Pass |
| Unit (no Postgres) | `npm test` | 263 tests: 251 pass, 0 fail, 12 skipped (PG-gated) | Pass |
| Brand grep | `grep -rniE "zuhi\|hijab" src public` | no matches (`public/sw.js` no longer contains the old brand; earlier F-01 is fixed) | Pass |
| Build | `NODE_ENV=production NEXT_PUBLIC_APP_URL=http://localhost:3121 ALLOW_LOCALHOST_SITE_URL=1 npm run build` | exit 0 (warning: workspace root inferred) | Pass |
| Lint | `npm run lint < /dev/null` | exit 1, `next lint` asks for config, no ESLint config in repo | NOT VERIFIED |
| Home + content pages | `node tests/e2e/home.spec.mjs` (375 and 1280 internally) | 10 pages x 2 widths: status, overflow, console all clean; reduced motion 0 hidden reveals; mobile menu opens | Pass |
| Shopping | `node tests/e2e/shopping.spec.mjs` | 80/80 (default widths 375, 1280) | Pass |
| Conversion (HEAD, admin env set) | `ADMIN_EMAIL=... ADMIN_PASSWORD=... BASE_URL=... node tests/e2e/storefront-conversion.spec.mjs` | 23 pass, 0 fail (375 only, spec is hard-coded) | Pass |
| Conversion (HEAD, admin env NOT set) | same, `env -u ADMIN_EMAIL -u ADMIN_PASSWORD` | 10 pass, 4 fail, TimeoutError on `Apply WELCOME10` | Fail (test-data, Triage 1) |
| Conversion (3050ab5, env set / unset) | same on `git archive 3050ab5` build | 23 pass / 10 pass 4 fail, identical | Same as HEAD |
| Admin 375 | `VIEWPORTS=375 node tests/e2e/admin.spec.mjs` | 59 pass, 0 fail | Pass |
| Admin 1280 | `VIEWPORTS=1280 node tests/e2e/admin.spec.mjs` | 59 pass, 0 fail | Pass |
| Automations | `VIEWPORTS=375,1280 node tests/e2e/automations.spec.mjs` | 64 ok, "All checks passed" | Pass |
| Bug hunt storefront (as written) | `node tests/e2e/bughunt-storefront.spec.mjs` | 25 pass, 4 fail (BH-04, BH-06, BH-07, BH-12: `page.goto` networkidle 30 s timeout), EV-01..09 pass | Fail (harness, Triage 2) |
| Bug hunt admin, no trusted proxy | `node tests/e2e/bughunt-admin.spec.mjs` | 36 ok, 2 BUG: B11 (expected without `TRUST_PROXY`, known F-05), U01 (harness, Triage 3) | Expected / harness |
| Bug hunt admin, `TRUST_PROXY=1` | same, server with `TRUST_PROXY=1` | 37 ok, 1 BUG: U01 (harness) | Harness |
| Role matrix (new) | `node <scratch>/roles.mjs` (creates Manager and Staff via `/api/admin/team`) | 28 of 28 assertions match `permissions.ts`; 4 setup steps ok | Pass |
| Admin look (new) | `node <scratch>/admin-look.mjs` (screens below) | 51 PASS, 4 FAIL (all four are the same missing image console error, F-C), 4 INFO | Pass with F-C |
| Home scroll stories (new) | `node <scratch>/stories.mjs` at 375, 768, 1280 and reduced motion at 375 | 24 positions: no overflow, no headline/art overlap, 0 console errors; note hidden at 768 Nuts p=0 | Fail (F-A, Medium) |
| Storefront visual pass (new) | `node <scratch>/visual-pass.mjs` (15 pages x 2 widths, COD order placed and tracked) | 30 audits: overflow 0, broken images 0, console errors 0; only failed request is Google Maps (sandbox proxy blocks google.com) | Pass |
| Postgres unit, one database for all files | `LK_TEST_PG_URL=postgresql://postgres@127.0.0.1:55441/lk_qa npm test` | 263: 254 pass, 4 fail, 5 skipped. Parallel files share one DB (Finding F-G) | Fail (test isolation) |
| Postgres per file, own DB | `node --require ./tests/setup/register.cjs --test tests/<f>.test.cjs` with `db:setup` first on `qa_cache` | cache 10/10, deploy-data 10/10, rate-limit-db 3/3, postgres 4/4, regression-postgres 4/4 (with `LK_TEST_BUGHUNT_PG_URL`) | Pass |
| db:setup on empty DB | `DATABASE_URL=... npm run db:setup` | Applied schema.sql and 001_demo_flag.sql, 16 tables, 4 products | Pass |
| Demo data | `npm run db:seed-demo` then PG-backed server, `demo-check.mjs` | seeded 32 orders, 14 customers, 3 coupons; admin lists 32 demo orders with banner; storefront pages show none; 26 of 26 checks pass | Pass |
| Demo coupon exposure | `POST /api/quote` with `couponCode: DEMO10`, `paymentMethod: online` | discount 150 applied to a guest quote | Confirmed (D-04) |

### Triage 1: storefront-conversion `Apply WELCOME10` TimeoutError (root cause: test data, not a regression)

- The spec creates the coupon itself, through `POST /api/coupons` at `tests/e2e/storefront-conversion.spec.mjs:27`. That call and the admin login at line 23 use `ADMIN_EMAIL` and `ADMIN_PASSWORD`. With the variables unset, the login returns 401, no coupon exists, the cart shows no on-site coupon, and the click at line 96 waits 30 s and times out. The same run also fails earlier at "seed: a COD order exists" and "reorder" checks.
- Same failure on 3050ab5 (before the storefront merge): with env unset it fails identically; with env set it passes 23/23. The typography commit `9f47493` changed no coupon or cart-logic file (`src/components/shop/CouponBox.tsx` and `src/app/api/coupons` unchanged; `src/app/cart/CartClient.tsx` changed only Heading class names).
- Verdict: test-data/env. Not a product bug. Fix: make the spec fail fast with a clear message when `ADMIN_EMAIL` or `ADMIN_PASSWORD` is missing (Low).

### Triage 2: bughunt-storefront `networkidle` timeouts (harness)

- BH-04, BH-06, BH-07, BH-12 fail on `page.goto(..., { waitUntil: "networkidle" })` (spec lines 114, 124, 126 and others). Playwright never reports the network idle.
- Probe: `/cart` with an item in the cart reached `networkidle` only after 20 s (timeout). In the same page `/api/settings` and `/api/products` show as pending in Playwright, but each returns 200 in 1 to 9 ms when the page receives it, and an in-page `fetch('/api/settings')` takes 8 ms. The cart renders correctly (visual pass: "Your cart (1)" with the line). So this is the harness's network tracking, not a stalled product request. The previous QA also passed these four checks with `load` (not re-run here).
- Observation (Low): the cart page requests `/api/products` three times and `/api/settings` twice on one load.

### Triage 3: bughunt-admin U01 (harness selector, product behaves correctly)

- The check clicks `getByText("Cash on delivery").first()` (`tests/e2e/bughunt-admin.spec.mjs:349`). The first match is a non-clickable `<span>`. The real switch label is the second match, inside `<label for=...>`. Clicking the first match leaves "Save settings" disabled (`aria-disabled=true`), and the check times out.
- With the correct element, the two-tab scenario passes: tab B turns COD on and saves; tab A, loaded before that save, changes the phone and saves; `codEnabled` stays `true` and `storePhone` updates. So the stale-tab overwrite described in U01 does not reproduce. Previous run (`6e7d0c4`) reported 0 BUG with `TRUST_PROXY=1`; this run's U01 BUG is the harness.

### Findings (new in this run)

| id | sev | where | finding | repro | root cause |
|---|---|---|---|---|---|
| F-A | Medium | `src/components/home/NutsScroll.tsx:143` (note), `src/components/common/MobileBottomBar.tsx:86` (bar) | At 768px on the Honey Mixed Nuts story at scroll p=0, the "Illustrative artwork" note sits at y 969 to 986 of a 1024px viewport and the fixed bottom bar covers it (`elementFromPoint` returns the bar). Visible at p=0.5 and p=1, and at 375 and 1280. Screenshot `shots/stories/768-nuts-p0.png`. | scroll `[data-lk-nuts]` to top at 768 and check the note (`stories.mjs`). | NOT DIAGNOSED: the CSS was not inspected. Measured geometry only. Hero story at 768 is clear. Disclosure of AI artwork (CLAUDE.md rule) is partly hidden. |
| F-B | Low | `tests/e2e/bughunt-admin.spec.mjs:349` | U01 check uses the wrong element (Triage 3). Test bug, not product. | run bughunt-admin | selector |
| F-C | Low | `src/data/custom-products.json:118,120` | Seed image `/images/lk/products/honey-mixed-nuts.webp` does not exist in `public/images/lk/products/` (only eucalyptus, wild-forest, kashmir-saffron exist). Console 404 on the inventory page and the Mixed Nuts edit page at both widths. Known class (KNOWN_ISSUES "seed product images"). | `/admin/products/inventory` console | missing asset |
| F-D | Low | `src/app/admin/dashboard/page.tsx:77,120,121` | "This week" tile is a rolling window (today minus 6 days), labelled "This week" with hint "Last 7 days". Its value equals the 7-day Revenue tile. Also "Today's revenue" label is clipped with an ellipsis at 375 ("Today's reve..."). | `/admin/dashboard` at 375 | copy and label |
| F-E | Low | `src/app/admin/dashboard/reports/page.tsx:100,101` | At 375 the KPI hints are clipped ("Excludes cancelled,...", "₹1,500 still to collec..."). Sales includes unpaid COD (known A-30). | `/admin/dashboard/reports` at 375 | truncation |
| F-F | Low | order drawer toast on `/admin/orders` (source file not located; variant of F-07) | At 375 the "Order is now Processing" toast covers the Subtotal and Total rows at the bottom of the order drawer (buttons stay clear). Screenshot `shots/look2/375-orders-after-start.png`. | open an order at 375, Start processing | toast placement |
| F-G | Low (test isolation) | `tests/postgres.test.cjs:19`, `tests/cache.test.cjs` | `npm test` runs files in parallel. With all PG URLs on one database, `postgres.test.cjs` drops `products`, `orders` and others while `cache.test.cjs` and `deploy-data.test.cjs` use them: 4 fails (`relation "products" does not exist`, `relation "orders" does not exist`). Run per file on its own database with `db:setup` first, all pass. Not a product defect. | `LK_TEST_PG_URL=.../lk_qa npm test` | shared database across parallel files |
| F-H | Low (known D-04, confirmed live) | `scripts/demo-data.mjs:119-120` | Demo coupons DEMO10 and DEMOWELCOME are active on a seeded database. A guest quote with `couponCode: DEMO10` returns a discount of 150 on 1500. Not shown on the site (`/api/coupons` lists no DEMO codes). Escalate to High if the demo seed ever runs on the live store. | `curl -X POST /api/quote` with `couponCode: "DEMO10"`, `paymentMethod: "online"` | demo seed; purge before launch (`npm run db:purge-demo`) |
| F-I | Low (spec) | `tests/e2e/storefront-conversion.spec.mjs:14,23,27` | Spec does not fail fast without admin env (Triage 1). | run without env | spec design |

Previously known and re-checked here: F-01 (sw.js brand text) is fixed (grep empty). F-05 (B11 without `TRUST_PROXY`) reproduces as expected. F-07 is still present as F-F. The `honey-mixed-nuts` image is the seed-image issue (F-C).

### Admin screens (375 and 1280, `shots/look2/`)

- Dashboard: Today, 7 days, 30 days, KPI tiles and "To pack" render; no overflow. Labels see F-D.
- Orders: drawer shows status pills, Mark packed / shipped / delivered, Cancel, WhatsApp, Packing slip, Invoice / receipt. Status step "Start processing" worked at 375. Order-list filters and search were NOT exercised this run. Toast see F-F.
- Inventory: stock edit saves and persists (375 set 77, 1280 set 88, confirmed via `/api/products`). Low-stock limit card present. Row Save is disabled until the value changes (correct).
- Customers drawer: tag "vip-test" and two notes saved and shown with timestamp and author; "Note saved" toast.
- Settings: Razorpay line shows "Not set up yet. Only cash on delivery works until the Razorpay keys are added on the server." (no keys on test server; "Test mode" text path not exercised). COD switch toggles and Save settings enables.
- Reports: KPIs and date range; see F-E.
- Honey Mixed Nuts edit: "Enquiry only" badge, helper "Enquiry only: no price yet, so customers see 'Ask on WhatsApp'" and "Price pending"; price input empty at both widths.
- Roles (API, `roles.mjs`): notes, prefs allowed for super_admin, manager and staff; `payments-status` and `team` allowed only for super_admin; anonymous 401 everywhere. 0 mismatches.

### Home scroll stories (`shots/stories/`)

- 375, 768, 1280 at p=0, 0.5, 1 for hero and Nuts: `overflowX` 0 everywhere; headline bounding box never intersects the art (0 px); 0 console errors.
- Artwork note visible above the bottom bar: yes at every position except 768 Nuts p=0 (F-A).
- Reduced motion (375, both stories, p=0, 0.5, 1): no `--p` listener, finished frame shown, note visible, no overflow.
- Visual check of screenshots: 375 hero p=0 and 1280 Nuts p=0.5 read cleanly (headline, art, note). The 768 Nuts p=0 shot shows the note clipped under the bar.

### Storefront visual pass (375 and 1280, `shots/visual/`)

Pages: home, shop, `/category/honey`, `/category/honey-mixed-nuts`, PDP without cart, PDP with item, cart drawer, `/cart`, checkout empty and filled (COD), order confirmation, track order (result shown), about, contact, `/privacy-policy`. All 30 audits: overflow 0, broken images 0, console errors 0. Failed requests: only the Google Maps iframe (`ERR_TUNNEL_CONNECTION_FAILED`, sandbox proxy refuses google.com). The "9px HONEY" hits on home and about are SVG `<text>` in an `aria-hidden` decorative wave, not body text. Full-page 375 home image is 10748 px tall and cannot be read at review scale: home at 375 is checked by metrics and by the viewport story shots only (NOT VERIFIED for every section).

### Angles tried and not verified

- Tried: typecheck, unit, brand grep, build, e2e (home, shopping, conversion, admin 375/1280, automations, bughunt storefront, bughunt admin with and without trusted proxy), admin look (visual and interactions), role matrix, scroll stories (3 widths, reduced motion), storefront visual pass (15 pages x 2 widths incl. checkout COD and track order), Postgres unit per file, db:setup and db:seed-demo, demo visibility, D-04 coupon quote, networkidle probes, two-tab settings save.
- NOT verified: lint (no config); axe and keyboard-only checks (`tests/e2e/a11y-basics.mjs` is not in the repo, so not run this pass); live Razorpay (no keys), SMTP, WhatsApp; Google Maps embed (sandbox blocks google.com); real devices, iOS address-bar behaviour; screen readers; the `Test mode` Razorpay status text; role "No access" live (covered by unit tests only); Supabase pooler (PgBouncer port 6543); full-page visual review of home at 375 (too tall, see above); 1920 width; Honey Mixed Nuts artwork label copy (client sign-off, KNOWN_ISSUES).
- Environment: Postgres ran as the `postgres` system user from `/var/tmp` (scratch path under `/tmp/claude-0` is mode 700). The cluster was stopped and its data removed at the end.

### Older runs

## Earlier run (2026-12-16, final QA, T9 / T18)

Date: 2026-12-16. Tester: QA (independent pass). Scope: Playwright e2e at 375px and 1280px, unit and typecheck, previous-brand grep, customer and admin journey at 375px, accessibility basics, lighthouse-style basics, reduced motion.

## Verdict

- Core journeys pass at 375px and 1280px: storefront shopping, conversion features, COD checkout, track order, reorder, admin login, orders, products, coupons, automations and settings.
- Typecheck and unit tests pass on every commit tested. No Critical finding.
- Open before sign-off (details in "Real failures"):
  - F-01 (High, rule breach): `public/sw.js` still ships "Zuhi Hijabs" strings. Still present at HEAD `de15514`.
  - F-02 and F-03 (Medium, axe serious): link names that do not match visible text, and a focusable element inside an aria-hidden subtree on the PDP.
  - F-04 (Medium): text inputs have no explicit focus ring (`outline: none`).
  - F-05 (Medium, deployment): without `TRUST_PROXY=1` behind a proxy, one client bucket is shared, so the admin lockout can be triggered by anyone.
  - F-06 (Medium): CSP `frame-src` missing Google Maps on /contact. Fixed in `6e2c4dc`, verified at `de15514`.
- Four storefront bug-hunt checks (BH-04, BH-06, BH-07, BH-12) fail in the repo spec only because of `networkidle` timeouts in the harness. The same checks pass when the wait is changed to `load` in a scratch copy, so they are not counted as product bugs. See "Harness issues".

## Snapshots tested (commits move during QA)

The repo was changing while this pass ran (another agent committed and edited files). Each result below names the commit it ran against.

| Label | Commit | How it was tested | Coverage |
|---|---|---|---|
| S0 | `b9aa945` (clean tree at start) | live repo: `npx tsc --noEmit && npm test` | typecheck, unit |
| S1 | `6e7d0c4` (pinned, full matrix) | `git archive 6e7d0c4` into `/tmp/claude-0/s/516389724378/scratchpad/qa-final`, `NEXT_PUBLIC_APP_URL=http://localhost:3300 npm run build`, production `npm start` on :3300 | every suite listed below |
| S2 | `de15514` (latest HEAD at report time) | `git archive de15514` into `.../scratchpad/qa-head`, same build and server | smoke: build, tsc, unit, home, shopping, admin 375, conversion, storefront bug hunt |

Not tested: the uncommitted working-tree changes present at report time (`src/components/home/HomeHero.tsx` modified; `src/components/home/HeroScroll.tsx`, `src/components/home/hero-scroll.css`, `public/images/` untracked). Commits `2407663`, `d81ea37`, `6e7d0c4` and `6e2c4dc`, `c177529`, `7417d97` were covered only as described in the table.

## Commands run

Environment: Node 22.23.5, Chromium through `/opt/node-tools/node_modules/playwright`, `axe-core` 4.14.1 (installed in scratchpad, not in the repo). Server data in a temp dir (`LK_DATA_DIR=<scratch>/data-tmp`), never the repo's `src/data`.

```
# Typecheck and unit tests (live repo, S0)
cd /home/user/LK-honey-ecommerce && npx tsc --noEmit && npm test

# Build (S1 and S2 copies)
cd <scratch copy> && NEXT_PUBLIC_APP_URL=http://localhost:3300 npm run build

# Server (fresh per group; TRUST_PROXY=1 only for the admin B11 trust run)
cd <scratch copy> && NEXT_PUBLIC_APP_URL=http://localhost:3300 SESSION_SECRET=$(openssl rand -hex 32) \
  ADMIN_EMAIL=admin@lkhoney.test ADMIN_PASSWORD=Test-Admin-Pass-2026 LK_DATA_DIR=<scratch>/data-tmp PORT=3300 npm start

# E2E (BASE_URL=http://localhost:3300, ADMIN_EMAIL, ADMIN_PASSWORD exported)
node tests/e2e/home.spec.mjs                                   # covers 375 and 1280 internally
node tests/e2e/shopping.spec.mjs                               # WIDTHS default 375,1280; also WIDTHS=375 and WIDTHS=1280
node tests/e2e/storefront-conversion.spec.mjs                  # hard-coded 375px
VIEWPORTS=375  node tests/e2e/admin.spec.mjs
VIEWPORTS=1280 node tests/e2e/admin.spec.mjs
ORDER_FIXTURE=1 VIEWPORTS= node tests/e2e/admin.spec.mjs       # COD order fixture (temp data only)
VIEWPORTS=375  node tests/e2e/automations.spec.mjs
VIEWPORTS=1280 node tests/e2e/automations.spec.mjs
node tests/e2e/bughunt-storefront.spec.mjs                     # as written
node <scratch>/qa-final/tests/e2e/bh-storefront-loadwait.mjs   # scratch copy, networkidle replaced by load
node tests/e2e/bughunt-admin.spec.mjs                          # server without TRUST_PROXY
node tests/e2e/bughunt-admin.spec.mjs                          # server with TRUST_PROXY=1

# Journey, accessibility, basics, motion (scratch scripts, not in repo)
node <scratch>/qa-tools/journey.mjs                            # 375px, 2x screenshots
node <scratch>/qa-tools/a11y-basics.mjs                        # keyboard, axe, basics, reduced motion
node <scratch>/qa-tools/a11y-contrast-focus.mjs                # composited contrast, focus ancestors
node <scratch>/qa-tools/a11y-followup.mjs                      # checkout keyboard path, typing

# Brand grep
grep -rniE "zuhi|hijab" src db package.json public docs

# Lint (not runnable non-interactively, see NOT VERIFIED)
npx next lint < /dev/null
```

Logs: `/tmp/claude-0/s/516389724378/scratchpad/qa-final/logs/` (S1), `.../qa-head/logs/` (S2), `.../qa-final-b9aa945/` (S0 e2e evidence). Screenshots: `/tmp/claude-0/s/516389724378/scratchpad/qa-final/shots/` (26 PNG at 2x plus JSON results).

## Results per suite and viewport

Counts are from the logs. "Pass" means the spec's own PASS/ok lines.

| Suite | Commit | 375px | 1280px | Notes |
|---|---|---|---|---|
| unit (`npm test`) | S0 | 210 run, 200 pass, 0 fail, 10 skipped | (not viewport) | 10 skipped = PostgreSQL tests, `LK_TEST_PG_URL` unset |
| unit (`npm test`) | S1, S2 | 240 run, 229 pass, 0 fail, 11 skipped | (not viewport) | 11 skipped = PostgreSQL tests |
| typecheck (`tsc --noEmit`) | S0, S1, S2 | exit 0 | exit 0 | |
| home.spec | S1 | 10 pages checked, 2 fail | 10 pages checked, 2 fail | Both fails: /contact CSP console error (F-06). Reduced motion and mobile menu checks pass |
| home.spec | S2 | 10 pages, 0 fail | 10 pages, 0 fail | CSP fix verified. Reduced motion (0 hidden reveals) and mobile menu pass |
| shopping.spec | S1 | 40 pass, 0 fail | 40 pass, 0 fail | 80/80 with default widths |
| storefront-conversion.spec | S1 | 23 pass, 0 fail | not run (spec hard-coded to 375px) | Gap: no 1280 run exists for this spec |
| storefront-conversion.spec | S2 | 23 pass, 0 fail | not run | |
| admin.spec | S1 | 59 pass, 0 fail | 59 pass, 0 fail | |
| admin.spec ORDER_FIXTURE=1 | S1 | 9 pass, 0 fail (375px fixture) | n/a | Test COD order placed and moved to Packed in temp data |
| automations.spec | S1 | 32 pass, 0 fail | 32 pass, 0 fail | |
| bughunt-storefront.spec (as written) | S1 | 25 pass, 4 fail | (same run covers 1280) | 4 fails are harness timeouts (see below). EV-01 to EV-09 all pass in the as-written run; BH-18 passes with NEXT_PUBLIC_APP_URL set |
| bughunt-storefront, `load` wait (scratch) | S1 | 28 pass, 1 fail | (same) | BH-04, BH-06, BH-07, BH-12 pass. EV-09 fails only in this variant (harness, see below) |
| bughunt-storefront.spec (as written) | S2 | 25 pass, 4 fail | (same) | Same four harness timeouts |
| bughunt-admin.spec, no TRUST_PROXY | S1 | 37 ok, 1 BUG | (same) | B11 BUG (expected without a trusted proxy, F-05) |
| bughunt-admin.spec, TRUST_PROXY=1 | S1 | 38 ok, 0 BUG | (same) | All checks including B11 pass |
| journey (scratch, 375px) | S1 | 20/20 steps pass | n/a | Order LK-261216-G6W7Q9 (COD, 500 g + 1 kg) placed and moved to Packed |

BH-18 (site-origin check) passes with `NEXT_PUBLIC_APP_URL=http://localhost:3300`. All EV checks pass in the as-written run.

## Real failures (with repro)

### F-01 High: previous-brand strings shipped in `public/sw.js` (rule breach)

- Repro: `grep -ni "zuhi\|hijab" public/sw.js` returns lines 1, 6 and 8 (`"Zuhi Hijabs"` as the service-worker header comment and as fallback push-notification titles).
- Present at S1 (`6e7d0c4`) and S2 (`de15514`).
- Rule: CLAUDE.md "No previous-brand data, names, images, credentials or IDs." This file is served to every visitor and the title shows whenever a push arrives without one.
- Fix (not made, source is out of QA scope): replace with the LK brand (`BRAND` in `src/config/brand.ts`).
- `grep -rniE "zuhi|hijab" src db package.json` is empty at S1 and S2.

### F-02 Medium: label-content-name-mismatch (axe 4.14.1, WCAG 2.5.3, serious)

- Repro: axe WCAG 2.x A/AA on `/shop` at 375px reports 5 nodes, e.g. `a[aria-label="Eucalyptus Honey"]` (visible text includes price and pack). Same violation on `/`, `/cart`, `/checkout`, `/track-order`, `/login` and `/` at 1280 for the header logo link `aria-label="LK Honey Products home"` whose visible text is "LK Honey".
- Impact: voice users say a different name from the one on screen.
- Evidence: `/tmp/claude-0/s/516389724378/scratchpad/qa-final/shots/a11y-basics.json` (axe section, S1).

### F-03 Medium: aria-hidden-focus on the PDP sticky bar (axe, WCAG 4.1.2, serious)

- Repro: axe on `/product/eucalyptus-honey` at 375px. Element: the sticky purchase bar with class `bottom-[calc(4rem+env(safe-area-inset-bottom))]`. It is `aria-hidden` while it contains focusable content.
- Fix: remove `aria-hidden` while the bar is visually shown, or make its controls `inert` when hidden.

### F-04 Medium: text inputs have no explicit focus indicator (WCAG 2.4.7; 1.4.11 at risk)

- Repro: `/checkout` at 375px, Tab to "Full name". Computed style on the input: `outline-style: none`, `box-shadow: none`, border width 0. The only visible change is a 1px grey border (`rgb(140,130,130)`) on the wrapper div.
- Screenshot: `shots/a11y-focus-fullname-375@2x.png`.
- By contrast, the PDP "Add to cart" button shows a 2px solid focus ring (passes).
- Recommend a 2px ring with at least 3:1 contrast against the cream background on `:focus-visible` for all form fields.

### F-05 Medium (deployment): admin lockout reachable by anyone without a trusted proxy (B11)

- Repro: start the production server without `TRUST_PROXY`, run `node tests/e2e/bughunt-admin.spec.mjs`. Result: `BUG B11 ... correct password now answers 429: "Too many attempts ... 15 minute(s)" (11 anonymous bad guesses locked the real user out)`. Same server with `TRUST_PROXY=1`: 38/38 ok.
- Cause: when the app sits behind a reverse proxy without `TRUST_PROXY=1`, every client has the same address, so one shared bucket is used. Any visitor can then lock the owner account for 15 minutes.
- Action for the deployment guide: set `TRUST_PROXY=1` only when a trusted reverse proxy overwrites `X-Forwarded-For`. Not verified on the real host.

### F-06 Medium (fixed in `6e2c4dc`, verified in `de15514`): CSP frame-src blocks the Maps embed

- Repro at `6e7d0c4`: `node tests/e2e/home.spec.mjs` fails with `FAIL /contact @375` and `FAIL /contact @1280`: "Framing 'https://www.google.com/' violates the following report-only Content Security Policy directive: frame-src https://api.razorpay.com https://checkout.razorpay.com".
- `/contact` embeds a Google Maps iframe, but the CSP in `next.config.mjs` `frame-src` did not include Google at that commit. The policy is report-only, so nothing was blocked; the console error is the defect.
- At `de15514` the same spec passes 20/20 pages.

### F-07 Low: admin toasts cover the order-drawer action buttons at 375px

- Repro: `/admin/orders?id=<id>` at 375px, click "Start processing" then "Mark packed". The toasts "Order is now Processing" and "Order is now Packed" overlap the "Mark delivered" / "Cancel order" row.
- Screenshot: `shots/admin-04-order-packed.png`.

### F-08 Low (observation, no threshold in brief): first-load weight

- Measured at S1 with cache disabled, local server: `/` 803 KB in 59 requests (load event 285 ms); `/shop` 863 KB in 66 requests (load event 236 ms).
- Not a failing criterion. For a mobile-first store, a budget (for example under 500 KB first load) is worth setting.

### F-09 Info: previous-brand names in documentation

- `docs/PROJECT_AUDIT.md`, `docs/REUSE_AND_REBUILD_MATRIX.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/DESIGN_SYSTEM.md`, `docs/AGENT_TASK_ASSIGNMENTS.md`, `docs/IMPLEMENTATION_ROADMAP.md` name the previous brand. They describe the old engine and are not shipped to visitors. Scrub or archive before client handover if the rule is applied to docs too.

## Harness issues (not product defects)

- BH-04, BH-06, BH-07, BH-12 (`tests/e2e/bughunt-storefront.spec.mjs`) fail with `page.goto: Timeout 30000ms exceeded`. The spec uses `waitUntil: "networkidle"`. Diagnosis: the document loads in about 0.3 s and every request completes (CDP trace: `/api/settings` answered in ms), but Playwright never sees the network go idle on some pages (BH-04's second page in the same context, and the seeded /cart page). Failures are the same on a fresh server and when each check runs alone. With the same checks changed to `waitUntil: "load"` (scratch copy `qa-final/tests/e2e/bh-storefront-loadwait.mjs`), all four PASS, so the underlying behaviour is not a confirmed product bug. Spec fix: use `load` and explicit waits.
- EV-09 fails only in the `load` variant: the count is read before the client-side filter runs. The as-written spec passes EV-09.
- Order-placement rate limits are per IP and in memory: `place-order` 15/hour (`src/app/api/orders/route.ts:119`) and `create-order` 20/hour (`src/app/api/create-order/route.ts:22`). Several suites on one server from localhost exhaust them and produce "Too many attempts" cascades (the first shared-server admin bug-hunt run showed 9 false BUG lines this way; discarded). Run order-heavy suites on a fresh server.
- Runs made before the server-restart helper was fixed were discarded. The helper once left an old server on :3300, so those results were not from a fresh process. Every result in this report comes from a verified fresh server (`/` returns 200 from the new process, port confirmed free).

## Journey walk (375px, 2x screenshots, S1)

Customer: home, shop, product 500 g, product 1 kg, both lines added, cart drawer, checkout with COD selected and order placed (`LK-261216-G6W7Q9`), confirmation, track order (correct phone, shows COD pending), account and reorder (`/cart?reorder=<id>` adds both lines at current prices with a "prices may differ" notice). Admin: sign in, enable COD in Settings (UI, temp data), dashboard, orders drawer, Start processing, Mark packed (API confirms `status=Packed`), products, coupons, automations flows and queue, settings. 20/20 steps pass.

Console and network during the walk: `401 /api/customers/me` (guest, expected); `404 /api/reorder` on the guest reorder probe (not isolated; the reorder then succeeded); `ERR_ABORTED` on navigation (cancelled by page change); `404 /images/lk/products/*.webp` on admin (known seed images, ignored per brief).

## Accessibility pass (S1, 375px unless stated)

- Keyboard-only add-to-cart: PASS. "Add to cart" reached after 16 Tab stops, focus ring `2px solid rgb(124,87,0)`, Enter adds the line (`lk_cart` has 1 line).
- Keyboard-only checkout: Partial. Tab reaches "Full name" and keyboard typing works (value "Keyboard Test"). Every visible input has an accessible name (0 unnamed). The submit control reached by Tab is "Pay ₹750" (default online payment). The COD radio and the "Place order" button (shown after COD is selected) were not confirmed by Tab. NOT VERIFIED for ordering by keyboard alone.
- Focus visibility: F-04.
- axe WCAG 2.x A/AA, 8 views: F-02, F-03. No other violations reported.
- Contrast, composited over the cream page background, all visible buttons and links with a solid background: lowest per page `/` 6.34, `/shop` 8.04, PDP 5.62, `/cart` 8.04, `/checkout` 6.45, `/track-order` 8.04. All at or above 4.5:1. Primary buttons are all in this range (for example "Track order" dark on cream 17.17:1 in the uncomposited check).
- Note: an earlier uncomposited check flagged the PDP "1 kg" segment at 2.71:1. The control has a 6% alpha background; once composited it is about 5.6:1, so it passes. Recorded to avoid a false finding.

## Lighthouse-style basics (S1, 375px, cache disabled)

- `/`: 0 console errors, 0 failed responses, 803 KB transferred, 59 requests, load event 285 ms.
- `/shop`: 0 console errors, 0 failed responses, 863 KB transferred, 66 requests, load event 236 ms.
- Not a Lighthouse score. No Lighthouse run was done.

## Reduced motion (S1)

- Home with `prefers-reduced-motion: reduce`: `matchMedia` true; 0 running animations after 3 s; all sections fully visible; the stylesheet contains the global block `animation-duration: 0.01ms !important; transition-duration: 0.01ms !important` and `.motion-reduce` utilities.
- Home default: 2 running animations; 12 sections not yet visible at 3 s (scroll reveals).
- Spec results: home.spec "reduced motion: hidden reveals 0" PASS; EV-08 (no running animations on home, shop, PDP, cart, checkout) PASS.

## NOT VERIFIED

- Live Razorpay: keys are not configured on the test server (log: "Razorpay keys are not configured on the server"). Online payment, `verify-payment`, webhook signatures and refunds were not exercised. COD only.
- WhatsApp: no live messages. Automations ran in simulation/dry-run mode ("simulated" and "skipped" counts). Digitechzo gateway and Meta Cloud API not tested.
- SMTP email: not configured on the test server (log: "Order email skipped: Email server (SMTP) is not configured"). Order-confirmation email and test-email endpoint not verified.
- PostgreSQL: 10 (S0, S1) and 11 (S2) PG tests skipped (`LK_TEST_PG_URL` and `LK_TEST_BUGHUNT_PG_URL` unset). Atomic stock decrement, one-order-per-payment, coupon limits under concurrency and DB-backed rate limiting were not verified. JSON store only.
- Lint: no ESLint configuration in the repo. `next lint` opens an interactive setup prompt and exits 1 when run non-interactively. Lint is NOT VERIFIED.
- Browsers and devices: Chromium via Playwright only. No iOS Safari or Android Chrome on real devices.
- Screen readers: not tested. axe-core only.
- Push notifications (service worker `/sw.js`): not exercised end to end.
- storefront-conversion.spec at 1280px: the spec is hard-coded to 375px, so no 1280 run exists.
- Keyboard-only COD selection and placing an order: not confirmed (see accessibility).
- Latest HEAD `de15514`: smoke only. The full matrix ran on `6e7d0c4`. Bughunt-storefront `load` variant and admin trust run were not repeated on `de15514`.
- Uncommitted working-tree changes (HomeHero, HeroScroll, hero-scroll.css, public/images): not tested.
- Hero scroll animation visual quality (T16): not reviewed; only its reduced-motion behaviour on home was checked.
- Production hosting: TLS, HSTS in production, real domain, `TRUST_PROXY` behind the real proxy, real `NEXT_PUBLIC_APP_URL`. Local server only.
- Load and performance at scale (T17): not in scope of this pass.

## Final check table

| Check | Result | Proof |
|---|---|---|
| `tsc --noEmit` (S0, S1, S2) | PASS | exit 0; `logs/tsc.log` (S1) |
| `npm test` (S0) | PASS: 200 pass, 0 fail, 10 skipped (PG) | live repo output at `b9aa945` (qa-final-b9aa945 unit.log) |
| `npm test` (S1, S2) | PASS: 229 pass, 0 fail, 11 skipped (PG) | `logs/unit.log` (S1), `qa-head/logs/unit.log` (S2) |
| Production build (S1, S2) | PASS | `logs/build.log`, `qa-head/logs/build.log` |
| Brand grep `src`, `db`, `package.json` | PASS (empty) | grep at S1 and S2 |
| Brand grep `public/` | FAIL (F-01) | `public/sw.js` lines 1, 6, 8 |
| Brand grep `docs/` | INFO (F-09) | audit and matrix docs |
| home.spec 375 | PASS at S2 (10/10); FAIL at S1 (F-06) | `qa-head/logs/home.log`; `logs/home-alone.log` |
| home.spec 1280 | PASS at S2 (10/10); FAIL at S1 (F-06) | same |
| shopping.spec 375 | PASS 40/40 | `logs/shopping-375.log` |
| shopping.spec 1280 | PASS 40/40 | `logs/shopping-1280.log` |
| storefront-conversion 375 | PASS 23/23 | `logs/conversion.log` |
| storefront-conversion 1280 | NOT RUN (spec is 375-only) | spec header |
| admin.spec 375 | PASS 59/59 | `logs/admin-375.log` |
| admin.spec 1280 | PASS 59/59 | `logs/admin-1280.log` |
| admin.spec ORDER_FIXTURE | PASS 9/9 | `logs/admin-fixture.log` |
| automations.spec 375 | PASS 32/32 | `logs/automations-375.log` |
| automations.spec 1280 | PASS 32/32 | `logs/automations-1280.log` |
| bughunt-storefront (as written) | 25 pass, 4 FAIL (harness timeouts) | `logs/bh-storefront-orig.log` |
| bughunt-storefront, load wait (scratch) | BH-04, 06, 07, 12 PASS; EV-09 harness FAIL | `logs/bh-storefront-loadwait.log` |
| BH-18 with NEXT_PUBLIC_APP_URL | PASS | `logs/bh-storefront-orig.log` |
| EV-01 to EV-09 (as written) | PASS 9/9 | `qa-final/logs/bh-storefront-orig.log` (S1) |
| bughunt-admin without TRUST_PROXY | 37 ok, 1 BUG (B11, F-05) | `logs/bh-admin-notrust.log` |
| bughunt-admin with TRUST_PROXY=1 | PASS 38/38 | `logs/bh-admin-trust.log` |
| Journey 375px, 20 steps | PASS 20/20 | `logs/journey.log`; `shots/` |
| Keyboard add-to-cart | PASS | `logs/a11y-basics.log` (keyboard section) |
| Keyboard checkout | PARTIAL (COD path NOT VERIFIED) | `logs/a11y-followup.log` |
| Focus visible, inputs | FAIL (F-04) | `shots/a11y-focus-fullname-375@2x.png` |
| axe WCAG 2.x A/AA, 8 views | FAIL (F-02, F-03) | `shots/a11y-basics.json` |
| Contrast, primary buttons on cream | PASS (min 5.62:1 composited) | `logs/a11y-contrast-focus.log` |
| Console errors, `/` and `/shop` | PASS (0) | `shots/a11y-basics.json` basics |
| Failed requests, `/` and `/shop` | PASS (0) | `shots/a11y-basics.json` basics |
| Page weight `/` and `/shop` | OBSERVATION (803 KB, 863 KB) | `shots/a11y-basics.json` basics (F-08) |
| prefers-reduced-motion on home | PASS (0 running animations) | `shots/a11y-basics.json` motion; `shots/home-reduced-motion-375.png` |
| Lint | NOT VERIFIED | `logs/lint.log` |
| Mobile 375px coverage | PASS for every suite above | sections above |
| Admin toast overlap 375px | FAIL (F-07, Low) | `shots/admin-04-order-packed.png` |
