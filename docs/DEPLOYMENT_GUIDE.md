
## Scaling

Full detail, capacity reasoning and the go-live checklist are in [PERFORMANCE.md](./PERFORMANCE.md). Short version for deploys:

1. **Database URL.** Vercel: the Supabase *transaction pooler* string (port 6543). VPS: a direct connection. Run `npm run db:setup` on every release (it is idempotent and creates the performance indexes), then set `DB_SKIP_RUNTIME_MIGRATIONS=1`.
2. **Pool size.** Leave `PG_POOL_MAX` at the default (3 on Vercel, 10 elsewhere) unless the database connection limit says otherwise: `PG_POOL_MAX x instances` must stay below it.
3. **More than one instance** (Vercel, PM2 cluster, several VPS): set `RATE_LIMIT_STORE=postgres` so login throttling holds across instances, and make sure the client-IP header for your host is trusted (`TRUST_CF=1` behind Cloudflare, `TRUST_X_REAL_IP=1` behind your own Nginx).
4. **Caches.** Catalogue, categories and settings are cached in each process for 15 to 30 s and are cleared immediately by any admin save on that instance (other instances catch up within the TTL). `CACHE_TTL_SECONDS=0` turns this off when debugging.
5. **Before going live**: `npm run build && npm start`, then `BASE_URL=... DURATION=20 CONNECTIONS=50 npm run load` from another machine; fix anything over 1% errors or p95 over 500 ms.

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

**5. Consent and the promotional rules.** WhatsApp goes only to contacts who opted in and have not sent STOP. A flow is *promotional* unless it is one of the order updates or payment recovery; that is decided by the flow, never by the "Message type" label on a template, and a promotional flow refuses a template marked as an order update. Promotional messages always need a *confirmed* opt-in (the customer replied on WhatsApp, an admin confirmed, or the box was ticked on a paid order), are always held 9 pm to 9 am India time (sent at 9:30 am), and are limited to 2 per customer per week (`WA_MARKETING_WEEKLY_CAP`) plus each flow's own per-customer limit. These cannot be switched off, and "Send now" in the Queue skips only the flow's own limit. Every message ends with an opt-out line. STOP, UNSUBSCRIBE, QUIT, CANCEL and END (any casing, with punctuation) opt a customer out; START opts back in. "cancel my order" is not an opt-out.

**Email** has its own consent: promotional email needs the customer's email opt-in (separate from WhatsApp), every email carries a signed one-click unsubscribe link (`/api/unsubscribe`, no login) and `List-Unsubscribe` headers, and unsubscribed addresses get no promotional email. Order-update emails still go to the order's own address. Email addresses typed into public forms are never used to send anything; the address comes from the order or the signed-in account. Back-in-stock email goes through the same queue (and simulation) as WhatsApp.

**6. Before the first real send.** Only the four order updates and payment drop-off recovery are switched on in a new store. Every promotional flow (cart reminders, sign-up nudges, browse follow-up, refill, win-back, review request, back in stock, price drop) starts OFF. Keep `WHATSAPP_DRY_RUN=true` and open Admin → Automations → Queue to read what would go out; then set the keys, set `WHATSAPP_DRY_RUN=false`, and switch on one promotional flow at a time. The cron endpoint stops taking new messages after 45 seconds (`maxDuration` is 60), so a send is not cut off mid-way on serverless hosts.

**7. Failed sends.** If a send times out or the connection drops, the message may or may not have gone out, so it is marked Failed ("Not sure it went out") and is never resent automatically; check the chat, then press Retry only if needed. Temporary provider errors (5xx, 429, honouring Retry-After) are retried up to 3 times; permanent refusals (bad number, paused template) are not.
