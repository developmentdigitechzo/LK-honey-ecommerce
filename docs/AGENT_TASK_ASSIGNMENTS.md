# Agent task assignments and file ownership

Lead orchestrator: main Claude Code session. Agents share one working tree, so **file ownership is strict**: an agent edits only the paths it owns. If it needs a change elsewhere, it reports the exact file, change and reason to the lead. Agents do not commit; the lead reviews and commits.

Pristine reference copy of the previous engine (read-only, for audit and comparison): `/tmp/claude-0/s/516389724378/scratchpad/zuhi`.

Status values: Not Started · In Progress · Blocked · Review Required · Testing · Completed.

## Wave 1 (parallel)

| # | Agent | Owns (may edit) | Deliverable | Status |
|---|---|---|---|---|
| 1 | Product Architect & Auditor (read-only on code) | `docs/PROJECT_AUDIT.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/REUSE_AND_REBUILD_MATRIX.md`, `docs/IMPLEMENTATION_ROADMAP.md` | Audit + architecture decisions | In Progress |
| 2 | Brand Identity & Astryx Design System | `src/theme/**`, `astryx-themes.*`, `src/app/layout.tsx`, `src/app/globals.css`, `tailwind.config.ts`, `src/components/brand/**` (new primitives: Logo, Section, motion helpers), `docs/DESIGN_SYSTEM.md` | `lk-honey` Astryx theme, tokens, fonts, global CSS, motion primitives, layout shell providers | In Progress |
| 5 | Backend, Data Isolation & Commerce | `src/lib/**`, `src/app/api/**`, `src/types/**`, `src/data/**`, `src/middleware.ts`, `src/instrumentation*.ts`, `db/**` (schema SQL), `scripts/**`, `.env.example`, `tests/**` (backend tests), `package.json` scripts | Remove previous-brand modules, LK catalogue & variants, purchasability rules, secure admin bootstrap, clean schema, payment/order hardening, LK message templates | In Progress |
| 9 | Imagery (Gemini) | `public/images/lk/**`, `docs/IMAGE_PROMPTS.md` | Illustrative hero, category, banner, story and product visuals (WebP) | In Progress |

Wave-1 removal of previous-brand **pages and components** is also owned by agent 5 (delete only, plus minimal import fixes); agent 2 owns `layout.tsx`, so agent 5 reports layout changes instead of making them.

## Wave 2 (parallel, after wave 1 lands)

| # | Agent | Owns | Deliverable |
|---|---|---|---|
| 3+4 | Storefront + Motion | `src/app/(non-admin, non-api pages)/**`, `src/components/home/**`, `src/components/shop/**`, `src/components/common/**`, `src/components/checkout/**`, `src/context/**` | Premium homepage, shop, PDP, cart drawer, checkout UI, order tracking, about/contact/policies, motion language |
| 7 | Admin Dashboard | `src/app/admin/**`, `src/components/admin/**`, `src/context/AdminAuthContext.tsx` | Clean LK admin: dashboard, products/variants/stock, orders, customers, coupons, banners, reviews, settings, reports |

## Wave 3

| # | Agent | Deliverable |
|---|---|---|
| 8 | QA, Security & Performance (fresh, did not write code) | Code review + bug hunt + Playwright flows at 375px and desktop → `docs/TESTING_REPORT.md` |
| — | Fixer (lead) | Root-cause fixes + regression tests |
