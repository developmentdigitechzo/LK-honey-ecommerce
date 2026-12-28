# Reuse and rebuild matrix

Source: pristine engine `/tmp/claude-0/s/516389724378/scratchpad/zuhi` (see `docs/PROJECT_AUDIT.md`).
Classes: **REUSE** (as-is), **MODIFY** (reuse with modifications), **REBUILD**, **REMOVE**, **CONFIRM** (needs client confirmation before a decision).
Each row is one module (file or tight file group). Paths are relative to `src/` unless noted. A summary with counts is at the end.

## A. `src/lib`

| Module | Class | Reason |
|---|---|---|
| `lib/db.ts` | MODIFY | Pool is fine; rename default DB, enable TLS verification, make errors visible instead of returning `[]` |
| `lib/kv-store.ts` | MODIFY | Good document store with atomic `kvClaim`; rename table `zuhi_kv` to `kv_store` |
| `lib/session.ts` | MODIFY | HMAC cookie sessions are fine; remove hard-coded/derived secret fallback, rename cookies, require `SESSION_SECRET` |
| `lib/password.ts` | REUSE | scrypt hashing with constant-time compare, no brand coupling |
| `lib/permissions.ts` | MODIFY | Role/section model is good; replace section list with LK admin sections |
| `lib/team.ts` | REUSE | Team logins with roles on kv; fine for staff accounts |
| `lib/audit.ts` | REUSE | Audit trail is generic and useful |
| `lib/admin-auth-store.ts` | REBUILD | Hard-coded default admin hash and JSON credential file; replace with env-bootstrapped admin, fail closed |
| `lib/rate-limit.ts` | REBUILD | In-memory, spoofable IP; needs shared store and trusted-proxy IP handling |
| `lib/razorpay.ts` | REUSE | Correct HMAC verify with constant-time compare |
| `lib/pricing.ts` | MODIFY | Server-side pricing is the core; drop combos/bundles/tiers, add enquiry-only and explicit variant resolution |
| `lib/pending-checkouts.ts` | MODIFY | Right design; make claim atomic, cleanup deterministic |
| `lib/order-service.ts` | MODIFY | Keep structure; fix idempotency (DB constraint/kvClaim), atomic stock, remove loyalty/combo/engagement hooks |
| `lib/orders-store.ts` | MODIFY | Add `Packed`/`New` statuses, guest tracking lookup, DB-side queries instead of load-all |
| `lib/products-store.ts` | MODIFY | Heavy rework: variant sizes 500 g/1 kg, enquiry-only, atomic stock, drop shades/tiers/combos; remove seed top-ups |
| `lib/categories-store.ts` | MODIFY | Reuse for honey types; remove hijab seeds |
| `lib/customers-store.ts` | MODIFY | Reuse CRM and Google sign-in; remove petals/birthday/style fields; fix PII lookup |
| `lib/coupons-store.ts` | MODIFY | Add usage limit, per-customer limit, start date; keep evaluation rules |
| `lib/reviews-store.ts` | MODIFY | Keep moderation; add verified-buyer flag, no seeded reviews |
| `lib/store-settings.ts` | MODIFY | Keep settings store; replace hijab shipping tiers and defaults, encrypt SMTP secret |
| `lib/shipping.ts` | REBUILD | Built on hijab/handbag/accessory categories and Tamil Nadu hijab-count tiers; LK needs weight/pincode/flat rules (terms pending) |
| `lib/bulk-pricing.ts` | REMOVE | Quantity price tiers not in brief |
| `lib/validation.ts` | REUSE | Customer detail validation is generic |
| `lib/mailer.ts` | REUSE | SMTP wrapper |
| `lib/order-email.ts` | MODIFY | Invoice/confirmation email layout good; replace brand copy and add LK data |
| `lib/restock-email.ts` | CONFIRM | Back-in-stock email; keep only if client wants notify-me |
| `lib/password-resets.ts` | MODIFY | Move storage from JSON file to kv/DB so it works on serverless |
| `lib/uploads-store.ts` | REBUILD | BYTEA-in-Postgres uploads; replace with Supabase Storage/Vercel Blob |
| `lib/compress-image.ts` | REUSE | Client-side image compression for admin uploads |
| `lib/markdown.ts` | CONFIRM | Only needed if blog is kept |
| `lib/rich-html.ts` | CONFIRM | Whitelist sanitizer; keep only with blog, add tests |
| `lib/site-content.ts` | MODIFY | Popups/announcement bar and blog content; keep announcement bar, drop popups unless asked |
| `lib/site-images-store.ts` | MODIFY | Home banners editable from admin (brief requires banners); re-seed |
| `lib/messages-store.ts` | REUSE | Contact form inbox |
| `lib/subscribers-store.ts` | MODIFY | Newsletter list; trim campaign features |
| `lib/contacts.ts` | MODIFY | WhatsApp contact/consent store; keep for order messaging |
| `lib/whatsapp.ts` | MODIFY | Providers and signature checks reusable; remove hard-coded domain/brand copy; decide provider |
| `lib/wa-templates.ts` | REBUILD | 21 hijab/Petals templates; LK needs order confirmation, shipped, delivered |
| `lib/wa-inbound.ts` | CONFIRM | Inbound gateway handling; needed only with two-way WhatsApp |
| `lib/automations.ts` | CONFIRM | 19-rule engine; for launch only order confirmation/shipping events are needed, rest deferred |
| `lib/meta-capi.ts` | MODIFY | Keep for ads only if client runs them; remove default pixel ID |
| `lib/meta-pixel.ts` | MODIFY | Same; env-only ID |
| `lib/gemini.ts` | MODIFY | Reuse for admin AI writing/image help; env key only |
| `lib/push.ts` | REMOVE | Web push not in brief |
| `lib/broadcasts.ts` | REMOVE | Marketing broadcasts not in brief |
| `lib/loyalty.ts` | REMOVE | Zuhi Petals and referral; wired into orders and checkout (remove hooks) |
| `lib/engagement.ts` | REMOVE | Wishlist urgency/price-drop alerts for hijabs |
| `lib/ai-bot.ts` | REMOVE | AI WhatsApp reply bot |
| `lib/zuhi-brain.ts` | REMOVE | Chat assistant brain |
| `lib/zuhi-catalog.ts` | REMOVE | Chat catalogue helper |
| `lib/zuhi-knowledge.ts` | REMOVE | Hijab FAQ knowledge |
| `lib/copilot.ts` | REMOVE | AI daily brief with Ramadan/Eid dates |
| `lib/style-intel.ts` | REMOVE | Shade/style intelligence |
| `lib/bundle-shades.ts` | REMOVE | Hijab shade bundles |
| `lib/bundles-store.ts` | REMOVE | Hijab bundles |
| `lib/combos-store.ts` | CONFIRM | Gift sets/combos; honey gift boxes possible later, rebuild if wanted |
| `lib/combos-visibility.ts` | REMOVE | Combo toggle |
| `lib/everyday-needs-store.ts` | REMOVE | Old organic-store feature |
| `lib/spotlight-store.ts` | REMOVE | Signature handbag spotlight |
| `lib/top-collection-store.ts` | REMOVE | Hijab top collection |
| `lib/occasions.ts` | REMOVE | Eid/Ramadan occasions |
| `lib/seed-sync.ts` | REMOVE | 927 lines re-seeding handbags/shimmer hijabs |
| `lib/medusa-client.ts` | REMOVE | Dead Medusa client |
| `lib/openai.ts` | REMOVE | Alternative AI provider for removed features |
| `lib/fly-to-cart.ts` | REUSE | Small add-to-cart animation helper (check brand-free) |
| `lib/public-settings.ts` | REUSE | Public subset of settings |
| `lib/customer-context.ts` | REUSE | Tiny helper |
| `lib/time.ts` | REUSE | IST date helpers |

## B. API route groups (`src/app/api`)

| Route group | Class | Reason |
|---|---|---|
| `create-order`, `verify-payment`, `razorpay-webhook` | MODIFY | Core payment path; add amount check, atomic finalize, remove loyalty reservation; verify-payment is redundant and can go |
| `orders` | MODIFY | Add Packed status, guest tracking, indexed queries; remove loyalty hooks |
| `products` | MODIFY | Variants/enquiry-only/stock; remove hijab hooks |
| `categories` | MODIFY | Honey types |
| `coupons` | MODIFY | Usage limits |
| `reviews` | MODIFY | Verified-buyer, moderation |
| `customers` (root, login, logout, me, forgot, reset, cart) | MODIFY | Fix PII lookup, durable reset tokens; keep sign-in/account |
| `auth/google`, `auth/callback/google` | MODIFY | Add `state`/PKCE, fixed base URL |
| `admin/login`, `admin/logout`, `admin/auth`, `admin/team`, `admin/audit` | MODIFY | Keep; fix bootstrap, add session revocation |
| `settings`, `settings/test-email` | MODIFY | Settings and SMTP test; encrypt secret |
| `upload` | REBUILD | Magic-byte checks, no SVG, object storage |
| `uploads/[...slug]` (page route) | REBUILD | Replaced by storage URLs |
| `contact` | REUSE | Contact form with rate limit and inbox |
| `subscribers`, `subscribers/broadcast` | CONFIRM | Newsletter sign-up kept; broadcast sending only if wanted |
| `site-images` | MODIFY | Home banners |
| `announcements`, `admin/announcements` | MODIFY | Announcement bar |
| `popups`, `admin/popups` | CONFIRM | Popups not in brief |
| `blog`, `admin/blog`, `admin/ai` | CONFIRM | Blog and AI writer only if SEO content is planned |
| `admin/ai-image` | MODIFY | Gemini image helper for admin, if wanted |
| `cron/whatsapp` | MODIFY | Becomes Vercel Cron endpoint, header secret only |
| `whatsapp/webhook`, `whatsapp/digitechzo`, `admin/whatsapp` | CONFIRM | Depends on WhatsApp provider decision |
| `checkout-feedback` | CONFIRM | Checkout exit survey; low value |
| `cart-capture`, `optin`, `notify-me`, `track` | CONFIRM | Abandoned-cart and consent capture; deferred |
| `meta-event` | MODIFY | Only with Meta Pixel |
| `test-db` | REMOVE | Diagnostic that builds ad-hoc pools |
| `chat` | REMOVE | Zuhi Assist chatbot |
| `push/key`, `push/subscribe` | REMOVE | Web push |
| `loyalty/me`, `admin/loyalty` | REMOVE | Petals |
| `admin/ai-bot`, `admin/broadcasts`, `admin/copilot`, `admin/occasions`, `admin/extract-shades` | REMOVE | Removed features |
| `style/catalog`, `style/note`, `style/profile` | REMOVE | Shade Mirror / Stylist |
| `occasions/current` | REMOVE | Festive theme |
| `combos`, `combos/visibility`, `bundles`, `everyday-needs`, `spotlight`, `top-collection` | REMOVE | Removed catalogue features (combos CONFIRM, see lib) |

## C. Pages (`src/app`)

| Page group | Class | Reason |
|---|---|---|
| `page.tsx` home | REBUILD | New premium LK home on Astryx; static/ISR rather than `force-dynamic` |
| `shop` (`page.tsx`, `ShopClient.tsx`) | REBUILD | Filters by honey type, size, price; 1245-line component replaced |
| `product/[slug]` | REBUILD | PDP with 500 g/1 kg selector, enquiry-only, certificates; reuse JSON-LD idea |
| `category`, `category/[slug]`, `categories` | MODIFY | Honey-type pages; simplify |
| `cart` (`CartClient.tsx`) | REBUILD | Per-size lines, new design; reuse logic in `CartContext` |
| `checkout` (`CheckoutClient.tsx`) | REBUILD | 1693 lines, hijab/petals/COD copy; rebuild around server pricing flow |
| `account` | MODIFY | Orders and profile; remove petals/style/birthday |
| `login` | MODIFY | Keep sign-in/Google/reset; restyle |
| `wishlist` | CONFIRM | Not in brief |
| `about` | REBUILD | LK story (content pending) |
| `contact` | MODIFY | Add map and WhatsApp; brief requires map |
| `privacy-policy`, `terms-and-conditions` | MODIFY | Reuse structure, rewrite for LK |
| new: shipping, refund/return policy, order confirmation, order tracking | REBUILD | Required by brief, not in engine |
| `blog`, `blog/[slug]` | CONFIRM | Only if content marketing is planned |
| `bundles` | REMOVE | Hijab bundles |
| `occasion/[id]` | REMOVE | Occasions |
| `shade-mirror`, `stylist` | REMOVE | Hijab AI |
| `sitemap.ts`, `robots.ts` | MODIFY | Remove hard-coded domain; add LK routes |
| `manifest.ts` | MODIFY | New name/icons |
| `layout.tsx`, `globals.css`, `template.tsx` | REBUILD | Design agent owns; Astryx providers, fonts, theme |
| `fonts/` | REBUILD | New LK fonts per theme |
| `admin/layout.tsx`, `admin/page.tsx`, `admin/login` | MODIFY | Keep gate and login; restyle |
| `admin/dashboard` | MODIFY | Sales summary per brief |
| `admin/products` (list, new, edit/[id]) | REBUILD | Per-size price/stock, enquiry-only; current forms are 876 to 1579 lines each |
| `admin/orders` | MODIFY | New/Packed/Shipped/Delivered, tracking; 1313 lines trimmed |
| `admin/customers` | MODIFY | Customers list; remove petals fields |
| `admin/categories` | MODIFY | Honey types |
| `admin/banners` | MODIFY | Home banners (brief) |
| `admin/reviews` | MODIFY | Moderation |
| `admin/messages` | REUSE | Contact inbox |
| `admin/settings` | MODIFY | Store info, SMTP, shipping, admin password |
| `admin/team`, `admin/audit` | MODIFY | Keep |
| coupons admin (currently inside `admin/subscribers`/marketing flows) | REBUILD | A dedicated coupons page is needed |
| `admin/subscribers` | CONFIRM | 1320 lines; newsletter only if wanted |
| `admin/whatsapp` | CONFIRM | Depends on provider |
| `admin/popups` | CONFIRM | Not in brief |
| `admin/blog` | CONFIRM | Only with blog |
| `admin/combos`, `admin/bundles`, `admin/everyday-needs`, `admin/spotlight`, `admin/top-collection`, `admin/loyalty`, `admin/copilot` | REMOVE | Removed features |

## D. Components (`src/components`) and context

| Group | Class | Reason |
|---|---|---|
| `home/Header.tsx`, `home/Footer.tsx` | REBUILD | New brand, nav, WhatsApp, Astryx |
| `home/AnnouncementBar.tsx` | MODIFY | Keep announcement bar |
| `home/HeroBanner.tsx`, `ShopByCategory`, `FeaturedProducts`, `ReviewsSection`, `BrandPromise`, `CommunityBanner`, `LifestyleBanner`, `PromoShippingBanner`, `DirectStoreSection` | REBUILD | Hijab/boutique copy and layouts; new sections built on Astryx |
| `home/CombosSection`, `HijabSetBundle`, `SignatureProductSection`, `TopCollectionSection`, `InstagramReelsSection`, `StoryWindPhoto`, `ZuhiStorySection` | REMOVE | Brand/feature specific |
| `shop/ProductCard`, `ProductImageGallery`, `ProductDetailClient`, `QuickViewModal` | REBUILD | Variants, enquiry-only, new design |
| `shop/CartDrawer` | REBUILD | Per-size lines |
| `shop/SearchModal` | MODIFY | Search over honey catalogue |
| `common/Logo.tsx` | REBUILD | LK logo (brand primitives owned by design agent) |
| `common/MobileBottomBar.tsx`, `Toast.tsx` | MODIFY | Keep behaviour, restyle |
| `common/MetaPixel.tsx` | MODIFY | Env-only ID |
| `common/AnimatedCursor`, `FloatingLeaves`, `BotanicalBranch` | REMOVE | Decorative, mobile-hostile |
| `checkout/ExitIntentModal.tsx` | REMOVE | Promo popup tied to old coupons |
| `zuhi/` (Assist, PetalsCard, ShadeHijab, HijabFigure, NotifyMe, PopupHost, AnnouncementTicker, Motion, useScrollScene) | REMOVE | Brand-named dir; `Motion` and `useScrollScene` ideas are re-done in `components/brand/` motion helpers |
| `ai/` (ShadeMirror, Stylist, HijabDrape, AiPageHero, SyncAgent, useStyle) | REMOVE | Hijab AI |
| `admin/AdminShell.tsx`, `admin/ui.tsx` | MODIFY | Keep shell and bottom tabs; new nav items, Astryx |
| `admin/AdminVariantEditor.tsx` | REBUILD | Per-size price/stock editor |
| `admin/WhatsAppPhase2.tsx`, `admin/OccasionPicker.tsx` | REMOVE | Removed features |
| `context/CartContext.tsx` | MODIFY | Keep localStorage cart; key by id+size, enquiry-only block, no petals |
| `context/AdminAuthContext.tsx` | REUSE | Admin session context |

## E. Data, SQL, scripts, root files

| Item | Class | Reason |
|---|---|---|
| `data/*.json`, `data/kv/*.json` (hijab products, customers, reviews, wa_*, audit log) | REMOVE | Previous-brand data and PII; replace with neutral LK seed (4 products) |
| `data/admin-credentials.json`, `data/products.ts`, `data/categories.ts` | REMOVE | Credentials hash, dead data |
| `supabase_schema.sql`, `cpanel_zuhi_hijabs_schema.sql`, `fix_cpanel_data.sql`, `migrations/*` | REBUILD | New clean `db/schema.sql` with variants, enquiry flag, constraints |
| `scripts/generate_schema.js` | REMOVE | Generates hijab seed schema |
| `server.js`, `app.js` | CONFIRM | Only if cPanel hosting is chosen (ADR-2) |
| `netlify.toml`, `.github/workflows/deploy.yml` | REMOVE | Old preview/deploy targets |
| `instrumentation.ts`, `instrumentation-node.ts` | REMOVE | In-process worker; replaced by cron |
| `middleware.ts` | MODIFY | Deny-by-default design kept; rewrite allow-lists after route removal |
| `types/index.ts` | MODIFY | Add `enquiryOnly`, `Packed`; drop shades/petals |
| `tests/e2e/*.py`, `tests/whatsapp/*` | REMOVE | Hijab/automation-specific; replaced by new suite |
| `public/images/zuhi`, hero/hijab PNGs, banners, categories, products, bundles, combos, occasions | REMOVE | 12 MB of previous-brand imagery |
| `public/sw.js`, favicons | REBUILD | Re-issue with LK logo |
| `ZUHI_HANDOVER.md`, `WHATSAPP_AUTOMATIONS_CHECKLIST.md` | REMOVE | Previous-brand docs |
| `tailwind.config.ts`, `next.config.mjs` | MODIFY | Drop colour remap; enable image optimisation and a real `remotePatterns` list |

## Summary counts

| Section | Reuse | Modify | Rebuild | Remove | Confirm | Total |
|---|---|---|---|---|---|---|
| A. `src/lib` | 12 | 24 | 5 | 21 | 6 | 68 |
| B. API route groups (`src/app/api`) | 1 | 15 | 2 | 8 | 6 | 32 |
| C. Pages (`src/app`) | 1 | 16 | 11 | 4 | 6 | 38 |
| D. Components (`src/components`) and context | 1 | 6 | 6 | 6 | 0 | 19 |
| E. Data, SQL, scripts, root files | 0 | 3 | 2 | 8 | 1 | 14 |
| **All** | 15 | 64 | 26 | 47 | 19 | 171 |
