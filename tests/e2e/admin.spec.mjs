/**
 * Admin smoke + flow check (plain node + Playwright, no test runner).
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... BASE_URL=http://localhost:3103 node tests/e2e/admin.spec.mjs
 *
 * Env:
 *   BASE_URL       default http://localhost:3103
 *   ADMIN_EMAIL    required (the server's ADMIN_EMAIL)
 *   ADMIN_PASSWORD required (the server's ADMIN_PASSWORD)
 *   SHOTS_DIR      where screenshots go (default test-results/admin)
 *   VIEWPORTS      comma list, default "375,1280" ("" + ORDER_FIXTURE=1 runs only the fixture)
 *   ORDER_FIXTURE  "1" = also enable COD, place one COD test order, open the order drawer,
 *                  move it New -> Processing -> Packed, then switch COD back off.
 *                  This writes a real order, so only use it against a throwaway data dir
 *                  (LK_DATA_DIR or a copy of the repo).
 *
 * WARNING: the product test saves Eucalyptus Honey twice (750 -> 760 -> 750) and creates +
 * deletes a coupon (ORDER_FIXTURE also deletes its order afterwards). On the JSON fallback store that rewrites src/data/custom-products.json
 * (same prices, but the file is re-serialised). Run against a copy / LK_DATA_DIR, or
 * `git checkout -- src/data/custom-products.json` afterwards.
 *
 * Per viewport (375 and 1280): wrong-password error, sign in, dashboard empty state,
 * products list, price edit round trip (checked on /api/products), coupon create + delete,
 * orders empty state, settings, every other admin page loads, sign out.
 * Fails on: console errors, hydration warnings, page errors, horizontal overflow.
 * Exits 1 on any failure.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3103").replace(/\/$/, "");
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const SHOTS = process.env.SHOTS_DIR || path.resolve("test-results/admin");
const ORDER_FIXTURE = process.env.ORDER_FIXTURE === "1";
if (!EMAIL || !PASSWORD) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (the same values the server was started with).");
  process.exit(2);
}
fs.mkdirSync(SHOTS, { recursive: true });

const PRODUCT_ID = "lk-eucalyptus-honey";
const PACK = "500 g";
const ORIGINAL_PRICE = 750;
const TEST_PRICE = 760;

const OTHER_PAGES = [
  "/admin/dashboard/reports",
  "/admin/products/new",
  "/admin/categories",
  "/admin/customers",
  "/admin/reviews",
  "/admin/messages",
  "/admin/subscribers",
  "/admin/whatsapp",
  "/admin/banners",
  "/admin/popups",
  "/admin/blog",
  "/admin/team",
  "/admin/audit",
];

const failures = [];
const passes = [];
const fail = (m) => { failures.push(m); console.log("  FAIL", m); };
const pass = (m) => { passes.push(m); console.log("  ok  ", m); };
const check = (cond, m) => (cond ? pass(m) : fail(m));

/** Failed requests that are expected and not the admin's fault. */
function isExpectedFailure(url, status) {
  // The wrong-password step gets a 401 from /api/admin/login on purpose; after sign-out the test probes /api/orders.
  if (status === 401 && (url.includes("/api/admin/login") || url.includes("/api/orders"))) return true;
  // Seed product + category photos (/images/lk/...) are not in public/ yet (asset gap, reported separately).
  if (status === 404 && url.includes("/images/lk/")) return true;
  // next/image optimiser answers 400/404 for those same missing seed files.
  if ((status === 400 || status === 404) && url.includes("/_next/image") && url.includes("%2Fimages%2Flk%2F")) return true;
  return false;
}
// Browser "Failed to load resource" console lines are covered by the response listener (it knows the URL).
const isResourceNoise = (text) => /^Failed to load resource/.test(text);

async function run(width) {
  console.log(`\n=== ${width}px ===`);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 812 : 900 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(180_000); // next dev compiles each page on first visit
  page.setDefaultTimeout(60_000);
  const problems = [];
  page.on("console", (m) => {
    const t = m.text();
    const url = m.location()?.url || "";
    if (/hydrat/i.test(t)) problems.push(`hydration: ${t.slice(0, 200)}`);
    else if (m.type() === "error" && !isResourceNoise(t)) problems.push(`console: ${t.slice(0, 200)} @ ${page.url()} ${url}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 200)} @ ${page.url()}`));
  page.on("response", (r) => {
    const u = r.url();
    if (r.status() >= 400 && u.startsWith(BASE) && !isExpectedFailure(u, r.status())) problems.push(`HTTP ${r.status()} ${u} (on ${page.url()})`);
  });

  const shot = (name, opts = {}) => page.screenshot({ path: path.join(SHOTS, `${name}-${width}.png`), fullPage: true, ...opts });
  const overflow = async (label) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(w <= 1, `${label}: no horizontal overflow (${w}px)`);
  };
  const settle = () => page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});

  // ---- login: wrong password, then right password
  await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const submit = page.locator('button[type=submit]');
  await submit.waitFor({ state: "visible", timeout: 120_000 });
  await page.waitForFunction(() => { const b = document.querySelector("button[type=submit]"); return b && !b.disabled && b.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 120_000 });
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill("definitely-wrong-password");
  await submit.click();
  const errText = await page.getByText(/invalid email or password/i).first().waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  check(errText, "wrong password shows an error");
  check(page.url().includes("/admin/login"), "wrong password stays on login");
  const credsShown = await page.getByText(/admin@|password123|default (email|password)/i).count();
  check(credsShown === 0, "no default credentials on login page");
  await shot("login");
  await overflow("login");

  await page.getByLabel("Password").fill(PASSWORD);
  await submit.click();
  await page.waitForURL("**/admin/dashboard", { timeout: 120_000 });
  pass("correct password signs in");

  // ---- dashboard
  await settle();
  await page.getByText(/ready for its first order|Needs action/i).first().waitFor({ timeout: 60_000 });
  const ordersRes = await page.request.get(`${BASE}/api/orders`);
  const ordersJson = await ordersRes.json().catch(() => ({}));
  const orderCount = (ordersJson.orders || ordersJson.data || []).length;
  if (orderCount === 0) check(await page.getByRole("heading", { name: "Your store is ready for its first order" }).isVisible(), "dashboard empty state shown (0 orders)");
  else pass(`dashboard loaded (${orderCount} orders, empty state not expected)`);
  await shot("dashboard");
  if (width === 375) await (async () => {
    const hi = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, storageState: await ctx.storageState() });
    const p2 = await hi.newPage();
    await p2.goto(`${BASE}/admin/dashboard`, { waitUntil: "networkidle", timeout: 120_000 });
    await p2.getByText(/ready for its first order|Needs action/i).first().waitFor({ timeout: 60_000 });
    await p2.screenshot({ path: path.join(SHOTS, "dashboard-375@2x.png"), fullPage: true });
    await hi.close();
  })();
  await overflow("dashboard");

  // ---- products list
  await page.goto(`${BASE}/admin/products`, { waitUntil: "domcontentloaded" });
  await settle();
  await page.getByText("Eucalyptus Honey").first().waitFor({ timeout: 60_000 });
  pass("products list shows Eucalyptus Honey");
  await shot("products");
  await overflow("products");

  // ---- edit Eucalyptus Honey 500 g price -> 760 -> check API -> back to 750
  const setPackPrice = async (value) => {
    await page.goto(`${BASE}/admin/products/edit/${PRODUCT_ID}`, { waitUntil: "domcontentloaded" });
    await settle();
    const sizes = page.getByLabel("Pack size");
    await sizes.first().waitFor({ timeout: 60_000 });
    const n = await sizes.count();
    let idx = -1;
    for (let i = 0; i < n; i++) if ((await sizes.nth(i).inputValue()).trim() === PACK) idx = i;
    if (idx < 0) throw new Error(`pack ${PACK} not found in editor`);
    const price = page.getByLabel("Price (₹)").nth(idx);
    await price.fill(String(value));
    const save = page.getByRole("button", { name: "Save changes" });
    const resp = page.waitForResponse((r) => r.url().includes("/api/products") && r.request().method() === "PUT", { timeout: 60_000 });
    await save.click();
    const r = await resp;
    check(r.ok(), `save price ${value} -> HTTP ${r.status()}`);
  };
  const apiPrice = async () => {
    const r = await page.request.get(`${BASE}/api/products?id=${PRODUCT_ID}`);
    const j = await r.json();
    const p = j.product || (Array.isArray(j.products) ? j.products.find((x) => x.id === PRODUCT_ID) : j);
    return p?.variants?.find((v) => v.size === PACK)?.price;
  };
  try {
    await setPackPrice(TEST_PRICE);
    if (width === 375) await shot("product-edit");
    check((await apiPrice()) === TEST_PRICE, `/api/products shows ${PACK} at ${TEST_PRICE}`);
    const pub = await page.request.get(`${BASE}/api/products`);
    const list = (await pub.json()).products || [];
    const pubPrice = list.find((x) => x.id === PRODUCT_ID)?.variants?.find((v) => v.size === PACK)?.price;
    check(pubPrice === TEST_PRICE, `public /api/products list reflects ${TEST_PRICE}`);
  } finally {
    await setPackPrice(ORIGINAL_PRICE).catch((e) => fail(`revert price: ${e.message}`));
    check((await apiPrice()) === ORIGINAL_PRICE, `price reverted to ${ORIGINAL_PRICE}`);
  }

  // ---- coupons: create then delete
  const code = `E2E${width}${Date.now().toString().slice(-5)}`;
  await page.goto(`${BASE}/admin/coupons`, { waitUntil: "domcontentloaded" });
  await settle();
  await page.getByRole("button", { name: "New coupon" }).first().click();
  await page.getByLabel("Code").fill(code);
  await page.getByLabel(/Discount \((%|₹)\)/).fill("10");
  const created = page.waitForResponse((r) => r.url().includes("/api/coupons") && r.request().method() === "POST", { timeout: 60_000 });
  await page.getByRole("button", { name: "Create coupon" }).click();
  check((await created).ok(), "coupon created");
  await page.getByText(code).first().waitFor({ timeout: 30_000 });
  await shot("coupons");
  await overflow("coupons");
  await page.getByRole("button", { name: `Delete ${code}` }).click();
  const deleted = page.waitForResponse((r) => r.url().includes("/api/coupons") && r.request().method() === "DELETE", { timeout: 60_000 });
  await page.getByRole("alertdialog").getByRole("button", { name: /delete/i }).click();
  check((await deleted).ok(), "test coupon deleted");

  // ---- orders
  await page.goto(`${BASE}/admin/orders`, { waitUntil: "domcontentloaded" });
  await settle();
  if (orderCount === 0) {
    await page.getByText("No orders yet").first().waitFor({ timeout: 60_000 });
    pass("orders empty state shown");
  } else pass("orders page loaded");
  await shot("orders");
  await overflow("orders");

  // ---- settings
  await page.goto(`${BASE}/admin/settings`, { waitUntil: "domcontentloaded" });
  await settle();
  await page.getByText("Delivery charges").first().waitFor({ timeout: 60_000 });
  pass("settings loaded");
  await shot("settings");
  await overflow("settings");

  // ---- admin bug-hunt regressions (UI side). Writes a throw-away team member + coupon, and restores settings.
  await (async () => {
    const api = (method, url, data) => page.request.fetch(`${BASE}${url}`, { method, data });
    const before = (await (await api("GET", "/api/settings")).json()).settings || {};

    // B02: the product form has an explicit "Available to buy" switch (and it is on for a live product)
    await page.goto(`${BASE}/admin/products/edit/${PRODUCT_ID}`, { waitUntil: "domcontentloaded" });
    await settle();
    await page.getByText("Available to buy").first().waitFor({ timeout: 60_000 });
    pass("B02 product form shows the 'Available to buy' switch");

    // U03: leaving the product editor through an in-app link with unsaved edits asks first
    let dialogs = 0;
    const onDialog = async (d) => { dialogs++; await d.dismiss(); };
    page.on("dialog", onDialog);
    await page.getByLabel("Name").first().fill("Unsaved edit");
    await page.getByRole("link", { name: "Back" }).first().click();
    await page.waitForTimeout(800);
    check(/\/admin\/products\/edit\//.test(page.url()) && dialogs === 1, `U03 unsaved product edit: in-app Back asks to confirm and stays (dialogs ${dialogs})`);
    page.off("dialog", onDialog);

    // U02: a flat fee like 1.2.3 is refused in the form and nothing is saved
    await api("POST", "/api/settings", { shippingMode: "flat", flatFee: 60 });
    await page.goto(`${BASE}/admin/settings`, { waitUntil: "domcontentloaded" });
    await settle();
    await page.getByLabel("Flat fee (₹)").fill("1.2.3");
    await page.getByRole("button", { name: "Save settings" }).click();
    await page.getByText("Enter an amount like 60 or 60.50").first().waitFor({ timeout: 15_000 }).then(() => pass("U02 bad flat fee shows a field error"), () => fail("U02 no field error for flat fee 1.2.3"));
    check(!(await page.getByText("Settings saved").count()), "U02 no 'Settings saved' toast for a refused save");
    check((await (await api("GET", "/api/settings")).json()).settings.flatFee === 60, "U02 flat fee unchanged on the server (60)");
    // U06: the owner sees the owner login form
    check((await page.getByLabel("Current password").count()) > 0, "U06 owner sees the 'Your login' form");
    await api("POST", "/api/settings", { shippingMode: before.shippingMode || "pending", flatFee: Number(before.flatFee) || 0 });

    // U06: a Super Admin TEAM member does not
    const memberEmail = `sa-${width}-${Date.now().toString().slice(-6)}@e2e.test`;
    const created = await (await api("POST", "/api/admin/team", { email: memberEmail, name: "E2E SA", role: "super_admin", password: "E2e-Member-Pass-1" })).json();
    const mctx = await browser.newContext({ viewport: { width, height: 900 } });
    try {
      const mpage = await mctx.newPage();
      mpage.setDefaultNavigationTimeout(180_000);
      const lr = await mpage.request.post(`${BASE}/api/admin/login`, { data: { email: memberEmail, password: "E2e-Member-Pass-1" } });
      check(lr.ok(), "U06 team Super Admin signs in");
      await mpage.goto(`${BASE}/admin/settings`, { waitUntil: "domcontentloaded" });
      await mpage.getByText("Delivery charges").first().waitFor({ timeout: 60_000 });
      await mpage.waitForTimeout(800);
      check((await mpage.getByLabel("Current password").count()) === 0, "U06 team Super Admin is not shown the owner login form");
    } finally {
      await mctx.close();
      if (created?.member?.id) await api("DELETE", `/api/admin/team?id=${created.member.id}`);
    }

    // U05: coupon dates are India days, not browser time (a browser in New Zealand still reads 16 Dec)
    const tzCode = `TZ${width}${Date.now().toString().slice(-5)}`;
    const cr = await (await api("POST", "/api/coupons", { code: tzCode, discountType: "percentage", discountValue: 10, expiresAt: "2026-12-16", startsAt: "2026-12-10" })).json();
    const nz = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "Pacific/Auckland", storageState: await ctx.storageState() });
    try {
      const npage = await nz.newPage();
      npage.setDefaultNavigationTimeout(180_000);
      await npage.goto(`${BASE}/admin/coupons`, { waitUntil: "domcontentloaded" });
      await npage.getByText(tzCode).first().waitFor({ timeout: 60_000 });
      const body = await npage.locator("body").innerText();
      check(/until 16 Dec 2026/.test(body), "U05 coupon 'until 16 Dec 2026' reads the same in a New Zealand browser");
    } finally {
      await nz.close();
      if (cr?.coupon?.id) await api("DELETE", `/api/coupons?id=${cr.coupon.id}`);
    }
  })();

  // ---- every other page loads without errors / overflow
  for (const p of OTHER_PAGES) {
    const r = await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded" });
    await settle();
    await page.waitForTimeout(500);
    check(r && r.status() < 400 && !page.url().includes("/admin/login"), `${p} loads (${r?.status()})`);
    await overflow(p);
    if (width === 375) await shot(p.replace(/\W+/g, "_").replace(/^_/, ""));
  }

  // ---- sign out
  await page.goto(`${BASE}/admin/dashboard`, { waitUntil: "domcontentloaded" });
  await settle();
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await page.waitForURL("**/admin/login**", { timeout: 60_000 });
  const after = await page.request.get(`${BASE}/api/orders`);
  check(after.status() === 401 || after.status() === 403, `after sign out, admin API refuses (${after.status()})`);
  pass("signed out");

  for (const pr of problems) fail(`[${width}] ${pr}`);
  if (!problems.length) pass(`[${width}] no console errors / hydration warnings / page errors`);
  await browser.close();
}

/** Optional: one COD order so the order drawer can be checked (writes data!). */
async function orderFixture() {
  console.log("\n=== order fixture (375px @2x) ===");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const problems = [];
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE) && !isExpectedFailure(r.url(), r.status())) problems.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on("console", (m) => { if (m.type() === "error" && !isResourceNoise(m.text())) problems.push(m.text().slice(0, 200)); if (/hydrat/i.test(m.text())) problems.push("hydration: " + m.text().slice(0, 200)); });
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message.slice(0, 200)));

  const login = await page.request.post(`${BASE}/api/admin/login`, { data: { email: EMAIL, password: PASSWORD } });
  check(login.ok(), "fixture: API sign in");
  const before = (await (await page.request.get(`${BASE}/api/settings`)).json()).settings || {};
  const setCod = (on) => page.request.post(`${BASE}/api/settings`, { data: { codEnabled: on } });
  let orderId = "";
  try {
    check((await setCod(true)).ok(), "fixture: COD switched on");
    const r = await page.request.post(`${BASE}/api/orders`, {
      data: {
        paymentMethod: "Cash on Delivery",
        customer: { fullName: "Test Buyer", email: "buyer@example.test", phone: "9876543210", address: "1 Test Street", city: "Tirunelveli", state: "Tamil Nadu", pincode: "627011" },
        items: [{ id: PRODUCT_ID, quantity: 1, weight: PACK }],
      },
    });
    const j = await r.json().catch(() => ({}));
    orderId = j.order?.id || "";
    check(r.ok() && !!orderId, `fixture: COD order placed (${r.status()} ${j.error || orderId})`);
    if (!orderId) return;

    await page.goto(`${BASE}/admin/orders?id=${encodeURIComponent(orderId)}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.getByText(`Order ${orderId}`).first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SHOTS, "order-detail-375@2x.png") });
    pass("fixture: order drawer opens");

    // U04: courier + tracking typed in the drawer travel with the skip-step button ("Mark shipped" on a New order)
    const r2 = await page.request.post(`${BASE}/api/orders`, {
      data: {
        paymentMethod: "Cash on Delivery",
        customer: { fullName: "Test Buyer", email: "buyer2@example.test", phone: "9876543211", address: "2 Test Street", city: "Tirunelveli", state: "Tamil Nadu", pincode: "627011" },
        items: [{ id: PRODUCT_ID, quantity: 1, weight: PACK }],
      },
    });
    const id2 = (await r2.json().catch(() => ({}))).order?.id;
    if (id2) {
      try {
        await page.goto(`${BASE}/admin/orders?id=${encodeURIComponent(id2)}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
        await page.getByText(`Order ${id2}`).first().waitFor({ timeout: 60_000 });
        await page.getByLabel("Courier").fill("India Post");
        await page.getByLabel("Tracking ID").fill("TRKE2E1");
        const resp = page.waitForResponse((x) => x.url().includes("/api/orders") && x.request().method() === "PUT", { timeout: 60_000 });
        await page.getByRole("button", { name: "Mark shipped" }).first().click();
        await resp;
        const saved = (await (await page.request.get(`${BASE}/api/orders?id=${encodeURIComponent(id2)}`)).json()).order || {};
        check(saved.status === "Shipped" && saved.trackingId === "TRKE2E1" && saved.trackingCourier === "India Post", `U04 'Mark shipped' on a New order keeps courier + tracking (${saved.status} / ${saved.trackingCourier} / ${saved.trackingId})`);
      } finally {
        await page.request.delete(`${BASE}/api/orders?id=${encodeURIComponent(id2)}`).catch(() => {});
      }
    } else fail("U04 could not place the second fixture order");
    await page.goto(`${BASE}/admin/orders?id=${encodeURIComponent(orderId)}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.getByText(`Order ${orderId}`).first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(600);

    for (const [btn, status] of [["Start processing", "Processing"], ["Mark packed", "Packed"]]) {
      const resp = page.waitForResponse((x) => x.url().includes("/api/orders") && x.request().method() === "PUT", { timeout: 60_000 });
      await page.getByRole("button", { name: btn }).first().click();
      const x = await resp;
      const body = await x.json().catch(() => ({}));
      check(x.ok() && body.order?.status === status, `fixture: ${btn} -> ${status}`);
    }
    await page.screenshot({ path: path.join(SHOTS, "order-detail-packed-375@2x.png") });
    const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(w <= 1, `fixture: no horizontal overflow (${w}px)`);
  } finally {
    if (orderId) {
      const del = await page.request.delete(`${BASE}/api/orders?id=${encodeURIComponent(orderId)}`).catch(() => null);
      check(!!del && del.ok(), "fixture: test order deleted");
    }
    await setCod(Boolean(before.codEnabled)).catch(() => {});
    for (const pr of problems) fail(`[fixture] ${pr}`);
    await browser.close();
  }
}

const VIEWPORTS = (process.env.VIEWPORTS ?? "375,1280").split(",").map((x) => Number(x.trim())).filter(Boolean);
try {
  for (const w of VIEWPORTS) await run(w);
  if (ORDER_FIXTURE) await orderFixture();
} catch (e) {
  fail(`crashed: ${e.stack || e.message}`);
}
console.log(`\n${passes.length} passed, ${failures.length} failed. Screenshots: ${SHOTS}`);
process.exit(failures.length ? 1 : 0);
