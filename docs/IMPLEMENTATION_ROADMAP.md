# Implementation roadmap: LK Honey Products

Rule Zero applies to every task: nothing is "done" without code review (no open Critical/High), bug hunt, tests that ran this session (command + result), build/typecheck/lint passing, and a 375 px check for UI work. Otherwise write "NOT VERIFIED: reason".
Owners follow `docs/AGENT_TASK_ASSIGNMENTS.md` (1 Architect/Auditor, 2 Design System, 3+4 Storefront+Motion, 5 Backend, 7 Admin, 8 QA/Security/Perf, 9 Imagery, Lead = fixer/integrator). Findings referenced (S1 etc.) are in `docs/PROJECT_AUDIT.md`.

## Wave 1: audit, design system, backend isolation, imagery (in progress)

| # | Task | Owner | Acceptance criteria |
|---|---|---|---|
| 1.1 | Audit, ADRs, matrix, roadmap, client list | 1 | Five docs in `docs/`; lead reviews; ADRs marked for approval |
| 1.2 | `lk-honey` Astryx theme, tokens, fonts, motion primitives, layout shell | 2 | `docs/DESIGN_SYSTEM.md`; `next build` passes; no hex colours outside theme; reduced-motion honoured |
| 1.3 | Remove all REMOVE rows of the matrix (lib, api, pages, components, data, public images, tests) | 5 | `grep -ri "zuhi\|hijab\|ilai" src` empty; `tsc --noEmit` and `next build` pass; middleware allow-lists match remaining routes |
| 1.4 | `src/config/brand.ts` (ADR-7) and literal-string guard test | 5 | No phone, domain, pixel ID or brand string outside config; guard test fails on violation |
| 1.5 | Security blockers: env-bootstrapped admin (S1), mandatory `SESSION_SECRET` (S2), public lookup returns `{exists}` only (S3), neutral seed data, no PII in git (S9), no default pixel (S8) | 5 | Production boot fails without `SESSION_SECRET`/admin env; unit tests for each; `src/data/**` runtime files git-ignored |
| 1.6 | LK catalogue: 4 products, 500 g/1 kg variants, `enquiryOnly` for Mixed Nuts, stock untracked (ADR-6) | 5 | Server rejects enquiry-only in cart/checkout; variant price/stock tests |
| 1.7 | Commerce hardening: atomic stock, payment idempotency by DB constraint, amount assertion, coupon usage limits, COD flag | 5 | Concurrency tests (two parallel finalize calls create one order; last unit sells once); coupon limit test |
| 1.8 | Clean schema `db/schema.sql`, kv rename, password resets to DB | 5 | Fresh Postgres boots from schema only; no lazy DDL for core tables |
| 1.9 | Illustrative imagery in `public/images/lk/` and `docs/IMAGE_PROMPTS.md` (ADR-8) | 9 | WebP, size budget per image, prompts logged, no fake packaging |
| 1.10 | Process the 3 description images and transcribe the 47 s voice note | Lead | Content and requirements extracted into docs; discrepancies raised with client |
| 1.11 | Send client pending-information message | Lead (human) | Message sent; answers tracked in `CLIENT_PENDING_INFORMATION.md` |

Wave 1 exit gate: build/typecheck green, tests for 1.5 to 1.7 passing, ADR-2 and ADR-5 decisions requested from founder/client.

## Wave 2: storefront, motion, admin (parallel after Wave 1 lands)

| # | Task | Owner | Acceptance criteria |
|---|---|---|---|
| 2.1 | Home (hero, product highlights, trust, story, reviews only if real, WhatsApp CTA), static/ISR | 3+4 | LCP image optimised; first-load JS under 150 kB; no `force-dynamic` |
| 2.2 | Shop with filters (type, size, price), sort, search | 3+4 | Works at 375 px; empty/loading/error states; filter state in URL |
| 2.3 | PDP with 500 g/1 kg selector, price per size, stock state, enquiry-only variant, certificates block when uploaded | 3+4 | Selector changes price and cart line; JSON-LD valid; no invented claims |
| 2.4 | Cart drawer/page, checkout (UPI/cards via Razorpay test, COD only if flag on), coupon box | 3+4 | End-to-end test payment in test mode; server total equals displayed total; coupon limits enforced |
| 2.5 | Order confirmation and guest-friendly tracking (order id + phone/token) | 3+4, 5 | Page shows status New/Packed/Shipped/Delivered with timestamps; no PII to unauthenticated users beyond the order |
| 2.6 | About, Contact (map, WhatsApp, form), policy pages (draft until client answers) | 3+4 | Content from `brand.ts`; policies flagged "draft" until approved |
| 2.7 | Floating WhatsApp button on every page; system status UI (loading, toasts, offline/payment states) | 3+4 | Visible on mobile without covering CTAs; reduced-motion respected |
| 2.8 | Motion language (reveals, hover, cart feedback) | 2, 3+4 | Transform/opacity only; no cursor effects |
| 2.9 | Admin: dashboard sales summary, products with per-size price/stock, orders with status flow, coupons, home banners, customers, reviews, settings, team | 7 | Role gating verified; mobile usable at 375 px; every action audited |
| 2.10 | Order notifications: confirmation email (SMTP) and WhatsApp (provider per client answer) | 5 | Dry-run test; failure never blocks order; consent text correct |
| 2.11 | SEO: metadata, sitemap/robots from `brand.ts`, Product/Organization/LocalBusiness JSON-LD (escaped), GA4 and optional Meta Pixel behind env | 3+4 | Rich Results test clean; no analytics when env unset |

Wave 2 exit gate: full purchase flow works in Razorpay test mode on staging; admin can run an order from New to Delivered.

## Wave 3: QA, security, performance, docs, deploy prep

| # | Task | Owner | Acceptance criteria |
|---|---|---|---|
| 3.1 | Independent code review and bug hunt | 8 | `docs/TESTING_REPORT.md`; no open Critical/High |
| 3.2 | Playwright flows at 375 px and desktop: browse, filter, PDP size switch, cart, coupon, checkout (test), order tracking, admin order update | 8 | Suite committed with `npm test`; results shown |
| 3.3 | Security pass: authz matrix on every route, upload validation (magic bytes, no SVG), rate limiting on shared store, OAuth `state`, headers (CSP, HSTS), secrets scan | 8, 5 | Zero Critical/High; `npm audit` reviewed |
| 3.4 | Performance: `next/image` optimisation on, WebP, Lighthouse mobile budgets (Performance >= 85, SEO >= 95, A11y >= 95), bundle review | 8, 3+4 | Report with before/after |
| 3.5 | Accessibility and reduced motion | 8 | axe clean on key pages |
| 3.6 | Deploy prep: Vercel project, env var template, DB migration run, Vercel Cron for worker, storage bucket, `noindex` on staging, backup plan | Lead | Staging deploy reproducible from README; ADR-2 confirmed |
| 3.7 | Docs: README, operator guide for Kishore (orders, stock, coupons, banners), runbook, env reference | 1, Lead | A non-developer can complete the daily tasks from the guide |
| 3.8 | Client review round and sign-off | Lead (human) | Written approval of content, policies, prices |

## Human-only go-live checklist

None of these can be done by an agent. Each needs the client or founder.

- [ ] Razorpay: client account KYC complete; live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; live webhook created at `https://<domain>/api/razorpay-webhook` with `RAZORPAY_WEBHOOK_SECRET`; one real low-value payment and refund tested.
- [ ] Domain purchased/transferred; DNS pointed to Vercel (or host); SSL active; `NEXT_PUBLIC_APP_URL` set; www/non-www redirect decided.
- [ ] Production Postgres created (Supabase or other) and `DATABASE_URL` (pooler URL) set; schema applied; backups enabled and a restore tested.
- [ ] Object storage bucket created and its keys set.
- [ ] `SESSION_SECRET` (random 48+ bytes) set; initial admin email and a strong password set via env; admin password changed after first login; default demo credentials do not exist.
- [ ] SMTP account (domain mailbox or provider) configured; test order email received; SPF/DKIM set on the domain.
- [ ] WhatsApp: either provider/Business API approved with templates (order confirmation, shipped, delivered) or confirmed to run on click-to-chat only; admin alert number set.
- [ ] Google Analytics 4 property ID, Search Console verified, sitemap submitted; Meta Pixel and Conversions API token only if ads are run; Google Business Profile link added later.
- [ ] Final copy and legal: FSSAI number, GSTIN, GST wording, return/shipping/privacy/terms approved by the client; certificates uploaded; real photos replace illustrative visuals.
- [ ] Final prices, stock, delivery charges and areas entered and verified by the client.
- [ ] `CRON_SECRET` set and Vercel Cron schedule active; `GEMINI_API_KEY` only on the developer machine and, if admin AI helpers are kept, in server env.
- [ ] Staging `noindex` removed only at launch; `robots.txt` and sitemap verified on the live domain.
- [ ] Founder go/no-go after QA report; named person responsible for monitoring the first 48 hours of orders.
