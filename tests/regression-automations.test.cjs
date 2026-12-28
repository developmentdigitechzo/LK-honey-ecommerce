/**
 * Automations (retention + notifications): flows, templates, consent, caps, refill timing, idempotency, simulation.
 * Runs against the JSON fallback store in a throw-away data folder (see tests/setup/register.cjs).
 */
process.env.WHATSAPP_DRY_RUN = "false"; // no keys + not dry-run = SIMULATION mode, which is what the owner has today
process.env.WA_SEND_INTERVAL_MS = "0";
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
const refill = require("@/lib/retention-refill");
const stats = require("@/lib/notify-stats");

/* ---------- frozen clock (so quiet hours and delays are deterministic) ---------- */
const RealDate = Date;
let fixed = new RealDate("2026-12-16T07:00:00.000Z").getTime(); // 12:30 IST, inside the allowed sending window
class FakeDate extends RealDate {
  constructor(...a) {
    if (a.length === 0) super(fixed);
    else super(...a);
  }
  static now() {
    return fixed;
  }
}
global.Date = FakeDate;
const T0 = fixed;
const H = 3_600_000;
const D = 24 * H;
const setNow = (ms) => { fixed = ms; };
test.after(() => { global.Date = RealDate; });

/* ---------- helpers ---------- */
let seq = 0;
const newPhone = () => `98${String(10000000 + ++seq)}`; // 10 digits
async function person({ optIn = true, confirmed = true, email, name = "Priya Nair" } = {}) {
  const phone = newPhone();
  const c = await contacts.upsertContact({ phone, name, email, optIn, confirmed, source: "test" });
  return c;
}
const queue = async (f = () => true) => (await kv.kvList("wa_queue")).filter(f);
const forPhone = (phone) => (q) => q.phone === phone;
const ids = (list) => list.map((q) => q.ruleId).sort();
const enable = async (...rules) => { for (const id of rules) await A.saveRule({ id, enabled: true }); };

// Promotional flows ship switched OFF (N-15); the tests below switch on the ones they exercise
test.before(async () => {
  await enable("r_cart_1h", "r_cart_24h", "r_refill", "r_review_request", "r_winback", "r_back_in_stock");
});

/* ================================================================== flows per trigger */

test("each store event enqueues exactly the right flows, with the right delays", async () => {
  setNow(T0);
  await enable("r_signup_1d", "r_signup_5d", "r_browse_1d");
  const cases = [
    ["order_placed", { refId: "LK-F1", amount: 750 }, ["r_order_confirmation", "r_winback"]],
    ["order_packed", { refId: "LK-F2" }, ["r_order_packed"]],
    ["order_shipped", { refId: "LK-F3" }, ["r_order_shipped"]],
    ["order_delivered", { refId: "LK-F4" }, ["r_order_delivered", "r_refill", "r_review_request"]],
    ["cart_abandoned", { refId: "cart-1", product: "Eucalyptus Honey", cartValue: 750 }, ["r_cart_1h", "r_cart_24h"]],
    ["payment_pending", { refId: "LK-F5", amount: 750 }, ["r_payment_recovery"]],
    ["customer_registered", { refId: "reg-1" }, ["r_signup_1d", "r_signup_5d"]],
    ["product_viewed", { product: "Eucalyptus Honey", productSlug: "eucalyptus-honey" }, ["r_browse_1d"]],
    ["back_in_stock", { refId: "bis-1", product: "Eucalyptus Honey", productSlug: "eucalyptus-honey" }, ["r_back_in_stock"]],
  ];
  const due = {};
  for (const [trigger, ctx, expected] of cases) {
    const c = await person();
    const n = await A.emitEvent(trigger, { phone: c.phone, name: c.name, ...ctx });
    const items = await queue(forPhone(c.phone));
    assert.deepEqual(ids(items), expected, `${trigger} should enqueue ${expected.join(", ")}`);
    assert.equal(n, expected.length, `${trigger} returns how many it queued`);
    for (const q of items) due[q.ruleId] = new RealDate(q.dueAt).getTime() - T0;
  }
  assert.equal(due.r_cart_1h, H, "abandoned cart 1: one hour");
  assert.equal(due.r_cart_24h, D, "abandoned cart 2: 24 hours");
  assert.equal(due.r_signup_1d, D, "sign-up nudge: 1 day");
  assert.equal(due.r_signup_5d, 5 * D, "sign-up nudge: 5 days");
  assert.equal(due.r_browse_1d, D, "looked but did not buy: 1 day");
  assert.equal(due.r_order_shipped, 0, "order updates are immediate");
  assert.equal(due.r_review_request, 3 * D, "review request: 3 days after delivery");
  assert.equal(due.r_winback, 60 * D, "win-back: 60 days");
});

test("a flow set to WhatsApp + email makes one item per channel; no email address = WhatsApp only", async () => {
  setNow(T0);
  await A.saveRule({ id: "r_order_packed", channels: ["whatsapp", "email"] });
  const withMail = await person({ email: "priya@example.com" });
  const noMail = await person();
  await A.emitEvent("order_packed", { phone: withMail.phone, email: "priya@example.com", refId: "LK-E1" });
  await A.emitEvent("order_packed", { phone: noMail.phone, refId: "LK-E2" });
  assert.deepEqual((await queue(forPhone(withMail.phone))).map((q) => q.channel).sort(), ["email", "whatsapp"]);
  assert.deepEqual((await queue(forPhone(noMail.phone))).map((q) => q.channel), ["whatsapp"]);
  await assert.rejects(() => A.saveRule({ id: "r_order_packed", channels: [] }), /WhatsApp, email or both/);
  await A.saveRule({ id: "r_order_packed", channels: ["whatsapp"] });
});

test("looked-but-did-not-buy only queues for known contacts who opted in", async () => {
  setNow(T0);
  await enable("r_browse_1d");
  const optedIn = await person();
  const unconfirmed = await person({ confirmed: false });
  const noConsent = await person({ optIn: false });
  const stopped = await person();
  await contacts.setOptOut(stopped.phone, true, "whatsapp");
  const unknown = newPhone();
  for (const p of [optedIn.phone, unconfirmed.phone, noConsent.phone, stopped.phone, unknown]) {
    await A.emitEvent("product_viewed", { phone: p, product: "Eucalyptus Honey", productSlug: "eucalyptus-honey" });
  }
  assert.equal((await queue(forPhone(optedIn.phone))).length, 1);
  for (const p of [unconfirmed.phone, noConsent.phone, stopped.phone]) assert.equal((await queue(forPhone(p))).length, 0, "no consent, no browse message");
  assert.equal((await queue((q) => q.trigger === "product_viewed" && q.phone.endsWith(unknown))).length, 0, "unknown number");
});

/* ================================================================== idempotent enqueue */

test("the same event twice makes ONE queue item (fixed id per flow, customer, reference, channel)", async () => {
  setNow(T0);
  const c = await person();
  const first = await A.emitEvent("order_shipped", { phone: c.phone, refId: "LK-IDEM1" });
  const second = await A.emitEvent("order_shipped", { phone: c.phone, refId: "LK-IDEM1" });
  assert.equal(first, 1);
  assert.equal(second, 0);
  const items = await queue(forPhone(c.phone));
  assert.equal(items.length, 1);
  assert.equal(items[0].id, A.idempotencyKey("r_order_shipped", c.phone, "LK-IDEM1", "whatsapp"));
});

/* ================================================================== stop if ordered / cancel */

test("stopIfOrderedSince cancels a win-back when the customer ordered again; an order also cancels pending cart reminders", async () => {
  setNow(T0);
  const c = await person();
  await A.emitEvent("order_placed", { phone: c.phone, refId: "LK-S1", amount: 750 }); // win-back #1 due in 60 days
  await A.emitEvent("cart_abandoned", { phone: c.phone, refId: "cart-s", product: "Eucalyptus Honey" });
  assert.equal((await queue((q) => q.phone === c.phone && q.trigger === "cart_abandoned" && q.status === "pending")).length, 2);

  setNow(T0 + H);
  await A.emitEvent("order_placed", { phone: c.phone, refId: "LK-S2", amount: 750 }); // ordered again
  const carts = await queue((q) => q.phone === c.phone && q.trigger === "cart_abandoned");
  assert.ok(carts.every((q) => q.status === "cancelled" && /completed an order/.test(q.reason)), "cart reminders cancelled by the order");

  setNow(T0 + 60 * D + 2 * H);
  await A.runQueue({ limit: 500 });
  const winbacks = (await queue((q) => q.phone === c.phone && q.ruleId === "r_winback")).sort((a, b) => a.refId.localeCompare(b.refId));
  assert.equal(winbacks[0].refId, "LK-S1");
  assert.equal(winbacks[0].status, "cancelled");
  assert.match(winbacks[0].reason, /ordered again/i);
  assert.equal(winbacks[1].status, "simulated", "the newest order's win-back is still due and goes out");
});

/* ================================================================== frequency cap */

test("per-customer frequency cap: one review request per 14 days, then allowed again", async () => {
  setNow(T0);
  await A.saveRule({ id: "r_refill", enabled: false });
  await A.saveRule({ id: "r_review_request", capMax: 1, capDays: 14 });
  const c = await person();
  await A.emitEvent("order_delivered", { phone: c.phone, refId: "LK-CAP1" });
  await A.emitEvent("order_delivered", { phone: c.phone, refId: "LK-CAP2" });

  setNow(T0 + 3 * D + H);
  await A.runQueue({ limit: 500 });
  const reviews = await queue((q) => q.phone === c.phone && q.ruleId === "r_review_request");
  assert.equal(reviews.filter((q) => q.status === "simulated").length, 1, "only one goes out");
  const capped = reviews.filter((q) => q.status === "skipped");
  assert.equal(capped.length, 1);
  assert.match(capped[0].reason, /Frequency cap/);

  setNow(T0 + 15 * D);
  await A.emitEvent("order_delivered", { phone: c.phone, refId: "LK-CAP3" });
  setNow(T0 + 18 * D + H);
  await A.runQueue({ limit: 500 });
  const third = (await queue((q) => q.phone === c.phone && q.refId === "LK-CAP3" && q.ruleId === "r_review_request"))[0];
  assert.equal(third.status, "simulated", "after the 14 days the cap no longer applies");
  await A.saveRule({ id: "r_refill", enabled: true });
});

test("frequency cap can be edited in the flow and is validated", async () => {
  const r = await A.saveRule({ id: "r_cart_1h", capMax: 3, capDays: 7 });
  assert.equal(r.capMax, 3);
  assert.equal(r.capDays, 7);
  const huge = await A.saveRule({ id: "r_cart_1h", capMax: 9999, capDays: 0 });
  assert.equal(huge.capMax, 50);
  assert.equal(huge.capDays, 1);
  await A.saveRule({ id: "r_cart_1h", capMax: 1, capDays: 2 });
});

/* ================================================================== consent */

test("consent: no opt-in, opted out (STOP) and unconfirmed web opt-ins are never messaged (marketing)", async () => {
  setNow(T0);
  const noConsent = await person({ optIn: false });
  const stopped = await person();
  const web = await person({ confirmed: false });
  await A.emitEvent("order_delivered", { phone: noConsent.phone, refId: "LK-K1" });
  await A.emitEvent("order_delivered", { phone: web.phone, refId: "LK-K2" });
  // STOP arrives on WhatsApp before the message goes out
  await A.emitEvent("order_delivered", { phone: stopped.phone, refId: "LK-K3" });
  const restore = quiet();
  try {
    const { handleGatewayMessage } = require("@/lib/wa-inbound");
    const r = await handleGatewayMessage({ from: stopped.phone, message: "STOP", messageId: "m-stop-1" });
    assert.deepEqual(r, { handled: true, intent: "stop" });
  } finally {
    restore();
  }
  assert.equal((await contacts.getContact(stopped.phone)).optedOut, true);

  setNow(T0 + 4 * D); // the order update, the review request and the refill are all due... refill later
  await A.runQueue({ limit: 500 });
  const by = (c, rule) => queue((q) => q.phone === c.phone && q.ruleId === rule).then((l) => l[0]);
  assert.equal((await by(noConsent, "r_order_delivered")).status, "skipped");
  assert.match((await by(noConsent, "r_order_delivered")).reason, /consent/i);
  assert.equal((await by(stopped, "r_order_delivered")).status, "skipped");
  assert.match((await by(stopped, "r_order_delivered")).reason, /opted out/i);
  assert.equal((await by(web, "r_order_delivered")).status, "simulated", "an order update only needs an opt-in");
  assert.equal((await by(web, "r_review_request")).status, "skipped", "marketing needs a CONFIRMED opt-in");
  assert.match((await by(web, "r_review_request")).reason, /confirmed/i);
  assert.equal((await by(stopped, "r_review_request")).status, "skipped");
});

test("START after STOP re-subscribes through the same handler", async () => {
  const c = await person();
  const restore = quiet();
  try {
    const { handleGatewayMessage } = require("@/lib/wa-inbound");
    await handleGatewayMessage({ from: c.phone, message: "stop", messageId: "m-stop-2" });
    assert.equal((await contacts.getContact(c.phone)).optedOut, true);
    await handleGatewayMessage({ from: c.phone, message: "START", messageId: "m-start-2" });
    assert.equal((await contacts.getContact(c.phone)).optedOut, false);
  } finally {
    restore();
  }
});

/* ================================================================== refill timing */

test("refill reminder: due N days after DELIVERY, N per pack size, soonest item wins, reorder link points at the order", async () => {
  const c500 = await person();
  const c1kg = await person();
  const cMix = await person();
  const delivered = "2026-12-10T05:00:00.000Z";
  const at = new RealDate(delivered).getTime();
  const item = (id, name, weight) => ({ id, name, weight, quantity: 1 });
  await A.emitEvent("order_delivered", { phone: c500.phone, refId: "LK-R500", at: delivered, items: [item("a", "Eucalyptus Honey", "500 g")] });
  await A.emitEvent("order_delivered", { phone: c1kg.phone, refId: "LK-R1K", at: delivered, items: [item("a", "Eucalyptus Honey", "1 kg")] });
  await A.emitEvent("order_delivered", { phone: cMix.phone, refId: "LK-RMIX", at: delivered, items: [item("b", "Wild Forest Honey", "1 kg"), item("a", "Eucalyptus Honey", "500 g")] });
  const refillOf = async (c) => (await queue((q) => q.phone === c.phone && q.ruleId === "r_refill"))[0];

  assert.equal(new RealDate((await refillOf(c500)).dueAt).getTime() - at, 30 * D, "500 g = 30 days");
  assert.equal(new RealDate((await refillOf(c1kg)).dueAt).getTime() - at, 60 * D, "1 kg = 60 days");
  const mix = await refillOf(cMix);
  assert.equal(new RealDate(mix.dueAt).getTime() - at, 30 * D, "the pack that runs out first sets the date");
  assert.equal(mix.vars.product, "Eucalyptus Honey");
  assert.equal(mix.vars.size, "500 g");
  assert.match(mix.vars.reorder_link, /\/cart\?reorder=LK-RMIX$/);

  // The owner changes the numbers: default 45, 500 g = 20, and one product's 500 g = 25
  await A.saveRule({ id: "r_refill", refill: { defaultDays: 45, packDays: { "500 g": 20 }, productDays: { "a|500 g": 25 } } });
  const o1 = await person(), o2 = await person(), o3 = await person();
  await A.emitEvent("order_delivered", { phone: o1.phone, refId: "LK-RC1", at: delivered, items: [item("z", "Other Honey", "500 g")] });
  await A.emitEvent("order_delivered", { phone: o2.phone, refId: "LK-RC2", at: delivered, items: [item("a", "Eucalyptus Honey", "500 g")] });
  await A.emitEvent("order_delivered", { phone: o3.phone, refId: "LK-RC3", at: delivered, items: [item("z", "Other Honey", "250 g")] });
  assert.equal(new RealDate((await refillOf(o1)).dueAt).getTime() - at, 20 * D, "pack default");
  assert.equal(new RealDate((await refillOf(o2)).dueAt).getTime() - at, 25 * D, "product + pack override wins");
  assert.equal(new RealDate((await refillOf(o3)).dueAt).getTime() - at, 45 * D, "unknown pack uses the default");
  await A.saveRule({ id: "r_refill", refill: refill.DEFAULT_REFILL });

  assert.equal(refill.refillDaysFor(undefined, { weight: "1 KG" }), 60);
  assert.equal(refill.normPack("500 gm"), "500g");
  assert.equal(refill.sanitizeRefill({ defaultDays: 99999, packDays: { "1 kg": -3, "2kg": 10 } }).defaultDays, 365);
  assert.deepEqual(refill.sanitizeRefill({ defaultDays: 30, packDays: { "1 kg": -3, "2kg": 10 } }).packDays, { "2kg": 10 });
});

test("refill reminder is cancelled when the customer reorders before it is due", async () => {
  setNow(T0);
  const c = await person();
  await A.emitEvent("order_delivered", { phone: c.phone, refId: "LK-RR1", items: [{ id: "a", name: "Eucalyptus Honey", weight: "500 g", quantity: 1 }] });
  setNow(T0 + 10 * D);
  await A.emitEvent("order_placed", { phone: c.phone, refId: "LK-RR2", amount: 750 });
  setNow(T0 + 31 * D + 2 * H);
  await A.runQueue({ limit: 500 });
  const r = (await queue((q) => q.phone === c.phone && q.ruleId === "r_refill"))[0];
  assert.equal(r.status, "cancelled");
  assert.match(r.reason, /ordered again/i);
});

/* ================================================================== simulation, opt-out line, wa.me */

test("with no WhatsApp / email keys a due message is SIMULATED with its full text and a wa.me link", async () => {
  setNow(T0);
  await A.saveRule({ id: "r_order_shipped", channels: ["whatsapp", "email"] });
  const c = await person({ email: "sim@example.com" });
  let fetched = 0;
  const realFetch = global.fetch;
  global.fetch = async () => { fetched++; throw new Error("network must not be used in simulation"); };
  try {
    await A.emitEvent("order_shipped", { phone: c.phone, name: c.name, email: "sim@example.com", refId: "LK-SIM1", trackingId: "ST999", courier: "ST Courier" });
    const r = await A.runQueue({ ids: (await queue(forPhone(c.phone))).map((q) => q.id) });
    assert.equal(r.simulated, 2);
    assert.equal(r.sent, 0);
  } finally {
    global.fetch = realFetch;
  }
  assert.equal(fetched, 0);
  const items = await queue(forPhone(c.phone));
  const wa = items.find((q) => q.channel === "whatsapp");
  const mail = items.find((q) => q.channel === "email");
  for (const q of items) {
    assert.equal(q.status, "simulated");
    assert.match(q.reason, /Simulation/);
    assert.ok(q.sentAt);
  }
  assert.match(wa.rendered.text, /LK-SIM1/);
  assert.match(wa.rendered.text, /ST999/);
  assert.match(wa.rendered.text, /STOP/, "every message carries the opt-out line");
  assert.ok(!/\{\{/.test(wa.rendered.text), "no unfilled variables");
  assert.match(mail.rendered.subject, /LK-SIM1/);
  assert.match(mail.rendered.html, /<html/);
  assert.match(mail.rendered.text, /STOP/);
  const link = send.waMeLink(c.phone, wa.rendered.text);
  assert.ok(link.startsWith(`https://wa.me/${c.phone}?text=`));
  assert.equal(decodeURIComponent(link.split("?text=")[1]), wa.rendered.text);
  await A.saveRule({ id: "r_order_shipped", channels: ["whatsapp"] });
});

/* ================================================================== idempotency under concurrency */

async function seedBatch(n, prefix) {
  setNow(T0);
  const phones = [];
  for (let i = 0; i < n; i++) {
    const c = await person();
    phones.push(c.phone);
    await A.emitEvent("order_shipped", { phone: c.phone, refId: `LK-${prefix}${i}` });
  }
  return (await queue((q) => phones.includes(q.phone) && q.ruleId === "r_order_shipped")).map((q) => q.id);
}

test("two or three runQueue calls at the same moment never process an item twice (simulated)", async () => {
  const idList = await seedBatch(12, "CONC");
  const runs = await Promise.all([A.runQueue({ ids: idList }), A.runQueue({ ids: idList }), A.runQueue({ ids: idList })]);
  const total = (k) => runs.reduce((a, r) => a + r[k], 0);
  assert.equal(total("processed"), 12);
  assert.equal(total("simulated"), 12);
  const items = await queue((q) => idList.includes(q.id));
  assert.equal(items.length, 12);
  for (const q of items) {
    assert.equal(q.status, "simulated");
    assert.equal(q.attempts, 1);
  }
});

test("two concurrent runs send each real WhatsApp message exactly once", async () => {
  const idList = await seedBatch(12, "REAL");
  const env = { k: process.env.DIGITECHZO_API_KEY, d: process.env.DIGITECHZO_DEVICE };
  process.env.DIGITECHZO_API_KEY = "wag_test";
  process.env.DIGITECHZO_DEVICE = "919000000000";
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    await new Promise((r) => setTimeout(r, 5)); // widen the race window
    return { ok: true, status: 200, json: async () => ({ ok: true, messages: [{ id: calls.length, status: "sent" }] }) };
  };
  try {
    const runs = await Promise.all([A.runQueue({ ids: idList }), A.runQueue({ ids: idList })]);
    assert.equal(runs.reduce((a, r) => a + r.sent, 0), 12);
  } finally {
    global.fetch = realFetch;
    for (const [k, v] of [["DIGITECHZO_API_KEY", env.k], ["DIGITECHZO_DEVICE", env.d]]) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
  assert.equal(calls.length, 12, "exactly one provider call per message");
  assert.equal(new Set(calls.map((c) => c.to)).size, 12, "no number was messaged twice");
  assert.ok(calls.every((c) => /STOP/.test(c.message)), "every real message carries the opt-out line");
  const items = await queue((q) => idList.includes(q.id));
  assert.ok(items.every((q) => q.status === "sent" && q.messageId));
});

test("an item stuck in 'sending' after a real send began is flagged for the owner, never auto-resent", async () => {
  setNow(T0);
  const c = await person();
  await A.emitEvent("order_shipped", { phone: c.phone, refId: "LK-STUCK" });
  const [q] = await queue(forPhone(c.phone));
  await kv.kvPut("wa_queue", { ...q, status: "sending", sendingReal: true, claimedAt: new RealDate(T0 - 40 * 60_000).toISOString() });
  await A.runQueue({ limit: 5 });
  const after = (await queue(forPhone(c.phone)))[0];
  assert.equal(after.status, "failed");
  assert.match(after.reason, /Interrupted/);
  // a plain stuck item (no send started) goes back to pending
  await kv.kvPut("wa_queue", { ...after, status: "sending", sendingReal: undefined, claimedAt: new RealDate(T0 - 40 * 60_000).toISOString() });
  await A.runQueue({ limit: 5 });
  assert.notEqual((await queue(forPhone(c.phone)))[0].status, "sending");
});

/* ================================================================== templates */

test("template variables: unknown ones are rejected, known ones render, empty Tamil falls back to English", async () => {
  const base = { key: "test_greeting", language: "en", category: "UTILITY", body: "Hi {{name}}, your {{product}} order {{order_id}} is packed." };
  await assert.rejects(() => tpls.saveTemplate({ ...base, body: "Hi {{name}}, {{foo}} is here today." }), /Unknown variable.*\{\{foo\}\}/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, body: "Hi {{Name}}, welcome to the store." }), /Unknown variable/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, body: "Hi {{ na-me }}, welcome to the store." }), /Unknown variable/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, subject: "Hello {{nope}}", channel: "email" }), /Unknown variable/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, body: "{{name}} your order is packed and on the way" }), /start or end/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, footer: "Thanks for shopping" }), /opt out/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, channel: "email", body: "Hello there, your order is packed." }), /subject/i);
  await assert.rejects(() => tpls.saveTemplate({ ...base, metaName: "Not Valid Name" }), /Meta template name/);
  await assert.rejects(() => tpls.saveTemplate({ ...base, body: "x".repeat(1100) }), /1024/);

  const saved = await tpls.saveTemplate({ ...base, metaName: "lk_test_greeting_v2" });
  assert.deepEqual(saved.paramOrder, ["name", "product", "order_id"]);
  assert.equal(saved.metaName, "lk_test_greeting_v2");
  assert.match(saved.footer, /STOP/, "a footer with the opt-out line is added when left empty");

  // The variables asked for in the brief all exist
  for (const k of ["name", "product", "size", "order_id", "total", "tracking_link", "reorder_link", "cart_link", "coupon_code", "store_name", "whatsapp_link"]) {
    assert.ok(core.VARIABLES.some((v) => v.key === k), `{{${k}}} is available`);
  }
  assert.equal(core.renderText("Hi {{name}}, {{order_id}}"), "Hi Priya, LK-1001");
  assert.deepEqual(core.unknownVariables("{{name}} {{x}} {{Y}}"), ["x", "Y"]);
  assert.ok(core.countChars("Hi {{name}}").rendered > 0);

  // Tamil slot: empty is allowed and means "send the English one"
  await tpls.saveTemplate({ key: "test_greeting", language: "ta", category: "UTILITY", body: "" });
  const resolved = await tpls.resolveTemplate("test_greeting", "ta");
  assert.equal(resolved.language, "en");
  await tpls.saveTemplate({ key: "test_greeting", language: "ta", category: "UTILITY", body: "வணக்கம் {{name}}, உங்கள் ஆர்டர் தயார்." });
  assert.equal((await tpls.resolveTemplate("test_greeting", "ta")).language, "ta");
});

test("seeded default templates are valid, warm, and make no health claims or false urgency", async () => {
  const all = await tpls.listAllTemplates();
  assert.ok(all.length >= 30, "WhatsApp and email versions are seeded");
  for (const t of all) {
    const err = tpls.validateTemplate(t);
    assert.equal(err, null, `${t.id}: ${err}`);
    assert.match(`${t.body} ${t.footer}`, /STOP/i, `${t.id} has an opt-out line`);
    assert.doesNotMatch(t.body, /only \d+ left|hurry|last chance|limited stock|while stock lasts|cure|heals?|immunity|diabetes|doctor|zuhi|hijab|petals|ramzan|fashion/i, t.id);
  }
  for (const key of ["order_packed", "abandoned_cart_24h", "signup_nudge_1d", "signup_nudge_5d", "browse_followup", "refill_reminder"]) {
    assert.ok(all.some((t) => t.key === key && t.channel !== "email"), `WhatsApp ${key}`);
    assert.ok(all.some((t) => t.key === key && t.channel === "email" && t.subject), `email ${key}`);
  }
});

/* ================================================================== coupons */

test("a flow coupon must be an existing active coupon; the message is skipped if it is no longer usable", async () => {
  setNow(T0);
  const { addCouponToDb, updateCouponInDb, getCouponByCode } = require("@/lib/coupons-store");
  await assert.rejects(() => A.saveRule({ id: "r_cart_24h", coupon: "NOSUCHCODE" }), /not an active coupon/);
  const created = await addCouponToDb({ code: "COMEBACK10", discountType: "percentage", discountValue: 10, status: "Active" });
  assert.equal(created.success, true);
  // never auto-created: the coupon list holds only what the test made
  const r = await A.saveRule({ id: "r_cart_24h", coupon: "comeback10", templateKey: "abandoned_cart_24h_coupon" });
  assert.equal(r.coupon, "COMEBACK10");

  const c = await person();
  await A.emitEvent("cart_abandoned", { phone: c.phone, refId: "cart-cp", product: "Eucalyptus Honey" });
  const item = (await queue((q) => q.phone === c.phone && q.ruleId === "r_cart_24h"))[0];
  assert.equal(item.vars.coupon_code, "COMEBACK10");
  setNow(T0 + D + H);
  await A.runQueue({ limit: 500 });
  const sent = (await queue((q) => q.id === item.id))[0];
  assert.equal(sent.status, "simulated");
  assert.match(sent.rendered.text, /COMEBACK10/);

  // coupon switched off by the owner after the message was queued -> skipped, not sent with a dead code
  const c2 = await person();
  setNow(T0);
  await A.emitEvent("cart_abandoned", { phone: c2.phone, refId: "cart-cp2", product: "Eucalyptus Honey" });
  const coupon = await getCouponByCode("COMEBACK10");
  await updateCouponInDb(coupon.id, { status: "Inactive" });
  setNow(T0 + D + H);
  await A.runQueue({ limit: 500 });
  const dead = (await queue((q) => q.phone === c2.phone && q.ruleId === "r_cart_24h"))[0];
  assert.equal(dead.status, "skipped");
  assert.match(dead.reason, /no longer active/);

  // a template that needs a code while the flow has none is skipped too
  await A.saveRule({ id: "r_cart_24h", coupon: "", templateKey: "abandoned_cart_24h_coupon" });
  const c3 = await person();
  setNow(T0);
  await A.emitEvent("cart_abandoned", { phone: c3.phone, refId: "cart-cp3", product: "Eucalyptus Honey" });
  setNow(T0 + D + H);
  await A.runQueue({ limit: 500 });
  const nocode = (await queue((q) => q.phone === c3.phone && q.ruleId === "r_cart_24h"))[0];
  assert.equal(nocode.status, "skipped");
  assert.match(nocode.reason, /coupon/i);
  await A.saveRule({ id: "r_cart_24h", templateKey: "abandoned_cart_24h" });
});

/* ================================================================== results, access, cron */

test("results: queued / sent / simulated / failed counts and 'converted' = an order within 7 days AFTER the message", () => {
  const phone = "919811111111";
  const sentAt = new RealDate("2026-12-01T06:00:00.000Z").getTime();
  const q = (id, status, extra = {}) => ({ id, ruleId: "r_winback", phone, status, sentAt: new RealDate(sentAt).toISOString(), refId: "LK-OLD", ...extra });
  const order = (id, ms, extra = {}) => ({ id, createdAt: ms, status: "Placed", paymentStatus: "Paid", totalAmount: 750, customer: { phone: "9811111111" }, ...extra });
  const orders = [
    order("LK-A", sentAt + 2 * D), // within 7 days -> converted
    order("LK-B", sentAt + 8 * D), // too late
    order("LK-C", sentAt - D), // before the message
    order("LK-D", sentAt + D, { status: "Cancelled" }), // cancelled orders do not count
    order("LK-E", sentAt + 3 * D, { customer: { phone: "9822222222" } }), // someone else
  ];
  const s = stats.computeFlowStats(
    [q("1", "sent"), q("2", "simulated"), q("3", "failed", { sentAt: undefined }), q("4", "pending", { sentAt: undefined }), q("5", "skipped", { sentAt: undefined }),
     { id: "6", ruleId: "r_order_shipped", phone, status: "sent", sentAt: new RealDate(sentAt).toISOString(), refId: "LK-X" }],
    orders,
    { r_winback: "marketing", r_order_shipped: "transactional" }
  );
  assert.deepEqual({ ...s.r_winback }, { queued: 1, sent: 1, simulated: 1, failed: 1, skipped: 1, cancelled: 0, converted: 1, revenue: 750 });
  assert.equal(s.r_order_shipped.converted, null, "order updates are not about selling");
});

test("access: managers can open Automations (marketing), staff cannot; cron needs CRON_SECRET", async () => {
  const perms = require("@/lib/permissions");
  assert.equal(perms.canAccessPage("manager", "/admin/automations"), true);
  assert.equal(perms.canAccessPage("staff", "/admin/automations"), false);
  assert.equal(perms.canAccessApi("manager", "/api/admin/automations", "POST"), true);
  assert.equal(perms.canAccessApi("staff", "/api/admin/automations", "GET"), false);

  // the admin API itself refuses a request with no session
  const route = require("@/app/api/admin/automations/route");
  const denied = await call(route.GET, req("/api/admin/automations", { method: "GET" }));
  assert.equal(denied.status, 401);

  const cron = require("@/app/api/cron/whatsapp/route");
  process.env.CRON_SECRET = "s3cret-for-tests";
  try {
    const none = await call(cron.GET, req("/api/cron/whatsapp", { method: "GET" }));
    assert.equal(none.status, 403);
    const wrong = await call(cron.GET, req("/api/cron/whatsapp", { method: "GET", headers: { "x-cron-secret": "nope" } }));
    assert.equal(wrong.status, 403);
    const okRes = await call(cron.GET, req("/api/cron/whatsapp", { method: "GET", headers: { "x-cron-secret": "s3cret-for-tests" } }));
    assert.equal(okRes.status, 200);
    assert.equal(okRes.json.success, true);
    assert.ok("simulated" in okRes.json && "batches" in okRes.json);
  } finally {
    delete process.env.CRON_SECRET;
  }
});
