# Known issues: accepted or not yet fixed

Every item from the review files that is still open, or was fixed only partly, with why it is accepted for now and what the fix would be. Source reviews (all in the review folder): `final-review.md` (F-xx), `admin-review.md` (A-xx), `admin-bughunt.md` (B-xx, U-xx), `automations-review.md` (N-xx), `storefront-review.md` (S-xx), `storefront-bughunt.md` (BH-xx), `backend-review.md` (HIGH/M/L).

How "status" was decided (2026-12-16): F-xx items were fixed and tested in this pass (`tests/regression-final-review.test.cjs`). For the older reviews, the commit messages say B01-B22/U01-U06, N-01..N-26, S-01..S-33, BH-01..20 and the backend HIGH/M/L items were resolved, and the items below were then re-checked against the current code with targeted searches (not by running the browser). "Open (checked)" means the code still shows the problem. "Not re-checked" means the review text could not be confirmed either way without running the screen: treat it as open until looked at. Nothing here is a Critical or High item.

## 1. Final review (F-xx): not fixed or fixed in part

| id | severity | status | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| F-16 | Low | Open | Needs a verified phone (OTP) or a scheduled job, which is a feature, not a patch. The cap of 3 open COD orders per phone stays; stock is only held while an admin has not cancelled the order. | Phone OTP before COD, auto-cancel unconfirmed COD after N hours, and count open COD orders in the same transaction as the insert. |
| F-17 | Low | Open | Revoked admins still get the empty `/admin` page shell for up to 12 h, but every admin API answers 401 (checked `requireAdmin`), so no data or action is exposed. Edge middleware cannot read the token-version store. | Check the token version in the admin layout (server component); add a per-session id so logout can revoke a stolen cookie; shorter TTL with sliding refresh. |
| F-18 | Low | Fixed except the cart price | `/api/track` now uses `getVerifiedCustomer`; `/api/customers/cart` is rate limited and stores `unitPrice: 0` (the browser price is never trusted). Server-side repricing of the saved cart was not built because nothing reads that price. | If the saved cart is ever shown to staff or used for reminders, reprice it from the catalogue. |
| F-20 | Low | Fixed in part | The category "From the Farm" was renamed ("Our Story"). A **report-only** Content-Security-Policy is sent; it blocks nothing. Enforcing it blind could break Razorpay checkout or the Meta pixel. | Watch the browser console / add a report endpoint for a week on staging, tighten, then rename the header to `Content-Security-Policy`. Move inline JSON-LD to a nonce. |
| F-21 | Low | Open (same as S-25) | Reviews are matched to a product by name text. Renaming a product orphans its reviews, and two products with one name share them. Fixing it needs a data migration and an admin product picker. | Store `product_id` on reviews (the column exists in `db/schema.sql`), backfill by name once, filter by id in the PDP and JSON-LD. |

F-02 note: when no trusted client-IP source is configured the admin login uses a per-email lockout only (5 wrong tries lock that email for 15 minutes, from anywhere). That is the documented fallback; a stranger can still lock the owner out of their own account on such a host. Setting `TRUST_PROXY=1`, `TRUSTED_PROXY_HOPS`, `TRUST_CF=1` or `TRUST_X_REAL_IP=1` restores per-address buckets (see `docs/DEPLOYMENT_GUIDE.md`). Planned: progressive delay instead of a hard lock.

## 2. Decisions and side effects of the final-review fixes

| id | severity | what | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| K-01 | Medium | There is no email-verification flow. Password sign-ups are "unverified", so they see only orders placed while signed in (customer id), not older guest orders that used the same email. Verified = Google sign-in, or a used password-reset link. | Owner decision for now (F-01). Guests and unverified accounts can still use Track order / Buy again with order number + phone or email. | Send a verification email at sign-up; set `customers.email_verified` when the link is used. |
| K-02 | Low | When a Google sign-in meets an **unverified** password account on the same email, that account's password is removed and its sessions end (the Google owner takes it over). A genuine owner who registered with a password and later uses Google must use "Forgot password" to get a password again. | This is what stops a squatter keeping access (F-01). | Verification email (K-01) removes the need. |
| K-03 | Low | `npm run build` with `NODE_ENV=production` now **fails** without `NEXT_PUBLIC_APP_URL` (QA / CI builds need `ALLOW_LOCALHOST_SITE_URL=1`). The server also refuses to start in production without it. | Required by F-12. | None; documented. |
| K-04 | Low | Pictures from an unlisted https host are shown unoptimised (loaded straight from their host) instead of through `/_next/image`. | Keeps pictures an admin pasted working while `IMAGE_HOSTS` defaults to none (F-09). `IMAGE_HOSTS` is read at build time. | List the real image hosts in `IMAGE_HOSTS`, or upload all pictures in the admin. |
| K-05 | Low | "Most ordered" needs a product to have 5 units from Paid or Delivered orders in 180 days, so it will stay empty for a new shop. The 10 minute cache is per server process, and an empty result caused by a database error is cached for 10 minutes too. | By design (F-11): no label without real sales. | Cache only successful reads; share the cache across instances if it ever matters. |
| K-06 | Low | The payment-pending WhatsApp now goes only to numbers with a confirmed opt-in or the signed-in customer's own number, so most guest checkouts get no recovery message. | Messaging an unverified number is a quality-rating and consent risk (F-07). | Phone OTP at checkout, then message verified numbers. |
| K-07 | Low | The shared rate limiter fails open when the database is unreachable (the per-process limit still applies). It is now on automatically on serverless hosts (F-06). | Existing design; a limiter outage must not block orders. | Optional fail-closed mode for login only. |
| K-08 | Low | `getStoreSettingsFromDb({ strict })` makes a pricing quote fail with an error (500) when the settings read fails, instead of pricing with default settings. | Failing is safer than charging with wrong COD/shipping settings (F-05). | None. |

## 3. Admin review (admin-review.md): open or not re-checked

A-01 (manual reviews) and A-22 (role fails closed) are fixed with tests. A-02 (Astryx port) was done for the pages named; the old palette class check on `src/app/admin` and `src/components/admin` is now clean. The items below are the rest that still show in the code.

| id | severity | status | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| A-14 | Low | Open (checked) | Link and table insert still use `window.prompt`; the image insert now asks for alt text. Works, only awkward on phones. | Small Astryx dialog for link and table. |
| A-16 | Medium | Open (checked) | The product slug field is slugified on every keystroke, so a trailing hyphen is removed as it is typed and a multi-word slug like "eucalyptus-honey" cannot be typed key by key. | Slugify on blur / save only; warn that changing a live slug breaks links. |
| A-17 | Medium | Open in part (checked) | Unsaved-edit guard exists, but on a 409 conflict "Reload latest" does `location.reload()` and drops the edits. | "Keep my edits": reload the product and re-apply the changed fields. |
| A-18 | Low | Open (checked) | A legacy product without `variants` opens with a blank "500 g" pack (price empty); saving would make it enquiry-only. Seed products all have packs, so only hand-made old data is affected. | Seed the first pack from `product.price/weight/stock`; confirm pack removal. |
| A-19 | Low | Open | Every order bumps `updatedAt`, so a busy store can give a 409 on a price-only edit. | Ignore order-driven bumps in the conflict token. |
| A-21 | Medium | Open (checked) | No focus/interval check of the admin session: the public GET pages (products, coupons, reviews) answer 200 to an expired session and look empty until a write returns 401. | Poll `/api/admin/auth` on window focus and every few minutes. |
| A-23 | Low | Open | No CI test that every `/api/**` route calls `requireAdmin` unless public. True today by reading. | Add that test (walk `src/app/api`, compare to the middleware public lists). |
| A-24 | Low | Open (checked) | CSRF defence is SameSite=Lax only; no Origin / Sec-Fetch-Site check on admin writes. | Origin allow-list in middleware for non-GET admin API calls. |
| A-25 | Medium | Open (checked) | Admin screens load every order, customer and product in one request and filter in the browser. Fine for hundreds of orders, slow after a few thousand. | Server pagination with `?status=&q=&from=&to=`, server-side dashboard aggregates. |
| A-26 | Medium | Open in part | One `busy` string per screen: a second action can start while another is in flight; payment-status changes have no confirmation. (The skip-step tracking bug is fixed, U04.) | Disable all actions while a request is in flight; confirm payment-status changes ("does not refund"). |
| A-27 | Low | Open (checked) | `?tab=__proto__` passes the `in` check in the orders page and white-screens it from a crafted link (admin only). | `Object.hasOwn(TAB_MATCH, tab)`. |
| A-28 | Low | Open (checked) | Publish/hide toggle PUTs `{id,status}` without `updatedAt` (skips the conflict check); `?filter=` is not validated. | Send `updatedAt`, handle 409, validate the filter. |
| A-29 | Medium | Open (checked) | A failed `/api/products` call on the dashboard shows "Nothing running low". | Treat a failed call as an error state for those cards. |
| A-30 | Low | Open (checked) | Reports "Revenue" includes unpaid COD; the chart caps at 90 days while KPIs cover the whole range. | Relabel "Sales (excl. cancelled/failed)", show paid vs COD pending, disclose or lift the cap. |
| A-31 | Low | Open (checked) | CSV guard misses leading TAB/CR and prefixes negative numbers with a quote; CSV exports are not audited. | Guard `\t`, `\r`; apply only to text columns; log exports. |
| A-38 | Low | Not re-checked | Category delete confirm may not warn about products inside; copy may use developer wording. | Show the product count in the confirm; plain wording. |
| A-42 | Low | Open (checked) | "Remove" on a hero/story image saves at once with no confirm. | AlertDialog before removing. |
| A-43 | Low | Open in part | Team removal now asks for confirmation. No server-side "last Super Admin" guard was found, and passwords are shared privately with no forced change at first sign-in. | Server-side last-admin guard; force password change at first login. |
| A-44 | Low | Open (checked) | The printout is titled "Invoice" but has no GST breakup; uses `window.open` (blocked pop-ups on phones). | Title it "Order receipt" until GSTIN and GST data exist; inline print view. |

All other A-xx items (A-03..A-13, A-15, A-20, A-32..A-37, A-39..A-41, A-45..A-47) no longer match the current code on the points the review named; they were not individually run in a browser.

## 4. Admin bug hunt (admin-bughunt.md)

B01-B22 and U01-U06 are resolved with tests (`tests/regression-admin-bughunt.test.cjs`). The "other lows" paragraph of that report was not covered by an id:

| item | severity | status | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| `/api/orders` stats.totalRevenue counts Refunded orders; the dashboard excludes them | Low | Open (checked) | Only the stats object is affected; the dashboard shows the right number. | Exclude Refunded in the route, one shared helper. |
| CSV cells starting with TAB/CR are not neutralised | Low | Open (= A-31) | See A-31. | See A-31. |
| Revenue-per-day chart capped at 90 days | Low | Open (= A-30) | See A-30. | See A-30. |
| Seed product images `/images/lk/products/*.webp` do not exist (404 in the admin customers page); the storefront falls back to the illustration | Low | Open (checked: `public/images/lk` is missing) | The real LK photos have not arrived (`docs/CLIENT_PENDING_INFORMATION.md`). | Add the photos, or remove the seed image paths until then. |
| Admin login always redirects to `/admin/dashboard` (no return to the page being edited after expiry) | Low | Open (checked) | Unsaved edit is lost on expiry anyway. | `?next=` on the login page for same-origin admin paths. |
| Middleware serves admin page shells to a revoked session | Low | Open (= F-17) | See F-17. | See F-17. |

## 5. Automations review (automations-review.md)

N-01..N-26 are resolved (`tests/regression-automations-review.test.cjs` covers all except N-19, N-22, N-23, N-25). Still showing in the code:

| id | severity | status | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| N-19 | Low | Open (checked) | Leftover fashion field names (`shade`, `shadeHex`, `tone`) remain in the notify-me data model and the back-in-stock context (`shade: "Standard"`). Not customer-visible; `grep zuhi\|hijab` is clean. | Rename to neutral names with a one-time data migration. |
| N-22 | Low | Open (checked) | The marketing-role queue API returns full phone numbers and message text. Role-gated. | Mask numbers in list rows; reveal on open. |
| N-23 | Low | Fixed in part | Default rules are seeded with insert-if-absent. A deleted default rule is never re-seeded, by design. | None. |

## 6. Storefront review and bug hunt (storefront-review.md, storefront-bughunt.md)

S-01..S-33 and BH-01..BH-20 are resolved except:

| id | severity | status | why accepted | planned fix |
| --- | --- | --- | --- | --- |
| S-10 | Medium | Accepted | Product cards use the drawn jar until real photos exist. It carries a visible "Illustration" tag (CLAUDE.md: never present it as the real pack). | Replace with the client's photos (`docs/CLIENT_PENDING_INFORMATION.md`). |
| S-17 | Medium | Open (checked) | Both the mobile and desktop hero images use `priority`, so the browser preloads both. | One `<picture>` / `sizes`-driven image, or `priority` on the visible one only. |
| S-25 | Low | Open (= F-21) | See F-21. | See F-21. |
| S-27 | Low | Accepted | The remaining inline `style` props are computed widths, transforms and animation delays, which classes cannot express. | None. |
| BH-17 | Low | Open (checked) | JSON-file mode only: a `usageLimit: 1` coupon can be redeemed twice by parallel COD orders (no file lock in the coupon store). The Postgres path locks the coupon row. Production uses Postgres. | Wrap the JSON redemption in `withFileLock`. |
| BH-19 | Low | Not re-checked | Unknown `/product/x` and `/category/x` may answer HTTP 200 with `noindex` (soft 404) on the dev server. | Verify on a production build; move streaming `loading.tsx` below the not-found check. |
| Observations | Low | Open | Checkout accepts a pincode that does not match the state (110001 with Tamil Nadu) and `a@b.c`-style emails; the free-delivery and COD limits compare the pre-discount subtotal (documented in `shipping.ts`, to confirm with the client). | Pincode-to-state check; confirm the threshold rule with Kishore. |

## 7. Backend review (backend-review.md)

The HIGH, M and L items were fixed in `c2c6307` and later tests; HIGH-1 (orders by email/phone) is now tightened further by F-01. Review coverage gaps still stand: `meta-capi`, `meta-event`, `push`, `popups`, `announcements`, `blog` routes and the markdown sanitiser were listed as not reviewed (the rich-html sanitiser was reviewed later in S-18, and automations in N-xx). Planned: a short review of the remaining routes before launch.

## 8. Not verified in this pass

Nothing was built (`next build` is not run here) and no screen was opened at 375 px. The UI copy edits (account empty state, Reorder text, blog and popup placeholders) and the `unoptimized` image prop are covered by source-level tests only. Do a visual check of `/account`, `/track-order` and the home page before release.

## Generated product artwork (added with the scroll hero)
- `public/images/lk/products/{eucalyptus,wild-forest,kashmir-saffron}-honey.webp` and the hero layers in
  `public/images/hero/` are generated/composited artwork built from the client's label design. Each page that
  sells (home collection, shop, product page) says so once with `PackNote.tsx`; the line goes away by itself when every
  picture shown is an uploaded photo. Replace with real photography once it is available.
- **Label vs. catalogue mismatch:** every generated jar shows "Net Wt. 1200g", but the catalogue sells 500 g and 1 kg
  packs. Confirm the real pack sizes with Kishore, then regenerate the artwork or change the catalogue.
- The labels also print "100% PURE & NATURAL". That is the client's own packaging text; site copy must not repeat
  purity claims until certificates are supplied (see `CLIENT_PENDING_INFORMATION.md`).
- Honey Mixed Nuts still uses the drawn jar fallback (no artwork yet).

## From final QA (docs/TESTING_REPORT.md)
- Fixed after QA: service worker brand text (F-01), label-in-name on logo and product-card links (F-02), PDP sticky bar
  `aria-hidden` on a focusable control (F-03, now `inert`), visible focus ring on text fields (F-04), CSP frame-src for
  the contact map (F-06). axe (WCAG 2.x A/AA) re-run on 8 page/viewport pairs: 0 violations.
- Open, deployment: without `TRUST_PROXY=1` behind a proxy all visitors share one login-lockout bucket (F-05).
  Set `TRUST_PROXY=1` only behind a proxy that overwrites `X-Forwarded-For` (see DEPLOYMENT_GUIDE.md).
- Open, low: admin success toasts overlap the order-drawer action buttons at 375px (F-07).
- Open, observation: first-load weight about 0.8 MB on `/` and `/shop` (F-08); the scroll hero adds about 0.9 MB of
  lazy/hidden layers. Consider a budget and AVIF after real artwork lands.
- Not verified: lint (no ESLint config), keyboard-only COD checkout, storefront-conversion spec at 1280, Postgres path,
  real devices and screen readers.

- **Nuts story artwork:** the jar layers are AI composites; the label prints "Net Wt. 350gm" and "Pure Natural Honey" (client packaging text, shown as supplied). The lid and falling pieces are illustrative only. The jar images crossfade only above the label so the real label never doubles. NOT VERIFIED: fresh code review and bug hunt of NutsScroll, reduced-motion screenshot, 1920 width.

## Hero and nuts review (2026-12-16, fresh reviewer; fixes applied by lead)
Fixed: landscape headline hidden behind the header (copy top now 92px), "Illustrative artwork" note hidden under the phone tab bar (raised; darker; moved right in landscape), `sin()` wobble and `abs()` splash now degrade gracefully (`@supports`, parabola), `vh` fallback before `svh`, nut pieces fall with `transform` (no `top` animation), real clockwise twist on the lid, reduced-motion on then off re-attaches the scroll driver, tablet-portrait nuts art no longer behind the buttons, five unused image files removed.
Open (not fixed): slow-network first paint shows plain art backdrop until images arrive; many `will-change` layers (low); landscape phones show a small jar (art is 215x250 px); iOS Safari address-bar collapse (JS uses innerHeight, CSS uses svh) NOT VERIFIED on a real device; 320px header wordmark touches the search icon (header, out of hero scope); no automated test for the scroll stories yet; the nuts label text ("Net Wt. 350gm", "Pure Natural Honey ...") is inside AI artwork and needs client sign-off.
Full report: docs/REVIEW_HERO_2026-12-16.md (in the reviewer worktree branch).
## Deployment + demo data (Vercel POC, 2026-12-16)
- D-01 Low: on a serverless host without `DATABASE_URL` writes fail with a clear server log ("No database is configured"), but most routes show their generic error text to the user, not that message (routes are not owned by the data layer). Fix: map `StorageNotConfiguredError` (status 503) in routes.
- D-02 Low: the upload route returns 500 (not 503) with "Image storage is not set up" when there is no database on Vercel.
- D-03 Low: the in-app automation ticker (`src/instrumentation-node.ts`) does not switch itself off on Vercel; set `AUTOMATION_TICKER=off`. The Vercel Cron in `vercel.json` is daily (Hobby limit), so simulated queue items are processed once a day unless the owner presses "Run now"; Pro: `*/5 * * * *`.
- D-04 Low: demo coupons (DEMO10, DEMOWELCOME) are active and could be typed at checkout by anyone who guesses them until `npm run db:purge-demo`. They are never shown on the site.
- D-05 Info: `npm run db:seed-demo` replaces the whole demo set (status changes made to demo orders during a walkthrough are reset).
- NOT VERIFIED: a real Supabase transaction pooler (PgBouncer/Supavisor) connection; verified only against a local Postgres 16 (direct). Pool settings for port 6543 are covered by existing unit tests.

## QA run 3 (2026-12-16): triage
- storefront-conversion failure: NOT a regression. The spec needs ADMIN_EMAIL/ADMIN_PASSWORD (it creates WELCOME10 through the admin API); it now exits with a clear message if they are missing. 23/23 pass with them, on HEAD and on the commit before the typography merge.
- Fixed: nuts product image path (404 on inventory/product edit), demo coupons are seeded Inactive so a guest cannot redeem DEMO10 on the storefront (F-H), "This week" tile renamed "Last 7 days", KPI tile labels and hints wrap instead of clipping at 375px, unit tests run with --test-concurrency=1 so Postgres tests stop dropping each other's tables (F-G).
- Not reproduced: "Illustrative artwork" note covered by the bottom bar at 768 on the nuts story at p=0 (measured on a dev server: note at y 931-948, topmost element is the note).
- Open (Low): order-drawer toast covers Subtotal/Total rows at 375 (F-F, variant of F-07); cart page calls /api/products 3x per load; bughunt-storefront BH-04/06/07/12 use networkidle and time out by harness design (use load); bughunt-admin U01 harness clicks a non-clickable span.
- NOT VERIFIED: lint (no ESLint config), axe/keyboard (a11y-basics.mjs not in repo; storefront agent ran an ad-hoc axe: 0 violations on 5 pages at 375 and 1280), live Razorpay/SMTP/WhatsApp, Supabase pooler, real devices, 1920 width.

## Storefront redesign: review + bug hunt (2026-12-28)
All Critical/High/Medium findings fixed except those below. Open:
- Phone Back button leaves the page instead of closing an open menu, search or cart sheet (Low).
- At 200% browser text size the phone hero headline runs under the header and tab labels crowd (Low; buy bar and pack picker now wrap).
- Jar artwork prints "Net Wt. 1200g", a licence number and a nutrition table; packs sold are 500 g and 1 kg. Labelled "Illustrative image"; needs client photos before launch.
- Benefit wording needs the client's FSSAI adviser before launch.

## ChatGPT image set (2026-12-28, 17 files)
- Used: 4 serving photos, hibiscus drink and flower, honeycomb, story, gift, bee with parcel, closed and open parcel, date, fig, pumpkin seeds. All marked "Illustrative image" where a jar or place could be mistaken for LK's own.
- Not used: `hibiscus-jar.png` (its label shows licence 22425388000686, a Madurai address, a nutrition table and 1200g; the eucalyptus art shows a different licence, 22425586000245, so these look invented) and `hibiscus-petals.png` (no place needs it).
- The small print on the gift and open-parcel labels is blurred for the same reason. Replace with client photos before launch.
- Date, fig and pumpkin seeds in the picker are common pairings, not a statement of LK's recipe.

## Logged 28 Dec 2026 (bug hunt, Low)

- Phone at 200% text size, 360 px wide: on the home hero the tab bar covers the WhatsApp button until you scroll, and the headline covers part of the jar. The space kept for the text is a fixed height.
- Pressing "Shop" in the menu while the shop list is filtered keeps the filters although the address says `/shop`.

## Pictures that need real photos before launch (review, High)

- The generated jar pictures carry an earlier label: "PURE", "100% PURE & NATURAL", nutrition tables and 1200 g. LK sells 500 g and 1 kg, and the claims are not proven.
- The Honey Mixed Nuts jar picture says "Pure Natural Honey" and shows walnuts, which the final label does not list. The page text gives the label's ingredients and the nut warning.
- The Eucalyptus lid seal is LK's own artwork and says "PURE HONEY". Kept unchanged; the FSSAI adviser should confirm the word.
- The nuts picker has no picture of dry kiwi, so kiwi is only in the text.
