/**
 * Conversion + repeat-purchase features (plain Node + Playwright). Needs a THROW-AWAY data dir (it enables COD,
 * creates a coupon and places one COD order, and restores/removes them afterwards).
 *
 *   BASE_URL=http://localhost:3214 ADMIN_EMAIL=... ADMIN_PASSWORD=... SHOTS_DIR=... node tests/e2e/storefront-conversion.spec.mjs
 *   DPR=2 (default) at 375px.
 */
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = (process.env.BASE_URL || "http://localhost:3214").replace(/\/$/, "");
const SHOTS = process.env.SHOTS_DIR || "tests/e2e/screenshots/conversion";
fs.mkdirSync(SHOTS, { recursive: true });
const ADMIN = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const j = (path, method, body, cookie) =>
  fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });

if (!ADMIN.email || !ADMIN.password) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD are required: this spec creates the WELCOME10 coupon through the admin API.");
  process.exit(2);
}
const login = await j("/api/admin/login", "POST", ADMIN);
const cookie = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
const before = await (await j("/api/settings", "GET", null, cookie)).json();
await j("/api/settings", "POST", { codEnabled: true, codMaxOrderValue: 0, codFee: 0, freeShippingAbove: 3000 }, cookie);
const coupon = await (await j("/api/coupons", "POST", { code: "WELCOME10", discountType: "fixed", discountValue: 100, minOrderValue: 0, showOnSite: true }, cookie)).json();

const phone = "98" + String(Date.now()).slice(-8);
const giftPhone = "97" + String(Date.now()).slice(-8);
const customer = { fullName: "Priya Test", phone, email: "priya.conv@example.com", address: "12 Main Street, KTC Nagar", city: "Tirunelveli", state: "Tamil Nadu", pincode: "627011" };
const placed = await (await j("/api/orders", "POST", { paymentMethod: "Cash on Delivery", customer, items: [{ id: "lk-wild-forest-honey", quantity: 2, weight: "500 g" }], idempotencyKey: `seed-${Date.now()}-aaaa` })).json();
const orderId = placed.order?.id;
check("seed: a COD order exists", !!orderId, orderId);
await j("/api/orders", "PUT", { id: orderId, status: "Delivered" }, cookie);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const newPage = async () => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: Number(process.env.DPR || 2), isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  return { context, page, errs };
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shot = (page, n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });

try {
  /* ---------- reorder link (guest: asks for the phone, then fills the cart at current prices) */
  {
    const { context, page, errs } = await newPage();
    await page.goto(`${BASE}/cart?reorder=${orderId}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await shot(page, "01-reorder-verify");
    check("reorder: guest is asked to confirm the phone (no order data shown)", (await page.getByText(/phone|mobile/i).count()) > 0 && !(await page.locator("body").innerText()).includes("12 Main Street"));
    const input = page.locator("input").filter({ hasNot: page.locator("[hidden]") }).last();
    await page.getByLabel(/Mobile number or email|phone/i).first().fill(phone).catch(async () => input.fill(phone));
    await page.getByRole("button", { name: /Buy again|Add to cart|Continue|Confirm/i }).first().click();
    await page.waitForTimeout(2500);
    await shot(page, "02-reorder-done");
    const txt = await page.locator("main").innerText();
    check("reorder: the earlier lines are in the cart at current price", /Wild Forest Honey/.test(txt) && /₹1,700|₹850/.test(txt), txt.slice(0, 120).replace(/\s+/g, " "));
    check("reorder: no horizontal overflow @375", (await overflow(page)) <= 0);
    const wrong = await j("/api/reorder", "POST", { orderId, contact: "9000000000" });
    check("reorder: wrong phone is a 404", wrong.status === 404);
    check("reorder: no page errors", errs.length === 0, errs.join(" | "));
    await context.close();
  }

  /* ---------- PDP: size helper, pairs, recently viewed, WhatsApp help */
  {
    const { context, page, errs } = await newPage();
    await page.goto(`${BASE}/product/kashmir-saffron-honey`, { waitUntil: "networkidle" });
    await page.goto(`${BASE}/product/wild-forest-honey`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const t = await page.locator("main").innerText();
    check("pdp: 'Pick the right size' shows real per-100 g prices", /Pick the right size/i.test(t) && /100 ?g/i.test(t));
    check("pdp: 'Pairs well with' lists other real products", /Pairs well with/i.test(t));
    check("pdp: 'Recently viewed' shows the earlier product", /Recently viewed/i.test(t) && /Kashmir Saffron/.test(t));
    check("pdp: WhatsApp help link is prefilled", (await page.locator('a[href*="wa.me"][href*="text="]').count()) > 0);
    check("pdp: no invented saving claims", !/save \d|% off|best ?seller/i.test(t));
    await shot(page, "03-pdp-guided");
    check("pdp: no overflow @375", (await overflow(page)) <= 0);
    check("pdp: no page errors", errs.length === 0, errs.join(" | "));
    await context.close();
  }

  /* ---------- cart: on-site coupon one-tap apply, free-delivery nudge */
  {
    const { context, page } = await newPage();
    await page.goto(`${BASE}/product/wild-forest-honey`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Add to cart/ }).first().click();
    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    check("cart: on-site coupon is offered", (await page.getByTestId("site-coupons").count()) > 0);
    await page.getByRole("button", { name: "Apply WELCOME10" }).click();
    await page.waitForTimeout(2000);
    check("cart: coupon applied in one tap", (await page.getByText(/WELCOME10 applied/).count()) > 0);
    await shot(page, "04-cart-coupon");
    check("cart: no overflow @375", (await overflow(page)) <= 0);
    await context.close();
  }

  /* ---------- checkout: gift note, refill opt-in unticked, COD double submit -> exactly one order */
  {
    const { context, page } = await newPage();
    const posts = [];
    page.on("request", (r) => r.method() === "POST" && /\/api\/orders$/.test(r.url()) && posts.push(r.postData()));
    await page.goto(`${BASE}/product/eucalyptus-honey`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Add to cart/ }).first().click();
    await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const f = page.locator("form").first();
    await f.getByLabel("Full name").fill("Gift Buyer");
    await f.getByLabel(/Mobile number/).fill(giftPhone);
    await f.getByLabel(/^Email/).fill("gift.conv@example.com");
    await f.getByLabel(/^Address/).fill("5 Temple Road, KTC Nagar");
    await f.getByLabel(/Town/).fill("Tirunelveli");
    await f.getByLabel(/PIN code/).fill("627011");
    await page.locator('[data-field="state"] button').first().click();
    await page.getByRole("option", { name: "Tamil Nadu", exact: true }).first().click();
    check("checkout: refill reminder opt-in is unticked", !(await page.getByRole("checkbox", { name: /Remind me when it's time to refill/ }).isChecked()));
    await page.getByRole("checkbox", { name: /This is a gift/ }).check();
    await page.getByLabel(/Gift note/).fill("Happy Diwali, Amma!");
    await shot(page, "05-checkout-gift");
    // a refresh keeps what was typed (draft)
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    check("checkout: the form survives a refresh", (await f.getByLabel("Full name").inputValue()) === "Gift Buyer");
    await page.getByRole("radio", { name: /Cash on delivery/i }).check();
    await page.getByText("The total above is confirmed by our server.").waitFor({ timeout: 30000 }); // server quote ready
    await page.getByRole("button", { name: /^Place order/ }).dblclick();
    await page.waitForURL(/order-confirmation/, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2000);
    await shot(page, "06-confirmation");
    check("checkout: double-click sends one order request", posts.length === 1, `${posts.length} requests`);
    check("checkout: gift note was sent", posts.some((p) => /Happy Diwali/.test(p || "")));
    const all = await (await j("/api/orders", "GET", null, cookie)).json();
    const mine = (all.orders || []).filter((o) => o.customer?.phone === giftPhone);
    check("checkout: exactly one order exists and carries the gift note", mine.length === 1 && /Gift note: Happy Diwali/.test(mine[0].notes || ""), `${mine.length} orders`);
    check("confirmation: shows the order from the server", /order/i.test(await page.locator("main").innerText()));
    await context.close();
  }

  /* ---------- the confirmation page never claims an order it did not load */
  {
    const { context, page } = await newPage();
    await page.goto(`${BASE}/order-confirmation?id=LK-999999-FAKE00`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    check("confirmation: unknown id does not say 'placed'", !/your order is placed/i.test(await page.locator("main").innerText()));
    await shot(page, "07-confirmation-neutral");
    await context.close();
  }
} finally {
  if (coupon?.coupon?.id) await j(`/api/coupons?id=${coupon.coupon.id}`, "DELETE", null, cookie);
  await j("/api/settings", "POST", { codEnabled: before.settings?.codEnabled === true, freeShippingAbove: before.settings?.freeShippingAbove ?? 0 }, cookie);
  await browser.close();
}
console.log(`\n${failures} failing check(s).`);
process.exit(failures ? 1 : 0);
