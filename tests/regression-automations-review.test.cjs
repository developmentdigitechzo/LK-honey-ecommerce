/**
 * Automations: fixes from the code review (N-01 .. N-26). One test per finding group.
 * JSON fallback store in a throw-away folder (tests/setup/register.cjs).
 */
process.env.WHATSAPP_DRY_RUN = "false";
process.env.WA_SEND_INTERVAL_MS = "0";
process.env.SESSION_SECRET = "x".repeat(48);
delete process.env.DIGITECHZO_API_KEY;
delete process.env.DIGITECHZO_DEVICE;

const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet } = require("./helpers/bughunt.cjs");

const A = require("@/lib/automations");
const kv = require("@/lib/kv-store");
const contacts = require("@/lib/contacts");
const tpls = require("@/lib/wa-templates");
const core = require("@/lib/notify-template-core");
const send = require("@/lib/notify-send");
const stats = require("@/lib/notify-stats");
const consent = require("@/lib/notify-email-consent");
const bc = require("@/lib/broadcasts");
const inbound = require("@/lib/wa-inbound");

const RealDate = Date;
let fixed = new RealDate("2026-12-16T07:00:00.000Z").getTime(); // 12:30 IST
class FakeDate extends RealDate {
  constructor(...a) { if (a.length === 0) super(fixed); else super(...a); }
  static now() { return fixed; }
}
global.Date = FakeDate;
const T0 = fixed;
const NIGHT = new RealDate("2026-12-16T20:00:00.000Z").getTime(); // 01:30 IST
const H = 3_600_000;
const D = 24 * H;
const setNow = (ms) => { fixed = ms; };
test.after(() => { global.Date = RealDate; });

let seq = 0;
const newPhone = () => `97${String(10000000 + ++seq)}`;
async function person({ optIn = true, confirmed = true, email, name = "Priya Nair" } = {}) {
  return contacts.upsertContact({ phone: newPhone(), name, email, optIn, confirmed, source: "test" });
}
const queue = async (f = () => true) => (await kv.kvList("wa_queue")).filter(f);
const forPhone = (phone) => (q) => q.phone === phone;
const enable = async (...rules) => { for (const id of rules) await A.saveRule({ id, enabled: true }); };
const mute = quiet;

test.before(async () => {
  await enable("r_cart_1h", "r_cart_24h", "r_refill", "r_review_request", "r_winback", "r_back_in_stock");
});

/** Runs fn with live Digitechzo keys and a scripted provider response. */
async function withProvider(respond, fn) {
  const env = { k: process.env.DIGITECHZO_API_KEY, d: process.env.DIGITECHZO_DEVICE };
  process.env.DIGITECHZO_API_KEY = "wag_test";
  process.env.DIGITECHZO_DEVICE = "919000000000";
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => { calls.push(init); return respond(calls.length); };
  try { return await fn(calls); } finally {
    global.fetch = realFetch;
    for (const [k, v] of [["DIGITECHZO_API_KEY", env.k], ["DIGITECHZO_DEVICE", env.d]]) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

/* ---------------------------------------------------------------- N-01 */
test("N-01: promotional is decided by the flow, never by the editable template label", async () => {
  // the editor refuses to mark a promotional flow's message as an order update
  const refillTpl = await tpls.getTemplate("refill_reminder", "en");
  await assert.rejects(() => tpls.saveTemplate({ key: "refill_reminder", language: "en", category: "UTILITY", body: refillTpl.body }), /promotional flow/);
  // a promotional flow cannot be pointed at an order-update message
  await assert.rejects(() => A.saveRule({ id: "r_winback", templateKey: "order_delivered" }), /promotional/);
  // legacy / hand-edited data: even with the label flipped in storage, quiet hours still hold the message
  setNow(T0);
  const t = await tpls.getTemplate("abandoned_cart", "en");
  await kv.kvPut("wa_templates", { ...t, category: "UTILITY" });
  try {
    const c = await person();
    await A.emitEvent("cart_abandoned", { phone: c.phone, refId: "cart-n01", product: "Eucalyptus Honey" });
    const item = (await queue(forPhone(c.phone))).find((q) => q.ruleId === "r_cart_1h");
    setNow(NIGHT);
    await A.runQueue({ ids: [item.id] });
    const after = (await queue((q) => q.id === item.id))[0];
    assert.equal(after.status, "pending", "held for 9:30, not sent at 1:30 am");
    assert.match(after.reason, /quiet hours/);
    // an unconfirmed web opt-in is refused for the same reason
    const web = await person({ confirmed: false });
    setNow(T0);
    await A.emitEvent("cart_abandoned", { phone: web.phone, refId: "cart-n01b", product: "Eucalyptus Honey" });
    const wi = (await queue(forPhone(web.phone))).find((q) => q.ruleId === "r_cart_1h");
    setNow(T0 + 2 * H);
    await A.runQueue({ ids: [wi.id] });
    assert.equal((await queue((q) => q.id === wi.id))[0].status, "skipped");
  } finally {
    await kv.kvPut("wa_templates", t);
  }
  // broadcasts: always promotional
  await assert.rejects(() => bc.scheduleBroadcast("nope"), /not found/);
  const b = await bc.saveBroadcast({ name: "Utility try", channel: "whatsapp", templateKey: "order_delivered", segment: { type: "all" } }, "test");
  await assert.rejects(() => bc.scheduleBroadcast(b.id), /promotional/);
  assert.equal((await kv.kvGet("wa_broadcasts", b.id)).status, "draft", "a refused schedule leaves the draft editable");
});

/* ---------------------------------------------------------------- N-02 */
test("N-02: the coupon code about to be sent is validated at send time, for flows and broadcasts", async () => {
  setNow(T0);
  const { addCouponToDb, updateCouponInDb, getCouponByCode } = require("@/lib/coupons-store");
  await addCouponToDb({ code: "WELCOME5", discountType: "percentage", discountValue: 5, status: "Active" });
  await A.saveRule({ id: "r_cart_24h", coupon: "WELCOME5", templateKey: "abandoned_cart_24h_coupon" });
  const c = await person();
  await A.emitEvent("cart_abandoned", { phone: c.phone, refId: "cart-n02", product: "Eucalyptus Honey" });
  const item = (await queue(forPhone(c.phone))).find((q) => q.ruleId === "r_cart_24h");
  assert.equal(item.vars.coupon_code, "WELCOME5");
  // the owner removes the coupon from the flow after the message was queued: the old code must not go out
  await A.saveRule({ id: "r_cart_24h", coupon: "", templateKey: "abandoned_cart_24h" });
  setNow(T0 + D + H);
  await A.runQueue({ ids: [item.id] });
  const sent = (await queue((q) => q.id === item.id))[0];
  assert.equal(sent.status, "skipped", "that message needs a code and the flow has none now: it is not sent with the old one");
  assert.match(sent.reason, /coupon/i);
  assert.ok(!sent.rendered, "stale code is not sent");
  // broadcasts validate their code on save and at schedule time
  await assert.rejects(() => bc.saveBroadcast({ name: "Fake code", channel: "whatsapp", templateKey: "new_offer", segment: { type: "all" }, coupon: "MADEUP" }, "t"), /not an active coupon/);
  const ok = await bc.saveBroadcast({ name: "Real code", channel: "whatsapp", templateKey: "new_offer", segment: { type: "all" }, coupon: "welcome5" }, "t");
  assert.equal(ok.coupon, "WELCOME5");
  const cp = await getCouponByCode("WELCOME5");
  await updateCouponInDb(cp.id, { status: "Inactive" });
  await assert.rejects(() => bc.scheduleBroadcast(ok.id), /no longer active/);
  await updateCouponInDb(cp.id, { status: "Active" });
});

/* ---------------------------------------------------------------- N-03 */
test("N-03: public cart capture never rewrites an existing contact, never trusts product text, never picks the email", async () => {
  setNow(T0);
  const { getProductsFromDb } = require("@/lib/products-store");
  const product = (await getProductsFromDb()).find((p) => (!p.status || p.status === "Published") && p.price > 0);
  assert.ok(product, "seed catalogue has a priced product");
  const victim = await person({ email: "victim@example.com", name: "Real Name" });
  // fill-only: a stranger typing the number cannot replace name or email
  await contacts.upsertContact({ phone: victim.phone, name: "http://evil.example/x", email: "attacker@example.com", optIn: true });
  let c = await contacts.getContact(victim.phone);
  assert.equal(c.name, "Real Name");
  assert.equal(c.email, "victim@example.com");
  // the admin may still correct it
  await contacts.upsertContact({ phone: victim.phone, name: "Real Name", email: "victim@example.com", overwrite: true });

  await A.saveRule({ id: "r_cart_1h", channels: ["whatsapp", "email"] });
  const route = require("@/app/api/cart-capture/route");
  const restore = mute();
  let res;
  try {
    res = await call(route.POST, req("/api/cart-capture", { body: { phone: victim.phone, name: "Click http://evil.example now", email: "attacker@example.com", items: [{ id: product.id, name: "FREE iPhone http://evil.example", quantity: 2 }], total: 1, optIn: true } }));
  } finally { restore(); }
  assert.equal(res.status, 200);
  assert.equal(res.json.scheduled > 0, true);
  c = await contacts.getContact(victim.phone);
  assert.equal(c.name, "Real Name");
  assert.equal(c.email, "victim@example.com");
  const items = await queue((q) => q.phone === victim.phone && q.trigger === "cart_abandoned");
  assert.ok(items.length > 0);
  for (const q of items) {
    assert.equal(q.vars.product, product.name, "product comes from the catalogue");
    assert.ok(!/evil|iPhone/i.test(JSON.stringify(q.vars)));
    assert.equal(q.channel, "whatsapp", "no email item: the browser's address is not used for sending");
    assert.equal(q.email, undefined);
  }
  assert.equal(items[0].vars.total, "₹" + Math.round(product.price * 2).toLocaleString("en-IN"), "total is priced server-side");
  // unknown products make no reminder at all
  const none = await call(route.POST, req("/api/cart-capture", { body: { phone: victim.phone, items: [{ name: "Totally made up", quantity: 1 }], total: 5 } }));
  assert.equal(none.json.scheduled, 0);
  // order events carry the order's own address
  await A.emitEvent("order_packed", { phone: victim.phone, refId: "LK-N03", email: "buyer@orders.example" });
  await A.saveRule({ id: "r_order_packed", channels: ["whatsapp", "email"] });
  await A.emitEvent("order_packed", { phone: victim.phone, refId: "LK-N03B", email: "buyer@orders.example" });
  const mail = (await queue(forPhone(victim.phone))).find((q) => q.refId === "LK-N03B" && q.channel === "email");
  assert.equal(mail.email, "buyer@orders.example");
  await A.saveRule({ id: "r_order_packed", channels: ["whatsapp"] });
  await A.saveRule({ id: "r_cart_1h", channels: ["whatsapp"] });
});

/* ---------------------------------------------------------------- N-04 */
test("N-04: quiet hours and the weekly cap cannot be turned off for promotional flows, not even by Send now", async () => {
  setNow(T0);
  const r = await A.saveRule({ id: "r_review_request", quietHours: false, capMax: 0 });
  assert.equal(r.quietHours, true);
  assert.ok(r.capMax >= 1);
  const c = await person();
  await A.emitEvent("order_delivered", { phone: c.phone, refId: "LK-N04" });
  const item = (await queue(forPhone(c.phone))).find((q) => q.ruleId === "r_review_request");
  // Send now at night: still held until 9:30
  setNow(NIGHT);
  const after = await A.updateQueueItem(item.id, "send_now");
  assert.equal(after.status, "pending");
  assert.match(after.reason, /quiet hours/);
  // Send now by day, but the customer already had 2 promotional messages this week: still not sent
  setNow(T0 + 4 * D);
  const fresh = await contacts.getContact(c.phone);
  await contacts.saveContact({ ...fresh, lastMarketingSends: [new RealDate(T0 + 3 * D).toISOString(), new RealDate(T0 + 3 * D + H).toISOString()] });
  const capped = await A.updateQueueItem(item.id, "send_now");
  assert.equal(capped.status, "pending");
  assert.match(capped.reason, /Weekly limit/);
  // an order update is not promotional: Send now still works for it
  const ship = await person();
  await A.emitEvent("order_shipped", { phone: ship.phone, refId: "LK-N04S" });
  const sh = (await queue(forPhone(ship.phone))).find((q) => q.ruleId === "r_order_shipped");
  assert.equal((await A.updateQueueItem(sh.id, "send_now")).status, "simulated");
});

/* ---------------------------------------------------------------- N-05, N-13 */
test("N-05/N-13: back-in-stock email goes through the queue with consent, an unsubscribe link and simulation", async () => {
  setNow(T0);
  await A.addNotifyRequest({ email: "wants@example.com", name: "Asha", productId: "p-bis", productName: "Eucalyptus Honey", productSlug: "eucalyptus-honey", method: "email", consent: true });
  await A.addNotifyRequest({ email: "noconsent@example.com", name: "Ravi", productId: "p-bis", productName: "Eucalyptus Honey", productSlug: "eucalyptus-honey", method: "email" });
  const fired = await A.fireBackInStock("p-bis");
  assert.equal(fired.notifiedCount, 2);
  assert.equal(fired.emailsSent, 2, "both were queued (consent is decided when sending)");
  assert.equal((await A.listNotifyRequests()).filter((r) => r.productId === "p-bis").length, 0, "requests removed once queued");
  const items = await queue((q) => q.trigger === "back_in_stock" && q.channel === "email" && ["wants@example.com", "noconsent@example.com"].includes(q.email));
  assert.equal(items.length, 2);
  assert.ok(items.every((q) => q.phone === ""));
  await A.runQueue({ ids: items.map((q) => q.id) });
  const done = await queue((q) => items.some((i) => i.id === q.id));
  const yes = done.find((q) => q.email === "wants@example.com");
  const no = done.find((q) => q.email === "noconsent@example.com");
  assert.equal(yes.status, "simulated", "simulation: no SMTP keys");
  assert.match(yes.rendered.text, /Unsubscribe from emails: http.*\/api\/unsubscribe\?e=.*&t=/);
  assert.ok(/Unsubscribe from emails/.test(yes.rendered.html));
  assert.equal(no.status, "skipped");
  assert.match(no.reason, /consent/i);
  // asking again the same day does not queue twice
  await A.addNotifyRequest({ email: "wants@example.com", productId: "p-bis", productName: "Eucalyptus Honey", productSlug: "eucalyptus-honey", method: "email", consent: true });
  assert.equal((await A.fireBackInStock("p-bis")).emailsSent, 0);

  // unsubscribe: signed link, page needs a button press (GET changes nothing), POST suppresses
  const unsub = require("@/app/api/unsubscribe/route");
  const url = consent.unsubscribeUrl("Wants@Example.com");
  const sp = new URL(url).searchParams;
  const bad = await call(unsub.GET, req(`/api/unsubscribe?e=${sp.get("e")}&t=deadbeef`, { method: "GET" }));
  assert.equal(bad.status, 400);
  const page = await unsub.GET(req(`/api/unsubscribe?e=${sp.get("e")}&t=${sp.get("t")}`, { method: "GET" }));
  assert.equal(page.status, 200);
  assert.equal(await consent.isEmailSuppressed("wants@example.com"), false, "opening the link alone unsubscribes nobody");
  const posted = await unsub.POST(req(`/api/unsubscribe?e=${sp.get("e")}&t=${sp.get("t")}`, { method: "POST" }));
  assert.equal(posted.status, 200);
  assert.equal(await consent.isEmailSuppressed("wants@example.com"), true);
  await A.addNotifyRequest({ email: "wants@example.com", productId: "p-bis2", productName: "Eucalyptus Honey", productSlug: "eucalyptus-honey", method: "email", consent: true });
  await A.fireBackInStock("p-bis2");
  const again = (await queue((q) => q.email === "wants@example.com" && q.refId?.startsWith("p-bis2")))[0];
  await A.runQueue({ ids: [again.id] });
  assert.equal((await queue((q) => q.id === again.id))[0].status, "skipped");
});

test("N-13: promotional email needs its own opt-in; WhatsApp consent is not email consent; headers carry List-Unsubscribe", async () => {
  setNow(T0);
  await A.saveRule({ id: "r_review_request", channels: ["email"] });
  const noOpt = await person({ email: "n@example.com" });
  const withOpt = await contacts.upsertContact({ phone: newPhone(), name: "Opt", email: "o@example.com", optIn: true, confirmed: true, emailOptIn: true });
  for (const [c, email] of [[noOpt, "n@example.com"], [withOpt, "o@example.com"]]) await A.emitEvent("order_delivered", { phone: c.phone, refId: `LK-EM-${c.phone}`, email });
  const items = await queue((q) => [noOpt.phone, withOpt.phone].includes(q.phone) && q.ruleId === "r_review_request");
  assert.equal(items.length, 2);
  setNow(T0 + 4 * D);
  await A.runQueue({ ids: items.map((q) => q.id) });
  const byPhone = Object.fromEntries((await queue((q) => items.some((i) => i.id === q.id))).map((q) => [q.phone, q]));
  assert.equal(byPhone[noOpt.phone].status, "skipped");
  assert.equal(byPhone[withOpt.phone].status, "simulated");
  assert.ok(byPhone[withOpt.phone].rendered.unsubscribeUrl);

  // the real send passes List-Unsubscribe headers to the mailer
  const mailer = require("@/lib/mailer");
  const real = mailer.sendMail;
  let seen;
  mailer.sendMail = async (o) => { seen = o; return { success: true }; };
  try {
    const r = await send.deliverEmail("o@example.com", send.renderTemplate(await tpls.getTemplate("review_request", "en", "email"), { name: "Opt" }, { unsubscribeUrl: "https://shop.example/api/unsubscribe?e=x&t=y" }));
    assert.equal(r.ok, true);
    assert.equal(seen.headers["List-Unsubscribe"], "<https://shop.example/api/unsubscribe?e=x&t=y>");
    assert.equal(seen.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  } finally { mailer.sendMail = real; }
  await A.saveRule({ id: "r_review_request", channels: ["whatsapp"] });
  // email subjects never carry line breaks
  const t = send.renderTemplate({ channel: "email", subject: "Hi {{name}}\r\nBcc: x@y.z", body: "Body text here {{name}} ok", footer: "Reply STOP to unsubscribe" }, { name: "A" });
  assert.ok(!/[\r\n]/.test(t.subject));
});

/* ---------------------------------------------------------------- N-06 */
test("N-06: noting a promotional send never overwrites a STOP that arrived meanwhile", async () => {
  const c = await person();
  const stale = await contacts.getContact(c.phone); // what a slow worker would be holding
  await contacts.setOptOut(c.phone, true, "whatsapp");
  await contacts.addMarketingSend(stale.phone, new RealDate().toISOString());
  const now = await contacts.getContact(c.phone);
  assert.equal(now.optedOut, true, "STOP survives");
  assert.equal(now.lastMarketingSends.length, 1);
});

/* ---------------------------------------------------------------- N-07 */
test("N-07: STOP / START are recognised in any casing and punctuation, without catching ordinary chat", () => {
  for (const m of ["STOP", "Stop.", "stop!!", " Stop please", "UNSUBSCRIBE", "Unsubscribe me", "cancel", "End", "quit", "stop sending", "Stop 🙏", "cancel my subscription"]) assert.equal(inbound.consentIntent(m), "stop", m);
  for (const m of ["Start", "START!", "subscribe", "unstop"]) assert.equal(inbound.consentIntent(m), "start", m);
  for (const m of ["cancel my order please", "where is my order", "I cannot stop eating this honey and want more", "end of the month delivery?", "", "hello"]) assert.equal(inbound.consentIntent(m), null, m);
});

/* ---------------------------------------------------------------- N-08 */
test("N-08: a timeout is never resent; a permanent refusal is not retried; 5xx and 429 are retried, honouring Retry-After", async () => {
  setNow(T0);
  const mk = async (ref) => {
    const c = await person();
    await A.emitEvent("order_shipped", { phone: c.phone, refId: ref });
    return (await queue(forPhone(c.phone)))[0];
  };
  const run = async (q, respond) => withProvider(respond, async (calls) => { await A.runQueue({ ids: [q.id] }); return calls.length; });
  const get = async (q) => (await queue((x) => x.id === q.id))[0];

  const a = await mk("LK-N08A");
  assert.equal(await run(a, () => { throw new Error("The operation was aborted due to timeout"); }), 1);
  const ra = await get(a);
  assert.equal(ra.status, "failed");
  assert.match(ra.reason, /Not sure it went out/);

  const b = await mk("LK-N08B");
  await run(b, () => ({ ok: false, status: 400, headers: new Headers(), json: async () => ({ ok: false, message: "invalid number" }) }));
  assert.equal((await get(b)).status, "failed", "permanent refusal: no retries");

  const c = await mk("LK-N08C");
  await run(c, () => ({ ok: false, status: 503, headers: new Headers(), json: async () => ({ ok: false, message: "busy" }) }));
  assert.equal((await get(c)).status, "pending", "5xx is retried");

  const d = await mk("LK-N08D");
  await run(d, () => ({ ok: false, status: 429, headers: new Headers({ "retry-after": "120" }), json: async () => ({ ok: false, message: "slow down" }) }));
  const rd = await get(d);
  assert.equal(rd.status, "pending");
  assert.equal(new RealDate(rd.dueAt).getTime() - T0, 120_000, "Retry-After honoured");
});

/* ---------------------------------------------------------------- N-09 */
test("N-09: conversions count only messages that reached the customer, and each order is credited once", () => {
  const phone = "9810000001";
  const mkq = (over) => ({ id: over.id, ruleId: over.ruleId, ruleName: over.ruleId, templateKey: "x", language: "en", phone: "91" + phone, vars: {}, trigger: "order_placed", status: "sent", dueAt: "", createdAt: "", attempts: 0, reschedules: 0, ...over });
  const sentAt = new RealDate("2026-12-01T10:00:00Z").toISOString();
  const later = new RealDate("2026-12-02T10:00:00Z").toISOString();
  const order = { id: "LK-9", createdAt: new RealDate("2026-12-03T10:00:00Z").getTime(), status: "Delivered", paymentStatus: "Paid", totalAmount: 900, customer: { phone } };
  const s = stats.computeFlowStats(
    [
      mkq({ id: "a", ruleId: "r_sim", status: "simulated", sentAt }),
      mkq({ id: "b", ruleId: "r_hand", status: "simulated", sentAt, manualSentAt: sentAt }),
      mkq({ id: "c", ruleId: "r_real", status: "sent", sentAt: later }),
      mkq({ id: "d", ruleId: "r_ship", status: "sent", sentAt: later }),
    ],
    [order],
    { r_ship: "transactional" }
  );
  assert.equal(s.r_sim.converted, 0, "a simulated message sold nothing");
  assert.equal(s.r_hand.converted, 0, "credited to the latest message instead");
  assert.equal(s.r_real.converted, 1);
  assert.equal(s.r_real.revenue, 900);
  assert.equal(s.r_ship.converted, null);
  const total = Object.values(s).reduce((n, x) => n + (x.revenue || 0), 0);
  assert.equal(total, 900, "revenue is not double counted");
});

/* ---------------------------------------------------------------- N-10, N-11, N-12 */
test("N-10: cancelling an item a worker already claimed does nothing; cancelling a waiting one works", async () => {
  setNow(T0);
  const c = await person();
  await A.emitEvent("order_shipped", { phone: c.phone, refId: "LK-N10" });
  const [q] = await queue(forPhone(c.phone));
  const claimed = await kv.kvClaim("wa_queue", q.id, "pending", "sending"); // a worker got there first
  assert.ok(claimed);
  assert.equal(await A.cancelPending(q.id, "x"), null);
  assert.equal((await A.updateQueueItem(q.id, "cancel")).status, "sending", "still being sent, not marked cancelled");
  await kv.kvPatch("wa_queue", q.id, { status: "pending" });
  assert.equal((await A.updateQueueItem(q.id, "cancel")).status, "cancelled");
  // a late delivery receipt only touches the delivery field
  await kv.kvPatch("wa_queue", q.id, { status: "sent", messageId: "wamid.N10", delivery: "sent" });
  await A.applyDeliveryStatus("wamid.N10", "read");
  const after = (await queue((x) => x.id === q.id))[0];
  assert.equal(after.delivery, "read");
  assert.equal(after.status, "sent");
});

test("N-11: scheduling a broadcast twice at once queues the audience once", async () => {
  setNow(T0);
  for (let i = 0; i < 3; i++) await person();
  await kv.kvPatch("wa_templates", tpls.templateId("new_offer", "en", "whatsapp"), { status: "APPROVED" });
  const b = await bc.saveBroadcast({ name: "Once only", channel: "whatsapp", templateKey: "new_offer", segment: { type: "all" }, extraVars: { coupon: "-" } }, "t");
  const results = await Promise.allSettled([bc.scheduleBroadcast(b.id), bc.scheduleBroadcast(b.id)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1, results.map((r) => r.reason?.message).join(" | "));
  const items = await queue((q) => q.broadcastId === b.id);
  const phones = items.map((q) => q.phone);
  assert.equal(new Set(phones).size, phones.length, "no customer queued twice");
  assert.equal((await kv.kvGet("wa_broadcasts", b.id)).status, "scheduled");
  // a retry after a half-finished run is safe: same fixed ids
  await kv.kvPatch("wa_broadcasts", b.id, { status: "draft" });
  await bc.scheduleBroadcast(b.id);
  assert.equal((await queue((q) => q.broadcastId === b.id)).length, items.length);
});

test("N-12: promotional push waits for the morning, and protocol-relative links are refused", async () => {
  await assert.rejects(() => bc.saveBroadcast({ name: "Bad link", channel: "push", push: { title: "Hi", body: "There", url: "//evil.example" } }, "t"), /one slash/);
  await assert.rejects(() => bc.saveBroadcast({ name: "Bad link 2", channel: "push", push: { title: "Hi", body: "There", url: "/\\evil.example" } }, "t"), /one slash/);
  setNow(NIGHT);
  const b = await bc.saveBroadcast({ name: "Push night", channel: "push", push: { title: "Hello", body: "New honey", url: "/shop" } }, "t");
  await bc.scheduleBroadcast(b.id);
  const item = (await queue((q) => q.broadcastId === b.id))[0];
  await A.runQueue({ ids: [item.id] });
  const after = (await queue((q) => q.id === item.id))[0];
  assert.equal(after.status, "pending");
  assert.match(after.reason, /quiet hours/);
});

/* ---------------------------------------------------------------- N-14, N-15, N-17, N-18, N-20, N-21, N-24, N-16 */
test("N-14: saving a flow ignores missing fields and validates the rest", async () => {
  const before = (await A.listRules()).find((r) => r.id === "r_winback");
  const r = await A.saveRule({ id: "r_winback", name: undefined, stopIfOrderedSince: undefined, delayMinutes: undefined, channels: undefined, refill: undefined, minCartValue: undefined });
  assert.equal(r.name, before.name);
  assert.equal(r.stopIfOrderedSince, before.stopIfOrderedSince);
  assert.equal(r.delayMinutes, before.delayMinutes);
  await assert.rejects(() => A.saveRule({ id: "r_winback", name: "   " }), /name/);
  await assert.rejects(() => A.saveRule({ id: "r_winback", channels: "whatsapp" }), /WhatsApp, email or both/);
  await assert.rejects(() => A.saveRule({ id: "r_winback", templateKey: "../etc" }), /Choose a message/);
  await assert.rejects(() => A.saveRule({ id: "r_winback", language: "xx" }), /English or Tamil/);
  const refill = (await A.listRules()).find((x) => x.id === "r_refill");
  await A.saveRule({ id: "r_refill", refill: { defaultDays: 45, packDays: { "500g": 40 }, productDays: {} } });
  const kept = await A.saveRule({ id: "r_refill", enabled: true, refill: undefined });
  assert.equal(kept.refill.defaultDays, 45, "per-pack days survive a save that does not mention them");
  await A.saveRule({ id: "r_refill", refill: refill.refill });
});

test("N-15: only order updates and payment recovery ship switched on", () => {
  assert.deepEqual(A.DEFAULT_RULES.filter((r) => r.enabled).map((r) => r.id).sort(), ["r_order_confirmation", "r_order_delivered", "r_order_packed", "r_order_shipped", "r_payment_recovery"]);
});

test("N-16: indexed lookups and atomic patches in the store", async () => {
  await kv.kvPut("t_find", { id: "1", status: "pending", dueAt: "2026-01-01", phone: "a" });
  await kv.kvPut("t_find", { id: "2", status: "pending", dueAt: "2026-03-01", phone: "b" });
  await kv.kvPut("t_find", { id: "3", status: "sent", dueAt: "2026-01-01", phone: "a" });
  assert.deepEqual((await kv.kvFind("t_find", { eq: { status: "pending" }, lte: { field: "dueAt", value: "2026-02-01" } })).map((d) => d.id), ["1"]);
  assert.equal((await kv.kvFind("t_find", { eq: { phone: "a" } })).length, 2);
  await assert.rejects(() => kv.kvFind("t_find", { eq: { "status'; DROP": "x" } }), /Bad field/);
  const p = await kv.kvPatch("t_find", "1", { reason: "x" });
  assert.equal(p.reason, "x");
  assert.equal(p.status, "pending");
  assert.equal(await kv.kvPatch("t_find", "nope", { a: 1 }), null);
});

test("N-17/N-24: the cron route sets its time limit and compares secrets without leaking their length", async () => {
  const cron = require("@/app/api/cron/whatsapp/route");
  assert.equal(cron.maxDuration, 60);
  process.env.CRON_SECRET = "a-long-secret-value-for-tests";
  try {
    for (const given of ["x", "a-long-secret-value-for-test", "a-long-secret-value-for-tests-and-more"]) {
      assert.equal((await call(cron.GET, req("/api/cron/whatsapp", { method: "GET", headers: { "x-cron-secret": given } }))).status, 403);
    }
    assert.equal((await call(cron.GET, req("/api/cron/whatsapp", { method: "GET", headers: { authorization: "Bearer a-long-secret-value-for-tests" } }))).status, 200);
  } finally { delete process.env.CRON_SECRET; }
});

test("N-18: a message that names a Meta template must carry the STOP line", () => {
  assert.match(core.checkTemplateText({ body: "Hello {{name}}, your order is ready.", footer: "", metaName: "my_template" }), /STOP/);
  assert.equal(core.checkTemplateText({ body: "Hello {{name}}, your order is ready.", footer: "Reply STOP to unsubscribe", metaName: "my_template" }), null);
});

test("N-20/N-21: housekeeping keeps sent items; retry cannot resurrect a hand-sent or order-cancelled message", async () => {
  setNow(T0);
  const c = await person();
  await A.emitEvent("order_shipped", { phone: c.phone, refId: "LK-N20" });
  const [q] = await queue(forPhone(c.phone));
  await A.runQueue({ ids: [q.id] });
  const old = new RealDate(T0 - 200 * D).toISOString();
  await kv.kvPatch("wa_queue", q.id, { createdAt: old });
  await kv.kvDelete("wa_meta", "housekeeping");
  await A.runQueue({ limit: 1 });
  assert.ok((await queue((x) => x.id === q.id))[0], "old sent/simulated items stay (their ids block duplicates)");
  await kv.kvPatch("wa_queue", q.id, { manualSentAt: new RealDate().toISOString() });
  await assert.rejects(() => A.updateQueueItem(q.id, "retry"), /already sent this one by hand/);
  const c2 = await person();
  await A.emitEvent("order_delivered", { phone: c2.phone, refId: "LK-N21" });
  await A.cancelOrderMessages("LK-N21");
  const cancelled = (await queue(forPhone(c2.phone))).find((x) => x.status === "cancelled");
  assert.ok(cancelled);
  await assert.rejects(() => A.updateQueueItem(cancelled.id, "retry"), /cancelled on purpose/);
});
