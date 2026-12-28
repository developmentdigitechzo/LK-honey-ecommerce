# LK Honey Products: e-commerce (Digitechzo)

Premium D2C store for **LK Honey Products** (KTC Nagar, Tirunelveli). Client contact: Kishore.
Built from a proven commerce engine (cart, checkout, Razorpay, orders, admin, coupons, CRM, WhatsApp automations).
Requirements source of truth: the LK requirements brief (Claude Doc) summarised in `docs/CLIENT_PENDING_INFORMATION.md` and `src/config/brand.ts`.

## Stack (decided, see docs/ARCHITECTURE_DECISIONS.md)
- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 3.
- **Astryx design system** (`@astryxdesign/core`) with the custom `lk-honey` theme. See `AGENTS.md` and the `astryx-ui` skill (`~/.claude/skills/astryx-ui/SKILL.md`). Prefer Astryx components; use theme tokens, never hard-coded colours.
- PostgreSQL via `pg` (`DATABASE_URL`; works with Supabase Postgres). Without a DB the app falls back to JSON files in `src/data/` (dev/demo only, not durable on serverless).
- Razorpay (test mode until the client's KYC'd keys arrive).

## Commands
- `npm run dev` · `npm run build` · `npx tsc --noEmit` · `npm run lint`
- Tests: `npm test` (see `tests/`).

## Rules
- Brand, contact and prices live in ONE place: `src/config/brand.ts` (identity) and the product store (`src/data/custom-products.json` seed / `products` table). Never hard-code them in components.
- **Never invent** prices, stock, health benefits, certifications, reviews or ratings. Pending items stay empty/configurable. Honey Mixed Nuts price is pending: enquiry-only (WhatsApp), not purchasable.
- Benefit wording (founder asked for it, 2026-12-28) lives only in `src/lib/honey-benefits.ts`: general sourced facts about honey plus the cautions. No treat/prevent/cure claims, no LK-specific values. Pending FSSAI adviser review.
- AI-generated visuals are illustrative only: never present them as photos of the actual LK packaging.
- No previous-brand data, names, images, credentials or IDs. `grep -ri "zuhi\|hijab" src` must stay empty.
- Never commit secrets or `.env`. Runtime JSON data (orders, customers, kv) is git-ignored.
- Mobile first (test at 375px), every state (loading/empty/error/success), respect `prefers-reduced-motion`.

## Definition of Done (Rule Zero)
Never say done/fixed/working unless: code review passed (no open Critical/High), bug hunt ran and bugs fixed or logged, tests for the change exist and ran this session (show command + result), build/typecheck/lint pass, mobile viewport checked for UI changes. Otherwise write "NOT VERIFIED: <reason>".
