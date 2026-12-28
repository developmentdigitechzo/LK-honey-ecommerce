/**
 * Honey guide chat + admin add/delete product round trip (plain node + Playwright).
 *
 *   BASE_URL=http://localhost:3100 ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/e2e/guide-and-products.spec.mjs
 *
 * Part 1 (no login), at 375 and 1280: the "Help me choose" launcher opens the guide, "Stocking up for the family"
 *   recommends only real catalogue packs with prices, adding one puts "View cart (n)" in the chat, no horizontal
 *   overflow, no console/page errors.
 * Part 2 (admin login): create "QA Guide Test Honey" in the admin form, check it is live on /product/<slug>,
 *   /shop and /api/products, then delete it from the admin list and check it is gone.
 *
 * Part 2 WRITES (and then removes) one product. On the JSON fallback store the runtime file is git-ignored;
 * against a real database it is a real row for a few seconds, so prefer a staging/throwaway DB. SKIP_ADMIN=1 skips it.
 * Exits 1 on any failure.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3100").replace(/\/$/, "");
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const SKIP_ADMIN = process.env.SKIP_ADMIN === "1";
const NAME = "QA Guide Test Honey";
const SLUG = "qa-guide-test-honey";

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
const watch = (page, tag) => {
  page.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${tag} console: ${m.text().slice(0, 160)}`);
  });
};

// ---- Part 1: the guide
for (const [w, h] of [[375, 780], [1280, 800]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  watch(page, `guide@${w}`);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Open the honey guide/ }).click();
  const dlg = page.getByRole("dialog", { name: "Honey guide" });
  check((await dlg.count()) === 1, `[${w}] guide opens`);
  await dlg.getByRole("button", { name: "Stocking up for the family" }).click();
  await page.waitForTimeout(1200);
  const adds = dlg.getByRole("button", { name: /^Add .* to cart/ });
  const n = await adds.count();
  check(n >= 1, `[${w}] recommends ${n} real pack(s)`);
  const text = await dlg.innerText();
  check(/₹\s?[\d,]+/.test(text), `[${w}] shows real prices`);
  check(!/cure|heal|immun|diabet|medicin|doctor/i.test(text), `[${w}] makes no health claims`);
  await adds.first().click();
  await page.waitForTimeout(500);
  check((await dlg.getByRole("button", { name: /View cart/ }).count()) === 1, `[${w}] added pack shows "View cart"`);
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `[${w}] no horizontal overflow`);
  await page.keyboard.press("Escape");
  check((await page.getByRole("dialog", { name: "Honey guide" }).count()) === 0, `[${w}] Escape closes the guide`);
  await page.close();
}

// ---- Part 2: admin add + delete
if (!SKIP_ADMIN) {
  if (!EMAIL || !PASSWORD) {
    console.error("ADMIN_EMAIL and ADMIN_PASSWORD are required (or set SKIP_ADMIN=1).");
    process.exit(2);
  }
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  watch(page, "admin");
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((u) => !u.pathname.includes("login"), { timeout: 30000 });

  await page.goto(`${BASE}/admin/products/new`, { waitUntil: "networkidle" });
  await page.getByLabel("Name").first().fill(NAME);
  await page.getByLabel("Description", { exact: true }).fill("Temporary QA product. Safe to delete.");
  await page.getByLabel("Pack size").first().fill("250 g");
  await page.getByLabel("Price (₹)").first().fill("399");
  const pick = async (label, opt) => {
    await page.getByLabel(label).first().click();
    await page.getByRole("option", { name: opt }).first().click();
  };
  await pick("Category", /Honey$/);
  await pick("Status", /Live in store/);
  await page.getByRole("button", { name: "Create product" }).click();
  await page.waitForURL(/\/admin\/products\/edit\//, { timeout: 30000 });
  check(true, "product created in admin");

  const listed = () =>
    page.evaluate(async () => {
      const d = await (await fetch("/api/products", { cache: "no-store" })).json();
      return (Array.isArray(d) ? d : d.products).map((x) => x.slug);
    });
  check((await listed()).includes(SLUG), "new product is in /api/products");
  const pdp = await page.goto(`${BASE}/product/${SLUG}`, { waitUntil: "networkidle" });
  check(pdp.status() === 200 && (await page.getByRole("heading", { name: NAME }).count()) > 0, "product page renders");
  await page.goto(`${BASE}/shop`, { waitUntil: "networkidle" });
  check((await page.getByText(NAME).count()) > 0, "product shows on /shop");

  await page.goto(`${BASE}/admin/products`, { waitUntil: "networkidle" });
  const card = page
    .locator("li,tr,article,[role=row],div")
    .filter({ hasText: NAME })
    .filter({ has: page.locator('[aria-label*="elete"]') })
    .last();
  await card.locator('[aria-label*="elete"]').first().click();
  await page.waitForTimeout(600);
  const confirm = page.getByRole("button", { name: /^(Delete|Yes, delete|Confirm)/ });
  if (await confirm.count()) await confirm.last().click();
  await page.waitForTimeout(2500);
  check(!(await listed()).includes(SLUG), "deleted product is gone from /api/products");
  await page.close();
}

const real = errors.filter((e) => !/Failed to load resource.*(401|404)/.test(e));
check(real.length === 0, `no console/page errors${real.length ? ": " + real.slice(0, 3).join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
