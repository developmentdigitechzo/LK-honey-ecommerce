/**
 * End-to-end test of the 20 WhatsApp automations in WHATSAPP_AUTOMATIONS_CHECKLIST.md.
 *
 *   node tests/whatsapp/run.js                      dry: nothing is sent, the gateway is faked
 *   node tests/whatsapp/run.js --live=9876543210    really sends, ONLY to that one number, one go per automation
 *   node tests/whatsapp/run.js --only=17,19         run some of them
 *
 * Runs the real library code and API route handlers in a throw-away folder with JSON files,
 * so the local database and the running website are never touched.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const assert = require("assert");
const Module = require("module");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const WORK = path.join(os.tmpdir(), "zuhi-wa-test");
const OUT = path.join(WORK, "out");
const BOX = path.join(WORK, "sandbox");
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
const LIVE = (arg("live") || "").replace(/\D/g, "");
const ONLY = (arg("only") || "").split(",").filter(Boolean).map(Number);
const TEST = LIVE ? (LIVE.length === 10 ? `91${LIVE}` : LIVE) : "919000000001";
const FRIEND = "919000000002";

/* ---------- compile ---------- */
function compile() {
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(WORK, { recursive: true });
  const entries = [
    "lib/automations.ts", "lib/engagement.ts", "lib/loyalty.ts", "lib/whatsapp.ts", "lib/order-service.ts",
    "lib/occasions.ts", "lib/contacts.ts", "lib/combos-visibility.ts", "lib/wa-inbound.ts",
    "app/api/cart-capture/route.ts", "app/api/create-order/route.ts", "app/api/orders/route.ts",
    "app/api/products/route.ts", "app/api/customers/route.ts", "app/api/notify-me/route.ts",
    "app/api/whatsapp/digitechzo/route.ts",
  ].map((f) => path.join(ROOT, "src", f)).filter((f) => fs.existsSync(f));
  entries.push(path.join(ROOT, "src", "middleware.ts"));
  const cfg = path.join(ROOT, "tsconfig.watest.json");
  fs.writeFileSync(cfg, JSON.stringify({
    extends: "./tsconfig.json",
    compilerOptions: { noEmit: false, incremental: false, isolatedModules: false, module: "commonjs", moduleResolution: "node", target: "ES2022", outDir: OUT, rootDir: "./src", jsx: "react-jsx" },
    include: [], files: entries,
  }));
  try {
    const r = spawnSync(process.execPath, [path.join(ROOT, "node_modules/typescript/bin/tsc"), "-p", cfg], { cwd: ROOT, encoding: "utf8" });
    if (!fs.existsSync(path.join(OUT, "lib", "automations.js"))) throw new Error(`compile failed:\n${r.stdout}`);
    const errors = (r.stdout || "").split("\n").filter((l) => /error TS/.test(l));
    if (errors.length) console.log(`compile warnings:\n${errors.slice(0, 5).join("\n")}`);
  } finally {
    fs.rmSync(cfg, { force: true });
  }
}

/* ---------- environment ---------- */
const realEnv = {};
if (fs.existsSync(path.join(ROOT, ".env"))) {
  for (const l of fs.readFileSync(path.join(ROOT, ".env"), "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
    if (m) realEnv[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
}
for (const k of Object.keys(process.env)) if (/^(WHATSAPP_|DIGITECHZO_|DATABASE_URL|POSTGRES|DB_|SMTP_|GEMINI|ANTHROPIC)/.test(k)) delete process.env[k];
Object.assign(process.env, {
  DIGITECHZO_API_KEY: LIVE ? realEnv.DIGITECHZO_API_KEY : "wag_fake_test_key",
  DIGITECHZO_DEVICE: LIVE ? realEnv.DIGITECHZO_DEVICE : "917000000000",
  DIGITECHZO_WEBHOOK_SECRET: "local-test-webhook-secret",
  WHATSAPP_ADMIN_NUMBER: TEST,
  WA_MARKETING_WEEKLY_CAP: "100",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000", // links sent to customers must still be public
  RAZORPAY_KEY_ID: "rzp_test_fake", RAZORPAY_KEY_SECRET: "fake", NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_fake",
  SESSION_SECRET: "local-test-session-secret-0123456789abcdef",
});

// Fixed daytime clock (12:00 IST today) so quiet hours do not depend on when the test runs
const RealDate = Date;
const noon = new RealDate(RealDate.now() + 330 * 60_000);
noon.setUTCHours(12, 0, 0, 0);
const SHIFT = noon.getTime() - 330 * 60_000 - RealDate.now();
global.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + SHIFT); }
  static now() { return RealDate.now() + SHIFT; }
};

/* ---------- fake / guarded network ---------- */
const sent = []; // every WhatsApp payload the code tried to send
const cancelled = []; // gateway message ids the code cancelled
const realFetch = global.fetch;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fakeId = 1000;
let failPhotos = false; // makes the fake gateway report that it could not fetch a photo
let real = false; // live mode: on only around the one step that shows each automation
async function forReal(fn) {
  real = true;
  try { return await fn(); } finally { real = false; }
}
global.fetch = async (url, init = {}) => {
  if (!String(url).includes("/api/v2/messages")) throw new Error(`unexpected network call in test: ${url}`);
  if (init.method === "DELETE") {
    cancelled.push(Number(String(url).split("/").pop()));
    return LIVE ? realFetch(url, init) : { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => "" };
  }
  const body = JSON.parse(init.body);
  sent.push(body);
  const ok = (id) => ({ ok: true, status: 202, json: async () => ({ ok: true, messages: [{ id, status: "queued" }] }), text: async () => "" });
  if (failPhotos && body.type === "media") return { ok: true, status: 202, json: async () => ({ ok: true, messages: [{ id: ++fakeId, status: "queued", error: "Could not download the file" }] }), text: async () => "" };
  if (!LIVE || !real || body.to !== TEST) { body.gatewayId = ++fakeId; return ok(body.gatewayId); } // never message anyone but the test number
  body.real = true;
  await sleep(4000);
  const res = await realFetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  const data = await res.json().catch(() => null);
  body.gatewayId = data?.messages?.[0]?.id;
  body.gatewayError = res.ok && data?.ok ? undefined : `${res.status} ${data?.message || data?.error}`;
  return { ok: res.ok, status: res.status, json: async () => data, text: async () => JSON.stringify(data) };
};
const realLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "razorpay") return function FakeRazorpay() { return { orders: { create: async ({ amount }) => ({ id: `order_test_${++fakeId}`, amount, currency: "INR" }) } }; };
  return realLoad.call(this, request, parent, isMain);
};
const realResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(OUT, request.slice(2));
  return realResolve.call(this, request, ...rest);
};

/* ---------- helpers ---------- */
let lib, route, NextRequest;
const load = (p) => require(path.join(OUT, p));
function freshSandbox() {
  fs.rmSync(path.join(BOX, "src"), { recursive: true, force: true });
  fs.mkdirSync(path.join(BOX, "src", "data"), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, "src", "data"))) {
    if (/^(custom-products|combos|custom-categories|store-settings|custom-coupons)\.json$/.test(f)) fs.copyFileSync(path.join(ROOT, "src", "data", f), path.join(BOX, "src", "data", f));
  }
  sent.length = 0;
  cancelled.length = 0;
}
const req = (url, method, body, headers = {}) => new NextRequest(`http://localhost:3000${url}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": `10.0.${fakeId % 250}.${++fakeId % 250}`, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
const queue = () => lib.kv.kvList("wa_queue");
const items = async (ruleId, phone = TEST) => (await queue()).filter((q) => q.ruleId === ruleId && q.phone === phone);
const consent = (phone = TEST, extra = {}) => lib.contacts.upsertContact({ phone, name: "Test Customer", optIn: true, source: "test", ...extra });
const to = (phone = TEST) => sent.filter((s) => s.to === phone);
const minutesUntil = (q) => Math.round((new Date(q.dueAt) - new Date(q.createdAt)) / 60_000);

/** Asserts the queue item and its delay, then makes it due and runs the real worker. Returns the text that went out. */
async function deliver(ruleId, delayMinutes, { phone = TEST, mustInclude = [] } = {}) {
  const q = (await items(ruleId, phone)).filter((x) => x.status === "pending");
  assert.strictEqual(q.length, 1, `${ruleId}: expected 1 pending message, found ${q.length}`);
  assert.strictEqual(minutesUntil(q[0]), delayMinutes, `${ruleId}: wrong delay`);
  await lib.automations.updateQueueItem(q[0].id, "send_now");
  // park everything else that is due, so only this automation's message goes out
  for (const other of await queue()) {
    if (other.id !== q[0].id && other.status === "pending" && new Date(other.dueAt) <= new Date()) await lib.automations.updateQueueItem(other.id, "cancel");
  }
  const before = sent.length;
  await forReal(() => lib.automations.runQueue());
  const after = (await items(ruleId, phone)).find((x) => x.id === q[0].id);
  assert.strictEqual(after.status, "sent", `${ruleId}: ${after.status} – ${after.reason}`);
  const msg = sent.slice(before).find((s) => s.to === phone && String(s.gatewayId) === after.messageId); // this rule's own message
  assert.ok(msg, `${ruleId}: nothing went to ${phone}`);
  for (const part of mustInclude) assert.ok(msg.message.includes(part), `${ruleId}: message misses "${part}":\n${msg.message}`);
  assert.ok(!/\{\{|\}\}|undefined|NaN|localhost/.test(msg.message), `${ruleId}: broken text:\n${msg.message}`);
  return msg.message;
}

async function product(filter = () => true) {
  const all = await lib.products.getProductsFromDb("published");
  const p = all.find((x) => x.price >= 400 && x.inStock !== false && !["hijab-essentials", "head-caps", "handbags-collection"].includes(x.categorySlug) && filter(x));
  assert.ok(p, "no suitable test product");
  return p;
}
async function placeOrder({ phone = TEST, couponCode, optIn = true } = {}) {
  if (optIn) await consent(phone);
  const p = await product();
  const order = await lib.orders.createOrderFromPriced({
    customer: { fullName: "Test Customer", email: "test@example.com", phone: phone.slice(2), address: "1 Test Street, Coimbatore 641008" },
    priced: { ok: true, items: [{ id: p.id, name: p.name, price: p.price, quantity: 2, weight: p.weight, image: p.image, lineTotal: p.price * 2, categorySlug: p.categorySlug }], subtotal: p.price * 2, deliveryCharge: 25, discount: 0, couponCode, total: p.price * 2 + 25 },
    paymentMethod: "Test", paymentStatus: "Paid",
  });
  await sleep(400);
  return { order, product: p };
}
async function setStatus(order, status) {
  const res = await route.orders.PUT(req("/api/orders", "PUT", { id: order.id, status }));
  assert.strictEqual(res.status, 200, `status change to ${status} failed`);
  await sleep(500);
}
async function inbound(message, { from = TEST, secret = "local-test-webhook-secret", id, extra = {} } = {}) {
  const raw = JSON.stringify({ message, from, name: "Test Customer", participant: null, isGroup: false, messageId: id || crypto.randomBytes(6).toString("hex"), type: "text", timestamp: Math.floor(Date.now() / 1000), device: process.env.DIGITECHZO_DEVICE, ...extra });
  const sig = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  assert.ok(route.inbound, "inbound webhook route /api/whatsapp/digitechzo does not exist");
  const before = sent.length;
  const res = await route.inbound.POST(req("/api/whatsapp/digitechzo", "POST", raw, { "x-gateway-signature": sig, "x-gateway-event": "message" }));
  return { status: res.status, out: sent.slice(before) };
}

/* ---------- the 20 ---------- */
const TESTS = [
  [1, "Order confirmation", async () => {
    const { order } = await placeOrder();
    await deliver("r_order_confirmation", 0, { mustInclude: [order.id, "confirmed"] });
  }],
  [2, "Shipped update", async () => {
    const { order } = await placeOrder();
    await setStatus(order, "Shipped");
    await deliver("r_order_shipped", 0, { mustInclude: [order.id, "https://zuhihijabs.in/account"] });
  }],
  [3, "Review request (3 days)", async () => {
    const { order, product: p } = await placeOrder();
    await setStatus(order, "Delivered");
    await deliver("r_review_request", 3 * 1440, { mustInclude: [p.name, "review"] });
  }],
  [4, "Abandoned cart 1 hour", async () => {
    await route.cart.POST(req("/api/cart-capture", "POST", { phone: TEST.slice(2), name: "Test Customer", optIn: true, total: 549, items: [{ name: "Mauve Modal Hijab", quantity: 1 }] }));
    await deliver("r_cart_1h", 60, { mustInclude: ["Mauve Modal Hijab", "https://zuhihijabs.in/checkout"] });
  }],
  [5, "Abandoned cart 24 hours + coupon", async () => {
    await route.cart.POST(req("/api/cart-capture", "POST", { phone: TEST.slice(2), name: "Test Customer", optIn: true, total: 549, items: [{ name: "Mauve Modal Hijab", quantity: 1 }] }));
    await deliver("r_cart_24h", 1440, { mustInclude: ["ZUHI50", "https://zuhihijabs.in/checkout"] });
  }],
  ...[[6, "Welcome day 0", "r_welcome_1", 0, "ZUHI50"], [7, "Welcome day 2 stylist", "r_welcome_2", 2880, "https://zuhihijabs.in/stylist"], [8, "Welcome day 5 last call", "r_welcome_3", 7200, "ZUHI50"]].map(([n, name, rule, delay, must]) => [n, name, async () => {
    const res = await route.customers.POST(req("/api/customers", "POST", { name: "Test Customer", email: `wa-test-${n}@example.com`, password: crypto.randomBytes(9).toString("hex"), phone: TEST.slice(2), waOptIn: true }));
    assert.strictEqual(res.status, 201, "sign-up failed");
    await sleep(500);
    await deliver(rule, delay, { mustInclude: [must] });
  }]),
  [9, "Browse reminder (3 hours)", async () => {
    await consent();
    const p = await product();
    await lib.engagement.recordView(TEST, p, false);
    await deliver("r_browse", 180, { mustInclude: [p.name, `https://zuhihijabs.in/product/${p.slug}`] });
  }],
  [10, "Style nudge (21 days)", async () => {
    const { order } = await placeOrder();
    await setStatus(order, "Delivered");
    await deliver("r_style_nudge", 21 * 1440, { mustInclude: ["MODEST10"] });
  }],
  [11, "New arrival in her fabric", async () => {
    const p = await product();
    const c = await consent();
    await lib.contacts.saveContact({ ...c, categories: [p.categorySlug] });
    await lib.engagement.onProductChanged(null, p);
    await deliver("r_new_arrival", 120, { mustInclude: [p.name] });
  }],
  [12, "Win-back offer (60 days)", async () => {
    await placeOrder();
    await deliver("r_winback", 60 * 1440, { mustInclude: ["MODEST10"] });
  }],
  [13, "Back in stock: one message, consent only", async () => {
    const p = await product();
    await lib.products.updateProductInDb(p.id, { stock: 0, inStock: false });
    const res = await route.notify.POST(req("/api/notify-me", "POST", { phone: TEST.slice(2), name: "Test Customer", productSlug: p.slug, consent: true, method: "whatsapp" }));
    assert.strictEqual(res.status, 200, "notify-me failed");
    await lib.engagement.saveWishlist(TEST, [p.slug]); // also on her wishlist: still only one message
    sent.length = 0;
    const put = await route.products.PUT(req("/api/products", "PUT", { id: p.id, stock: 12, inStock: true }));
    assert.strictEqual(put.status, 200, "restock failed");
    await sleep(800);
    assert.strictEqual(to().length, 0, `a message skipped the queue and consent check:\n${to()[0]?.message}`);
    for (const q of await items("r_back_in_stock")) await lib.automations.updateQueueItem(q.id, "send_now");
    await forReal(() => lib.automations.runQueue());
    assert.strictEqual(to().length, 1, `expected exactly 1 back-in-stock message, got ${to().length}`);
    assert.ok(to()[0].message.includes(p.name) && to()[0].message.includes(`/product/${p.slug}`));
  }],
  [14, "Zuhi Petals earned", async () => {
    const { order } = await placeOrder();
    await setStatus(order, "Delivered");
    const text = await deliver("r_petals_earned", 30, { mustInclude: ["Petals"] });
    assert.ok(/earned [1-9]\d* Zuhi Petals/.test(text), text);
  }],
  [15, "Referral reward", async () => {
    await consent();
    const w = await lib.loyalty.getWallet(TEST, { create: true, name: "Test Customer" });
    const code = await lib.loyalty.ensureReferralCode(w);
    const { order } = await placeOrder({ phone: FRIEND, couponCode: code });
    await setStatus(order, "Delivered");
    await deliver("r_referral_reward", 0, { mustInclude: [code, "150"] });
  }],
  [16, "Birthday wish", async () => {
    await consent();
    const w = await lib.loyalty.getWallet(TEST, { create: true, name: "Test Customer" });
    const ist = new Date(Date.now() + 330 * 60_000).toISOString();
    await lib.kv.kvPut("loyalty_wallets", { ...w, birthday: ist.slice(5, 10), birthdaySetAt: new Date(Date.now() - 40 * 86_400_000).toISOString() });
    assert.strictEqual(await lib.loyalty.runBirthdays(), 1, "birthday not detected");
    await deliver("r_birthday", 0, { mustInclude: ["Happy birthday", "100"] });
    assert.strictEqual(await lib.loyalty.runBirthdays(), 0, "birthday gift given twice");
  }],
  [17, "WhatsApp direct ordering (fabric / combo)", async () => {
    const { out, status } = await forReal(() => inbound("Chiffon"));
    assert.strictEqual(status, 200);
    const media = out.filter((m) => m.type === "media");
    assert.ok(media.length >= 1 && media.length <= 3, `expected 1–3 product photos, got ${media.length}`);
    for (const m of media) {
      assert.ok(m.media_type === "image" && /^https:\/\/\S+\.(jpe?g|png|webp)/i.test(m.url), `bad photo address: ${m.url}`);
      assert.ok(/₹\d/.test(m.caption) && /https:\/\/zuhihijabs\.in\/product\//.test(m.caption) && /chiffon/i.test(m.caption), m.caption);
    }
    assert.ok(out.some((m) => m.type === "text" && m.message.includes("https://zuhihijabs.in/shop")), "no shop / checkout link");
    const combo = await inbound("combo");
    assert.ok(combo.out.some((m) => /₹\d/.test(m.caption || "")), "no combo offers sent");
    await lib.visibility.setCombosVisible(false);
    const hidden = await inbound("bundle");
    assert.strictEqual(hidden.out.filter((m) => m.type === "media").length, 0, "combos were sent while switched off");
    await lib.visibility.setCombosVisible(true);
    failPhotos = true;
    const broken = await inbound("satin");
    failPhotos = false;
    assert.strictEqual(broken.out.filter((m) => m.type === "media").length, 1, "kept trying photos after one could not be fetched");
    assert.strictEqual(cancelled.length, 1, "the stuck photo was left in the gateway queue, where it holds back later messages");
    assert.ok(broken.out.some((m) => m.type === "text" && /₹\d/.test(m.message) && m.message.includes("/product/")), "photo failed and the customer got no price or link");
    const question = await inbound("Is the chiffon hijab good for summer wear in Chennai?");
    assert.strictEqual(question.out.length, 0, "a real question must be left to the Digitechzo AI bot");
  }],
  [18, "Payment drop-off recovery (5 min)", async () => {
    await consent();
    const p = await product();
    const body = { customer: { fullName: "Test Customer", email: "test@example.com", phone: TEST.slice(2), address: "1 Test Street, Coimbatore 641008" }, items: [{ id: p.id, quantity: 1 }] };
    const res = await route.createOrder.POST(req("/api/create-order", "POST", body));
    assert.strictEqual(res.status, 200, `create-order failed: ${JSON.stringify(await res.json())}`);
    await sleep(400);
    await deliver("r_payment_recovery", 5, { mustInclude: ["₹", "https://zuhihijabs.in/checkout"] });
    // paying cancels the reminder
    await route.createOrder.POST(req("/api/create-order", "POST", body));
    await sleep(400);
    await placeOrder();
    const left = (await items("r_payment_recovery")).filter((q) => q.status === "pending");
    assert.strictEqual(left.length, 0, "reminder still pending after the order was paid");
  }],
  [19, "Track / Order auto-reply", async () => {
    const { order } = await placeOrder();
    await setStatus(order, "Shipped");
    const a = await forReal(() => inbound("Track"));
    assert.strictEqual(a.status, 200);
    assert.strictEqual(a.out.length, 1, `expected 1 reply, got ${a.out.length}`);
    assert.ok(a.out[0].message.includes(order.id) && /on its way/i.test(a.out[0].message), a.out[0].message);
    const dup = await inbound("Order", { id: "same-id" });
    const again = await inbound("Order", { id: "same-id" });
    assert.strictEqual(dup.out.length, 1);
    assert.strictEqual(again.out.length, 0, "a retried webhook replied twice");
    const none = await inbound("track", { from: FRIEND });
    assert.ok(/couldn.t find/i.test(none.out[0]?.message || ""), "no reply for a number without orders");
    assert.strictEqual((await inbound("track", { secret: "wrong" })).status, 401, "unsigned request accepted");
    const gate = await load("middleware").middleware(req("/api/whatsapp/digitechzo", "POST", {}));
    assert.strictEqual(gate.status, 200, "the admin login wall blocks the gateway's webhook");
    assert.strictEqual((await inbound("track", { extra: { isGroup: true } })).out.length, 0, "replied inside a group");
    await inbound("STOP");
    assert.strictEqual((await lib.contacts.getContact(TEST)).optedOut, true, "STOP not recorded");
    await inbound("START");
    assert.strictEqual((await lib.contacts.getContact(TEST)).optedOut, false, "START not recorded");
  }],
  [20, "Admin new-order alert", async () => {
    const { order, product: p } = await forReal(() => placeOrder({ optIn: false }));
    const alert = to().find((s) => /New Zuhi order/i.test(s.message));
    assert.ok(alert, "no alert sent to the store number");
    for (const part of [order.id, "Test Customer", TEST.slice(2), `2 × ${p.name}`, "₹"]) assert.ok(alert.message.includes(part), `alert misses "${part}":\n${alert.message}`);
  }],
  [21, "Guard: no consent or STOP means no customer message", async () => {
    await placeOrder({ optIn: false });
    await lib.automations.runQueue();
    const q = (await items("r_order_confirmation"))[0];
    assert.strictEqual(q.status, "skipped", q.status);
    await consent();
    await lib.contacts.setOptOut(TEST, true, "test");
    await placeOrder({ optIn: false });
    await lib.automations.runQueue();
    assert.ok((await items("r_order_confirmation")).every((x) => x.status === "skipped"));
  }],
];

(async () => {
  if (LIVE && !(realEnv.DIGITECHZO_API_KEY && realEnv.DIGITECHZO_DEVICE)) throw new Error("--live needs DIGITECHZO_API_KEY and DIGITECHZO_DEVICE in .env");
  compile();
  process.env.NODE_PATH = path.join(ROOT, "node_modules");
  Module._initPaths();
  fs.mkdirSync(BOX, { recursive: true });
  process.chdir(BOX);
  freshSandbox();
  ({ NextRequest } = require("next/server"));
  lib = {
    kv: load("lib/kv-store"), automations: load("lib/automations"), contacts: load("lib/contacts"), engagement: load("lib/engagement"),
    loyalty: load("lib/loyalty"), orders: load("lib/order-service"), products: load("lib/products-store"), visibility: load("lib/combos-visibility"),
  };
  route = {
    cart: load("app/api/cart-capture/route"), createOrder: load("app/api/create-order/route"), orders: load("app/api/orders/route"),
    products: load("app/api/products/route"), customers: load("app/api/customers/route"), notify: load("app/api/notify-me/route"),
    inbound: fs.existsSync(path.join(OUT, "app/api/whatsapp/digitechzo/route.js")) ? load("app/api/whatsapp/digitechzo/route") : null,
  };
  const quiet = { log: console.log, warn: console.warn, error: console.error };
  const results = [];
  const delivered = [];
  for (const [n, name, fn] of TESTS) {
    if (ONLY.length && !ONLY.includes(n)) continue;
    if (LIVE && n === 21) continue;
    freshSandbox();
    console.warn = console.error = () => {};
    let error = "";
    try { await fn(); await sleep(300); } catch (e) { error = e.message; }
    Object.assign(console, quiet);
    const mine = sent.filter((s) => (LIVE ? s.real : s.to === TEST));
    delivered.push(...mine.map((s) => ({ n, id: s.gatewayId, error: s.gatewayError, type: s.type })));
    results.push({ n, name, ok: !error, error });
    console.log(`${error ? "FAIL" : "PASS"}  ${String(n).padStart(2)}. ${name}${LIVE ? `  (${mine.length} really sent)` : ""}${error ? `\n        ${error.split("\n").join("\n        ")}` : ""}`);
  }
  if (LIVE) {
    await sleep(20_000);
    console.log("\nDelivery status from Digitechzo:");
    const tally = {};
    for (const d of delivered) {
      let status = d.error || "not accepted";
      if (d.id) {
        const r = await realFetch(`https://connect.digitechzo.com/api/v2/messages/${d.id}`, { headers: { Authorization: `Bearer ${process.env.DIGITECHZO_API_KEY}` } }).then((x) => x.json()).catch(() => null);
        const m = r && typeof r.message === "object" ? r.message : r?.data || {};
        status = m.delivered_at ? "delivered" : m.status || "unknown";
        if (m.error) status += ` (${m.error})`;
      }
      tally[status] = (tally[status] || 0) + 1;
      console.log(`  #${d.n}  ${d.type}  message ${d.id || "-"}  ${status}`);
    }
    console.log(tally);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
