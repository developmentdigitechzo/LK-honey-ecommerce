/**
 * Shopping journey smoke test (plain Node + Playwright, no test runner).
 *
 *   BASE_URL=http://localhost:3102 node tests/e2e/shopping.spec.mjs
 *   SHOTS_DIR=/some/dir   (optional) where screenshots go; default ./tests/e2e/screenshots
 *
 * Runs at 375px and 1280px: shop filters + sort, PDP pack switch + add to cart + cart drawer qty,
 * enquiry-only product, cart page, checkout validation + payment-not-configured state, track order,
 * wishlist and account (logged out). Fails on console errors, hydration warnings or horizontal overflow.
 * Real payment is NOT exercised.
 */
import { createRequire } from "module";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3102").replace(/\/$/, "");
const SHOTS = process.env.SHOTS_DIR || path.join(process.cwd(), "tests/e2e/screenshots");
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
let failures = 0;
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const IGNORE = [/Download the React DevTools/i, /\[Fast Refresh\]/i, /\[HMR\]/i];

async function run(width) {
  const isMobile = width < 768;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctx = await browser.newContext({
    viewport: { width, height: isMobile ? 812 : 900 },
    deviceScaleFactor: process.env.DPR ? Number(process.env.DPR) : 1,
    hasTouch: isMobile,
    isMobile,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    const t = m.text();
    if ((m.type() === "error" || /hydrat/i.test(t)) && !IGNORE.some((r) => r.test(t))) errors.push(`${m.type()}: ${t.slice(0, 300)}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
  const tag = `${width}`;
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      check(`[${tag}] ${name}: section crashed`, false, String(e.message || e).split("\n")[0]);
      await page.keyboard.press("Escape").catch(() => {});
    }
  };

  const visit = async (url) => {
    errors.length = 0;
    await page.goto(`${BASE}${url}`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(400);
  };
  const noOverflow = async (label) => {
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`[${tag}] ${label}: no horizontal overflow`, o <= 1, `overflow ${o}px`);
  };
  const noErrors = (label) => check(`[${tag}] ${label}: no console errors`, errors.length === 0, errors.join(" | "));
  const shot = (name, full = true) => page.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`), fullPage: full });

  /* ---------------- shop */
  await step('shop', async () => {
    await visit("/shop");
    check(`[${tag}] shop: grid shows 4 products`, (await page.getByTestId("product-card").count()) === 4);
    await shot("shop");
    if (isMobile) {
      await page.getByRole("button", { name: /^Filters/ }).click();
      await page.waitForTimeout(500);
    }
    const scope = isMobile ? page.getByRole("dialog") : page.getByRole("complementary", { name: "Filters" });
    await scope.getByRole("radio", { name: "Honey Mixed Nuts" }).click();
    if (isMobile) {
      await page.getByRole("button", { name: /^Show 1/ }).click();
      await page.waitForTimeout(500);
    }
    check(`[${tag}] shop: category filter -> 1 product`, (await page.getByTestId("product-card").count()) === 1);
    check(`[${tag}] shop: URL synced`, page.url().includes("category=honey-mixed-nuts"), page.url());
    await visit("/shop?sort=price-desc");
    const first = await page.getByTestId("product-card").first().innerText();
    check(`[${tag}] shop: sort high->low puts Kashmir Saffron first`, /Kashmir Saffron/.test(first), first);
    await visit("/shop?q=forest");
    check(`[${tag}] shop: search param filters`, (await page.getByTestId("product-card").count()) === 1);
    noErrors("shop");
    await noOverflow("shop");
  });


  /* ---------------- PDP purchasable */
  await step('PDP purchasable', async () => {
    await visit("/product/eucalyptus-honey");
    check(`[${tag}] pdp: no broken images`, (await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length)) === 0);
    check(`[${tag}] pdp: JSON-LD Product with offers`, await page.evaluate(() => {
      const s = [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => JSON.parse(x.textContent || "{}"));
      const p = s.find((x) => x["@type"] === "Product");
      return !!p && Array.isArray(p.offers) && p.offers.length === 2 && !p.aggregateRating;
    }));
    await page.getByRole("radiogroup", { name: "Pack size for Eucalyptus Honey" }).first().getByRole("radio", { name: "1 kg" }).click();
    await page.waitForTimeout(300);
    const price = await page.getByTestId("pdp-price").innerText();
    check(`[${tag}] pdp: 1 kg shows ₹1,499`, price.includes("₹1,499"), price.replace(/\s+/g, " "));
    await shot("pdp", false);
    await page.getByRole("button", { name: /^Add to cart$/ }).first().click();
    await page.waitForTimeout(700);
    // open the cart: header button on desktop, tab bar below lg
    if (await page.locator("#header-cart-btn").count()) await page.locator("#header-cart-btn").click();
    else await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: /^Open cart/ }).click();
    await page.waitForTimeout(900);
    const lines = page.getByTestId("cart-line");
    check(`[${tag}] drawer: shows 1 line`, (await lines.count()) === 1);
    check(`[${tag}] drawer: line is 1 kg`, /1 kg/.test(await lines.first().innerText()));
    const drawer = page.getByTestId("cart-lines");
    await drawer.getByRole("button", { name: "Increase quantity of Eucalyptus Honey 1 kg" }).click();
    await page.waitForTimeout(300);
    check(`[${tag}] drawer: qty + works`, (await drawer.getByTestId("qty-value").innerText()).trim() === "2");
    const sub = await page.getByTestId("drawer-subtotal").innerText().catch(() => "");
    check(`[${tag}] drawer: subtotal ₹2,998`, sub.includes("2,998"), sub);
    await shot("cart-drawer", false);
    await drawer.getByRole("button", { name: "Decrease quantity of Eucalyptus Honey 1 kg" }).click();
    await page.waitForTimeout(300);
    check(`[${tag}] drawer: qty − works`, (await drawer.getByTestId("qty-value").innerText()).trim() === "1");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    noErrors("pdp + drawer");
    await noOverflow("pdp");
  });


  /* ---------------- PDP enquiry-only */
  await step('PDP enquiry-only', async () => {
    await visit("/product/honey-mixed-nuts");
    const main = page.getByTestId("pdp-buy");
    check(`[${tag}] nuts: no add-to-cart`, (await main.getByRole("button", { name: /add to cart/i }).count()) === 0);
    check(`[${tag}] nuts: WhatsApp enquiry present`, (await main.locator('a[href*="wa.me"]', { hasText: /WhatsApp/i }).count()) > 0);
    check(`[${tag}] nuts: "Price coming soon" shown`, (await main.getByText("Price coming soon").count()) > 0);
    await shot("pdp-nuts", false);
    noErrors("nuts");
    await noOverflow("nuts");
  });


  /* ---------------- cart page */
  await step('cart page', async () => {
    await visit("/cart");
    await page.getByTestId("cart-line").first().waitFor({ timeout: 10000 }).catch(() => {});
    check(`[${tag}] cart: line present`, (await page.locator("main").getByTestId("cart-line").count()) === 1);
    await page.getByTestId("totals-total").waitFor({ timeout: 15000 });
    const tot = await page.getByTestId("totals-total").innerText();
    check(`[${tag}] cart: server total shown`, /₹1,499/.test(tot), tot);
    await shot("cart");
    noErrors("cart");
    await noOverflow("cart");
  });


  /* ---------------- checkout */
  await step('checkout', async () => {
    await visit("/checkout");
    await page.getByRole("button", { name: /^(Pay|Place order)/ }).click();
    await page.waitForTimeout(500);
    check(`[${tag}] checkout: empty submit shows field errors`, (await page.getByText("Enter your full name.").count()) > 0 && (await page.getByText("Enter a valid 6-digit PIN code.").count()) > 0);
    await shot("checkout-errors");
    await page.locator('[data-field="fullName"] input, [data-field="fullName"] textarea').fill("Test Customer");
    await page.locator('[data-field="phone"] input, [data-field="phone"] textarea').fill("9876543210");
    await page.locator('[data-field="email"] input, [data-field="email"] textarea').fill("test@example.com");
    await page.locator('[data-field="address"] input, [data-field="address"] textarea').fill("12 Test Street, KTC Nagar");
    await page.locator('[data-field="city"] input, [data-field="city"] textarea').fill("Tirunelveli");
    await page.locator('[data-field="pincode"] input, [data-field="pincode"] textarea').fill("627011");
    // State starts empty on purpose (no silent default): pick it like a shopper does.
    await page.locator('[data-field="state"]').getByRole("combobox").first().click().catch(async () => page.locator('[data-field="state"] button').first().click());
    await page.getByRole("option", { name: "Tamil Nadu", exact: true }).first().click();
    await page.waitForTimeout(1200);
    check(`[${tag}] checkout: WhatsApp opt-in unticked by default`, !(await page.getByRole("checkbox", { name: /WhatsApp/ }).isChecked()));
    errors.length = 0;
    await page.getByRole("button", { name: /^(Pay|Place order)/ }).click();
    const alert = page.getByRole("alert").filter({ hasText: /payment|WhatsApp|set up|try again/i });
    await alert.first().waitFor({ timeout: 20000 }).catch(() => {});
    const alertText = (await alert.first().innerText().catch(() => "")).replace(/\s+/g, " ");
    check(`[${tag}] checkout: no keys -> clear error state`, alertText.length > 0, alertText.slice(0, 140));
    await shot("checkout-payment-error");
    // A 503 from /api/create-order logs a "Failed to load resource" console line; that is the expected error state.
    const unexpected = errors.filter((e) => !/Failed to load resource.*(503|502|500|401)/.test(e));
    check(`[${tag}] checkout: no unexpected console errors`, unexpected.length === 0, unexpected.join(" | "));
    await noOverflow("checkout");
  });


  /* ---------------- track order */
  await step('track order', async () => {
    await visit("/track-order");
    await page.getByLabel("Order number").fill("LK-000000-NOPE00");
    await page.getByLabel("Mobile number or email").fill("9876543210");
    await page.getByRole("button", { name: /^Track (my )?order/ }).click();
    await page.getByTestId("track-error").waitFor({ timeout: 15000 }).catch(() => {});
    check(`[${tag}] track: invalid id -> friendly error`, (await page.getByTestId("track-error").count()) === 1);
    await shot("track-order");
    check(`[${tag}] track: only expected 404 logged`, errors.every((e) => /404/.test(e)), errors.join(" | "));
    await noOverflow("track");
  });


  /* ---------------- wishlist */
  await step('wishlist', async () => {
    await visit("/shop");
    await page.getByRole("button", { name: "Save Wild Forest Honey to wishlist" }).click();
    await visit("/wishlist");
    await page.getByTestId("wishlist-grid").waitFor({ timeout: 10000 }).catch(() => {});
    check(`[${tag}] wishlist: saved item listed`, (await page.getByTestId("product-card").count()) === 1);
    await shot("wishlist");
    noErrors("wishlist");
    await noOverflow("wishlist");
  });


  /* ---------------- account (logged out) */
  await step('account (logged out)', async () => {
    await visit("/account");
    await page.getByTestId("account-guest").waitFor({ timeout: 10000 }).catch(() => {});
    check(`[${tag}] account: logged-out state`, (await page.getByTestId("account-guest").count()) === 1);
    await shot("account");
    check(`[${tag}] account: only expected 401 logged`, errors.every((e) => /401/.test(e)), errors.join(" | "));
    await noOverflow("account");
  });

  await browser.close();
}

for (const w of (process.env.WIDTHS || "375,1280").split(",").map(Number)) {
  console.log(`\n=== viewport ${w}px ===`);
  await run(w);
}
console.log(`\n${results.length - failures}/${results.length} checks passed. Screenshots: ${SHOTS}`);
process.exit(failures ? 1 : 0);
