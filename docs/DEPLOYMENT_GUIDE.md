# Deployment guide: Vercel + Supabase (client POC)

What this deploys: the full storefront and admin panel. **Intentionally not connected:** WhatsApp sending (every message is "Simulated" and shown in Admin → Automations → Queue with a wa.me button) and live Razorpay (Cash on Delivery only, or Razorpay **test** keys). Both are switched on later with keys; no code change.

## 1. Create the database (Supabase, 5 min)
1. supabase.com → New project. Region **South Asia (Mumbai)** (matches `regions: ["bom1"]` in `vercel.json`). Save the database password.
2. Project Settings → Database → Connection string → **Transaction pooler** (port **6543**). Put your password in it. This is `DATABASE_URL`.
3. On your computer, in the repo: `npm ci`, then
   ```
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres" npm run db:setup
   DATABASE_URL="...same..." npm run db:seed-demo
   ```
   `db:setup` creates all tables and indexes and the LK catalogue (idempotent: run it again after every release). `db:seed-demo` adds demo orders, customers, coupons, subscribers, messages and simulated WhatsApp queue entries so the admin dashboard is not empty (re-running it replaces the demo set). Run both **before** the first Vercel deploy (the build pre-renders the shop from the database).

## 2. Create the Vercel project
1. vercel.com → Add New → Project → import the Git repo. Framework: Next.js (auto). Build command / output: leave the defaults (`npm run build`). Node 20 or 22.
2. Environment Variables (Production and Preview):

| Variable | Value | Required |
| --- | --- | --- |
| `DATABASE_URL` | Supabase transaction-pooler string (port 6543) | yes |
| `NEXT_PUBLIC_APP_URL` | `https://<project>.vercel.app` (or the real domain), no trailing slash; set BEFORE the build | yes |
| `SESSION_SECRET` | `openssl rand -base64 48` (32+ chars) | yes |
| `ADMIN_EMAIL` | owner login email | yes |
| `ADMIN_PASSWORD` | 10+ chars, no default exists | yes |
| `TRUST_PROXY` | `1` (Vercel overwrites X-Forwarded-For with the real client IP) | recommended |
| `AUTOMATION_TICKER` | `off` (serverless; the daily Vercel Cron in `vercel.json` runs the queue) | recommended |
| `CRON_SECRET` | `openssl rand -hex 32` (Vercel Cron sends it; without it the cron call gets 403) | recommended |
| `WHATSAPP_DRY_RUN` | `true` | recommended |
| `DB_SKIP_RUNTIME_MIGRATIONS` | `1` (db:setup already ran) | optional |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay **test** keys, or leave blank for COD only | optional |

   Every other variable is listed and explained in `.env.example` (all optional; blank switches the feature off).
3. Deploy. `server.js` / `app.js` (cPanel) are not used on Vercel.

## 3. First sign-in
Open `/admin`, sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. On that first sign-in the login is saved hashed in `admin_credentials`; from then on change it in Admin → Settings (the env values no longer matter). There is no default account.

## 4. Smoke checklist (10 points)
1. `/` and `/shop` load on a phone (375 px); the hero animation plays; images appear.
2. A product page shows 500 g / 1 kg prices; Honey Mixed Nuts shows "enquire on WhatsApp", not Add to cart.
3. Add to cart → checkout → place a **Cash on Delivery** order → confirmation page with an order number.
4. `/track-order` finds that order with its phone number.
5. `/admin` sign-in works; dashboard shows demo orders (ids `DEMO-…`) and your real test order.
6. Change your test order to Packed → Shipped; Admin → Automations → Queue shows "Simulated" messages (nothing sent).
7. Admin → Products: edit a description, save, reload the storefront product page within ~1 minute: the change shows.
8. Admin → Banners / product image upload works (stored in Postgres `lk_uploads`, served from `/uploads/...`).
9. Contact form submits; the message appears in the admin inbox.
10. `curl -I https://<site>/images/hero/bg-mobile.webp` shows `cache-control: public, max-age=604800, s-maxage=31536000…`; `/` shows `x-vercel-cache: HIT` on a second request.

## 5. Share a password-protected preview
Vercel → Project → Settings → Deployment Protection: **Vercel Authentication** (viewer needs a Vercel login, free) or **Password Protection** (Pro plan add-on). Alternatively share the plain URL: the store cannot take real payments (COD/test keys) and sends no WhatsApp. Search engines: keep the project on the `*.vercel.app` domain until launch.

## 6. Before the real launch
1. `DATABASE_URL=... npm run db:purge-demo` removes every demo row (orders `DEMO-…`, `demo-cust-…`, `demo-coupon-…`, `demo-sub-…`, `demo-msg-…`, kv docs with `demo: true`) and nothing else.
2. Razorpay live keys + webhook; WhatsApp keys, then `WHATSAPP_DRY_RUN=false`; on Vercel Pro change the cron in `vercel.json` to `*/5 * * * *`.
3. Real domain in `NEXT_PUBLIC_APP_URL`, redeploy.

## Notes
- Without `DATABASE_URL` on Vercel the store still renders the catalogue (seed JSON), but every save (orders, contact form, admin edits, uploads, admin first login) fails with a logged "No database is configured" error. Always set the database.
- Demo data is never shown on the storefront: demo coupons have `show_on_site = false`, demo orders are excluded from the "most ordered" label, there are no demo reviews or ratings.

---

# Reference (other hosts, scaling, automations)

## Scaling

Full detail, capacity reasoning and the go-live checklist are in [PERFORMANCE.md](./PERFORMANCE.md). Short version for deploys:

1. **Database URL.** Vercel: the Supabase *transaction pooler* string (port 6543). VPS: a direct connection. Run `npm run db:setup` on every release (it is idempotent and creates the performance indexes), then set `DB_SKIP_RUNTIME_MIGRATIONS=1`.
2. **Pool size.** Leave `PG_POOL_MAX` at the default (3 on Vercel, 10 elsewhere) unless the database connection limit says otherwise: `PG_POOL_MAX x instances` must stay below it.
3. **More than one instance** (Vercel, PM2 cluster, several VPS): the shared Postgres rate limiter is switched on automatically when `DATABASE_URL` is set and the platform is serverless or multi-instance (`VERCEL`, `NETLIFY`, AWS Lambda, PM2 cluster, or `MULTI_INSTANCE=1`). It protects login, create-order, place-order, reorder and cart-capture. `RATE_LIMIT_STORE=postgres` forces it on (e.g. several plain VPS behind one balancer), `RATE_LIMIT_STORE=memory` forces the per-process counters. Also make sure the client-IP source for your host is trusted, see "Client IP and proxies" below.
4. **Caches.** Catalogue, categories and settings are cached in each process for 15 to 30 s and are cleared immediately by any admin save on that instance (other instances catch up within the TTL). `CACHE_TTL_SECONDS=0` turns this off when debugging.
5. **Before going live**: `npm run build && npm start`, then `BASE_URL=... DURATION=20 CONNECTIONS=50 npm run load` from another machine; fix anything over 1% errors or p95 over 500 ms.

## Client IP and proxies (admin login lockout, rate limits)

Rate limits are per client address, so the app has to know the real address. Any visitor can send any `X-Forwarded-For`, so a header is only believed when you say who sets it. Set ONE of these for your host:

| Where the app runs | Setting |
| --- | --- |
| Vercel | `TRUST_PROXY=1` (recommended; `x-vercel-forwarded-for` is also used automatically because Vercel sets `VERCEL=1`) |
| Behind Cloudflare, origin only reachable through it | `TRUST_CF=1` |
| Behind your own Nginx / Apache / load balancer that appends the client address to `X-Forwarded-For` | `TRUST_PROXY=1` (same as `TRUSTED_PROXY_HOPS=1`), or `TRUSTED_PROXY_HOPS=<n>` for n proxies in a chain |
| Behind your own proxy that overwrites `X-Real-IP` | `TRUST_X_REAL_IP=1` |

Never set these when the app is reachable directly from the internet: a visitor could then pick their own address.

If none of them is set in production the app logs ONE warning at start ("No trusted client-IP source is configured") and the **admin login uses a per-email lockout only** (5 wrong passwords lock that email for 15 minutes; there is no per-address bucket, because without a trusted address every visitor would share one). Set the right variable above to get per-address limits as well. Other public endpoints keep their per-process limits.

## Site URL (build and start)

`NEXT_PUBLIC_APP_URL` must be the public https address of the store (for example `https://yourdomain.in`). It is inlined into the browser code at BUILD time and written into every canonical link, Open Graph tag, JSON-LD block and the sitemap, so:

- `npm run build` with `NODE_ENV=production` **fails** when it is missing. For a local production smoke test or a CI build only, set `ALLOW_LOCALHOST_SITE_URL=1`.
- The server also refuses to start in production without it (checked once, at start, in `src/instrumentation.ts`; pages and routes no longer check it per request).
- On Vercel and Hostinger set it in the project environment BEFORE the build, not only at runtime.

## Images (`IMAGE_HOSTS`)

Product and banner pictures served from this site (`/images/...`, `/uploads/...`) are optimised by default. `next/image` will NOT fetch pictures from other websites unless the host is listed in `IMAGE_HOSTS` (comma separated, no wildcards beyond one leading `*.`), for example `IMAGE_HOSTS=abc.supabase.co,cdn.yourdomain.in`. This keeps `/_next/image` from being an open image proxy. Pictures from an unlisted https host still show (the browser loads them directly, unoptimised), but prefer uploading them in the admin. `IMAGE_HOSTS` is read when the app is built (`next.config.mjs`), so set it before `npm run build`.

## Customer accounts and orders

Orders are linked to a customer account by **customer id** (orders placed while signed in) and, only when the account's email is **verified**, also by email. An email is verified by Google sign-in or by using the emailed password-reset link; password sign-ups are not verified (there is no verification mail yet). A password sign-up that typed someone else's address therefore never sees that person's guest orders. Anyone can still look up a guest order with the order number plus the phone or email used on it (Track order, Buy again). When the real owner later signs in with Google, an earlier unverified password account on that address loses its password and sessions (they can use "Forgot password" if they need one).

## Automations

Admin → **Automations** runs the repeat-purchase and order-update messages (order confirmed / packed / shipped / delivered, abandoned cart at 1 h and 24 h, payment drop-off, sign-up nudges at day 1 and day 5, "looked but did not buy", refill reminder, win-back, review request, back in stock). The owner turns flows on or off and edits the wording in the admin, no code.

**Test mode (today).** While no WhatsApp or email keys exist the worker does everything except the final send: a due message gets the status **Simulated**, keeps its full text, and the Queue shows a **Send via WhatsApp** button (a `wa.me` click-to-chat link) so the owner can send it by hand. `WHATSAPP_DRY_RUN=true` also forces simulation, even when keys exist. Nothing leaves the server until the keys below are added.

**1. Run the worker on a schedule.** The app runs the worker itself every minute (`AUTOMATION_TICKER=on`), which is enough on a VPS or any host that keeps the process alive. On hosts that sleep idle apps (Vercel, cPanel), set `AUTOMATION_TICKER=off`, set `CRON_SECRET` to a long random value, and have a scheduler call this every **5 minutes**:

```
*/5 * * * *  curl -s -H "x-cron-secret: $CRON_SECRET" https://<your-domain>/api/cron/whatsapp
```

Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically (a cron schedule of `*/5 * * * *` needs a plan that allows sub-daily crons). The secret is read from a header only, never from the URL, and compared in constant time. Without `CRON_SECRET` the endpoint answers 403. One call processes up to 10 batches of `WA_BATCH` (default 150) messages or about 50 seconds, whichever comes first.

**2. Safe to run twice.** Every queue item has a fixed id built from flow + customer + order/cart reference + channel and is created with "insert if absent", and a worker claims an item with one atomic status change (`UPDATE ... WHERE status = 'pending'` in Postgres, the same guard in the JSON fallback). Two cron calls, two instances or a double-fired event cannot send the same message twice. If a worker dies in the middle of a real send, the item is marked **Failed: interrupted** for the owner to check; it is never resent automatically.

**3. Keys to go live.** All server-side, never committed.

| Purpose | Variables |
| --- | --- |
| WhatsApp, Meta Cloud API | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` (webhook `/api/whatsapp/webhook`) |
| WhatsApp, Digitechzo gateway (used instead of Meta when both are set) | `DIGITECHZO_API_KEY`, `DIGITECHZO_DEVICE`, `DIGITECHZO_WEBHOOK_SECRET` (webhook `/api/whatsapp/digitechzo`, handles STOP and START) |
| Email | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (and `SMTP_PORT`), or the SMTP fields in Admin → Settings |
| Scheduling | `CRON_SECRET` (and `AUTOMATION_TICKER=off` when a cron job calls the endpoint) |
| Links in messages | `NEXT_PUBLIC_APP_URL` = the real domain (otherwise links point at a test address; the page warns about it) |
| Turn simulation off | `WHATSAPP_DRY_RUN=false` (or remove it) |

Optional tuning: `WA_MARKETING_WEEKLY_CAP` (default 2 promotional messages per customer per week), `WA_BATCH` (default 150 per batch), `WA_SEND_INTERVAL_MS` (default 250 = 4 real WhatsApp sends per second; set higher for a brand-new number, `0` to switch pacing off).

**4. Meta (Cloud API) rules.** Meta only delivers pre-approved templates outside the 24-hour window. Submit templates from Admin → WhatsApp, or approve them in Meta WhatsApp Manager and type the approved name into **Meta template name** on the message. The order of the `{{details}}` in the English text is the order of Meta's `{{1}} {{2}}...`, so keep them in step when editing an approved template. The Digitechzo gateway sends plain text and needs no approval.

**5. Consent and the promotional rules.** WhatsApp goes only to contacts who opted in and have not sent STOP. A flow is *promotional* unless it is one of the order updates or payment recovery; that is decided by the flow, never by the "Message type" label on a template, and a promotional flow refuses a template marked as an order update. The payment-pending reminder goes only to a number with a confirmed WhatsApp opt-in, or to the phone of the signed-in customer making the checkout; a number typed into the public checkout by a stranger is never messaged. Promotional messages always need a *confirmed* opt-in (the customer replied on WhatsApp, an admin confirmed, or the box was ticked on a paid order), are always held 9 pm to 9 am India time (sent at 9:30 am), and are limited to 2 per customer per week (`WA_MARKETING_WEEKLY_CAP`) plus each flow's own per-customer limit. These cannot be switched off, and "Send now" in the Queue skips only the flow's own limit. Every message ends with an opt-out line. STOP, UNSUBSCRIBE, QUIT, CANCEL and END (any casing, with punctuation) opt a customer out; START opts back in. "cancel my order" is not an opt-out.

**Email** has its own consent: promotional email needs the customer's email opt-in (separate from WhatsApp), every email carries a signed one-click unsubscribe link (`/api/unsubscribe`, no login) and `List-Unsubscribe` headers, and unsubscribed addresses get no promotional email. Order-update emails still go to the order's own address. Email addresses typed into public forms are never used to send anything; the address comes from the order or the signed-in account. Back-in-stock email goes through the same queue (and simulation) as WhatsApp.

**6. Before the first real send.** Only the four order updates and payment drop-off recovery are switched on in a new store. Every promotional flow (cart reminders, sign-up nudges, browse follow-up, refill, win-back, review request, back in stock, price drop) starts OFF. Keep `WHATSAPP_DRY_RUN=true` and open Admin → Automations → Queue to read what would go out; then set the keys, set `WHATSAPP_DRY_RUN=false`, and switch on one promotional flow at a time. The cron endpoint stops taking new messages after 45 seconds (`maxDuration` is 60), so a send is not cut off mid-way on serverless hosts.

**7. Failed sends.** If a send times out or the connection drops, the message may or may not have gone out, so it is marked Failed ("Not sure it went out") and is never resent automatically; check the chat, then press Retry only if needed. Temporary provider errors (5xx, 429, honouring Retry-After) are retried up to 3 times; permanent refusals (bad number, paused template) are not.
