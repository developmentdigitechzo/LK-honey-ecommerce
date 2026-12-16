# TASKS

Ownership and detail: docs/AGENT_TASK_ASSIGNMENTS.md. Each task goes Builder → Code Reviewer → Bug Hunter → Fixer → QA.

| ID | Task | Owner | State |
|---|---|---|---|
| T1 | Repository audit, ADRs, reuse matrix, roadmap, client pending list | Auditor | Completed |
| T2 | Astryx lk-honey theme, layout shell, globals, brand primitives, DESIGN_SYSTEM.md | Design system | Review Required |
| T3 | Remove previous-brand modules; LK catalogue, purchasability, admin bootstrap, schema, payment/order hardening, backend tests | Backend | In Progress |
| T4 | Illustrative imagery (Gemini) + IMAGE_PROMPTS.md | Imagery | Blocked (Gemini quota 0; postponed by founder) |
| T5 | Homepage (hero, featured, story, trust, WhatsApp CTA) + motion | Storefront | In Progress |
| T6 | Shop, PDP (size selector), cart drawer, checkout, order confirmation + tracking | Storefront | In Progress |
| T7 | About, contact (map), policy pages | Storefront | In Progress |
| T8 | Admin: dashboard, products/variants/stock, orders, customers, coupons, banners, reviews, settings, reports | Admin | In Progress |
| T9 | Independent code review + bug hunt + Playwright QA, TESTING_REPORT.md | QA (fresh) | Not Started |
| T10 | DEPLOYMENT_GUIDE.md + release checklist | Release | Not Started |

## Wave 3 (POC to ~95%, integrations excluded: WhatsApp API, Razorpay live, AI APIs)

| ID | Task | Owner | Status |
|---|---|---|---|
| T11 | Storefront review + bug hunt fixes (S-01..S-33, BH) | Builder (storefront) | In Progress |
| T12 | Conversion features: reorder, size helper, cross-sell, recently viewed, coupons nudge, gift note, refill opt-in | Builder (storefront) | In Progress |
| T13 | Automations module: flows, templates, queue, results, simulation mode, refill reminders | Builder (automations) | In Progress |
| T14 | Port remaining admin pages to Astryx, admin review High/Medium fixes | Builder (admin port) | In Progress |
| T15 | Admin bug hunt fixes | Fixer | Not Started |
| T16 | Hero scroll animation (bee, honeycomb, honey into jar) | Builder (motion) | Done for the main hero (HeroScroll.tsx, hero-scroll.css; checked at 320/375/667x375/768/1024/1280/1920 and reduced motion). Honey Mixed Nuts scroll story built (HoneyNutsStory.tsx, NutsScroll.tsx, nuts-scroll.css; checked at 320/375/667x375/768/1280). Fresh review and bug hunt still pending |
| T17 | Scale and performance: caching, DB indexes, pool, load test on production build | Builder (perf) | Not Started |
| T18 | Final QA, TESTING_REPORT, DEPLOYMENT_GUIDE, release checklist | QA + Release | Not Started |
