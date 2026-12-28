/**
 * Cash-on-delivery journey on a phone: add to cart, checkout, place the order, track it, every delivery scene.
 *   ADMIN_EMAIL=.. ADMIN_PASSWORD=.. BASE_URL=.. node tests/e2e/cod-journey.spec.mjs
 *   PRICE_CHANGE=1  also changes a price while the shopper is on the checkout page (test stores only) and puts it back.
 *   HERO=1          also renders the home page with an admin hero image (test stores only) and clears it.
 * Turns COD on for the run and restores the previous setting. The test order ends as Delivered (cancelled if the run stops early); delete it afterwards on a real store.
 * All API calls run inside the page, so the script also works behind a browser proxy.
 */
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD.");
const SHOTS = process.env.SHOTS_DIR || path.join(process.cwd(), "tests/e2e/screenshots");
fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0;
let failed = 0;
const check = (ok, name, detail = "") => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const phone = { viewport: { width: 375, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const admin = await (await browser.newContext(phone)).newPage();
const page = await (await browser.newContext(phone)).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `cod-${name}.png`) });
const api = (method, url, body) =>
  admin.evaluate(
    async ([m, u, b]) => {
      const r = await fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    },
    [method, url, body]
  );

let codBefore = null;
let original = null;
let heroSet = false;
let orderId = "";
let delivered = false;
try {
  await admin.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
  const login = await api("POST", "/api/admin/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  check(login.status === 200, "admin signs in", String(login.status));
  codBefore = !!(await api("GET", "/api/settings")).json.settings?.codEnabled;
  check((await api("POST", "/api/settings", { codEnabled: true })).status === 200, "COD switched on for the test");
  // without updatedAt: the product editor's conflict check would refuse to put the old price back
  const { updatedAt: _seen, ...product } = (await api("GET", "/api/products")).json.products.find((p) => p.slug === "wild-forest-honey") || (await api("GET", "/api/products")).json.products[0];

  await page.goto(`${BASE}/product/${product.slug}`, { waitUntil: "load" });
  await page.getByRole("button", { name: /add to cart/i }).last().click();
  await page.waitForTimeout(1500);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  await shot("product");
  const badge = await page.evaluate(() => {
    const el = document.querySelector("nav[aria-label='Mobile navigation'] .cart-trigger-btn > span");
    if (!el) return "missing";
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top && (top === el || el.contains(top) || el.parentElement.contains(top)) ? "visible" : "covered";
  });
  check(badge === "visible", "cart count is visible above the buy bar", badge);

  await page.goto(`${BASE}/checkout`, { waitUntil: "load" });
  const buyer = { fullName: "Test Buyer", phone: "9876543217", email: "buyer@example.test", address: "1 Test Street", city: "Tirunelveli", pincode: "627011" };
  for (const [k, v] of Object.entries(buyer)) await page.locator(`[data-field="${k}"] input, [data-field="${k}"] textarea`).first().fill(v);
  const state = page.locator('[data-field="state"]');
  if (await state.locator("select").count()) await state.locator("select").selectOption({ label: "Tamil Nadu" });
  else {
    await state.getByRole("combobox").or(state.locator("button")).first().click();
    await page.getByRole("option", { name: "Tamil Nadu" }).first().click();
  }
  await page.getByText("Cash on Delivery", { exact: false }).first().click();
  await page.waitForTimeout(1800);
  const bar = page.getByTestId("checkout-bar");
  await shot("checkout");
  const box = await bar.boundingBox();
  check(!!box && Math.abs(box.y + box.height - 760) < 2, "pay bar rests at the bottom of the screen", JSON.stringify(box));

  if (process.env.PRICE_CHANGE) {
    original = product;
    const up = { ...product, variants: product.variants.map((v) => ({ ...v, price: v.price + 149 })) };
    check((await api("PUT", "/api/products", up)).status === 200, "admin raises the price during checkout");
    await bar.getByRole("button").click();
    await page.getByText(/Prices were updated/).first().waitFor({ timeout: 15000 }).then(() => check(true, "shopper is told the price changed, no order placed"), () => check(false, "shopper is told the price changed"));
    await shot("price-changed");
    check((await api("PUT", "/api/products", product)).status === 200, "price put back");
    original = null;
    await page.reload({ waitUntil: "load" });
    await page.getByText("Cash on Delivery", { exact: false }).first().click();
    await page.waitForTimeout(2000);
  }
  const placed = page.waitForResponse((r) => r.url().endsWith("/api/orders") && r.request().method() === "POST", { timeout: 30000 });
  await bar.getByRole("button").click();
  const res = await placed;
  orderId = (await res.json().catch(() => ({}))).order?.id || "";
  check(res.status() === 201 && !!orderId, "COD order is placed", `${res.status()} ${orderId}`);
  await page.waitForURL(/order-confirmation|confirmation|order/, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await shot("confirmation");

  for (const status of ["Placed", "Shipped", "Delivered"]) {
    if (status !== "Placed") {
      const r = await api("PUT", "/api/orders", { id: orderId, status, ...(status === "Shipped" ? { trackingCourier: "Other", trackingId: "TEST123" } : {}) });
      check(r.status === 200, `admin moves the order to ${status}`, `${r.status} ${r.json.error || ""}`);
      delivered = delivered || (r.status === 200 && status === "Delivered");
    }
    await page.goto(`${BASE}/track-order?order=${orderId}`, { waitUntil: "load" });
    await page.getByLabel("Mobile number or email").fill(buyer.phone);
    await page.locator("main").getByRole("button", { name: /^Track (my )?order/ }).click();
    await page.getByText("Total before delivery").or(page.getByText("Total", { exact: true })).first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2500);
    if (status === "Placed") check(await page.getByText("To be confirmed").first().isVisible(), "tracking says delivery is to be confirmed");
    await page.screenshot({ path: path.join(SHOTS, `cod-track-${status}.png`), fullPage: true });
    check(await page.getByText(status, { exact: false }).first().isVisible(), `tracking shows ${status}`);
  }

  if (process.env.HERO) {
    heroSet = true;
    check((await api("POST", "/api/site-images", { images: { home_hero_desktop: `${BASE}/images/hero/bg-desktop.webp` } })).status === 200, "admin hero image saved");
    // the home page is cached for a minute
    let shown = false;
    for (let i = 0; i < 9 && !shown; i++) {
      await page.goto(`${BASE}/`, { waitUntil: "load" });
      shown = (await page.locator("section[aria-labelledby='home-hero-title'].bg-ink").count()) > 0;
      if (!shown) await page.waitForTimeout(9000);
    }
    check(shown, "home page shows the admin hero image");
    const colour = await page.locator("#home-hero-title").evaluate((el) => getComputedStyle(el).color);
    check(/rgb\((2[0-5]\d), (2[0-5]\d), (2[0-5]\d)\)/.test(colour), "headline is light on the dark hero", colour);
    await shot("admin-hero");
  }
  check(errors.length === 0, "no page errors", errors.join(" | "));
} catch (e) {
  check(false, "journey finished", String(e.message).split("\n")[0]);
  await shot("crash").catch(() => {});
} finally {
  if (original) await api("PUT", "/api/products", original);
  if (heroSet) check((await api("POST", "/api/site-images", { images: { home_hero_desktop: "" } })).status === 200, "hero image cleared");
  if (orderId && !delivered) await api("PUT", "/api/orders", { id: orderId, status: "Cancelled" });
  if (codBefore !== null) check((await api("POST", "/api/settings", { codEnabled: codBefore })).status === 200, `COD setting restored (${codBefore})`);
  await browser.close();
}
console.log(`COD journey: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
