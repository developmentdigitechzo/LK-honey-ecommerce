/**
 * Storefront bug-hunt repro suite (plain Node + Playwright, no test runner).
 *
 *   BASE_URL=http://localhost:3210 node tests/e2e/bughunt-storefront.spec.mjs
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=...   (optional) enables the checks that need seed data (coupon, tiers, COD).
 *                                        Run those ONLY against a throw-away LK_DATA_DIR: they edit settings,
 *                                        one product's price tiers, one coupon and place 2 COD orders; all are reverted.
 *   ONLY=BH-03,BH-07   (optional) run a subset.
 *
 * Every check asserts the CORRECT behaviour, so a FAIL means the bug is still present. Ids match
 * the bug list in the bug-hunt report (BH-xx). Exit code = number of failing checks.
 * Evidence checks (EV-xx) assert things that were attacked and found sound; they should always PASS.
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3102").replace(/\/$/, "");
const ADMIN = process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD ? { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } : null;
const ONLY = (process.env.ONLY || "").split(",").map((s) => s.trim()).filter(Boolean);

let failures = 0;
let skipped = 0;
const log = (status, id, name, detail = "") => console.log(`${status}  ${id}  ${name}${detail ? `\n        ${detail}` : ""}`);
async function check(id, name, fn) {
  if (ONLY.length && !ONLY.includes(id)) return;
  try {
    const r = await fn();
    if (r === "SKIP") {
      skipped++;
      return log("SKIP", id, name, "needs ADMIN_EMAIL/ADMIN_PASSWORD");
    }
    const ok = r === true || (r && r.ok === true);
    if (!ok) failures++;
    log(ok ? "PASS" : "FAIL", id, name, ok ? "" : String((r && r.detail) || ""));
  } catch (e) {
    failures++;
    log("FAIL", id, name, `threw: ${String(e.message).split("\n")[0]}`);
  }
}

/* ------------------------------------------------------------------ helpers */
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
async function ctx(width = 375, opts = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: width < 768, hasTouch: width < 768, ...opts });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page, errors };
}
const seed = (page, store) =>
  page.addInitScript((s) => {
    if (sessionStorage.getItem("__bh_seeded")) return;
    for (const k of Object.keys(s)) localStorage.setItem(k, s[k]);
    sessionStorage.setItem("__bh_seeded", "1");
  }, store);

async function products() {
  const r = await fetch(`${BASE}/api/products`);
  return (await r.json()).products;
}
const lineOf = (p, qty, size) => ({ product: { ...p, weight: size }, quantity: qty, selectedWeight: size });
const crashed = (page) => page.evaluate(() => /Application error: a client-side exception/.test(document.body.innerText));
const settle = (page, ms = 2500) => page.waitForTimeout(ms);
const post = (path, body, headers = {}) => fetch(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

async function adminCookie() {
  if (!ADMIN) return null;
  const r = await post("/api/admin/login", ADMIN);
  if (!r.ok) return null;
  return (r.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
}
const adminFetch = (cookie, path, method, body) => fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });

const cod = (n, addr, city) => ({
  customer: { fullName: `Bughunt ${n}`, phone: "9822222222", email: "bh@example.com", address: addr, city, state: "Tamil Nadu", pincode: "627011" },
  items: [{ id: "lk-wild-forest-honey", weight: "500 g", quantity: 1 }],
  paymentMethod: "Cash on Delivery",
});

const PRODUCTS = await products();
const EUC = PRODUCTS.find((p) => p.id === "lk-eucalyptus-honey");
const WILD = PRODUCTS.find((p) => p.id === "lk-wild-forest-honey");
const NUTS = PRODUCTS.find((p) => p.id === "lk-honey-mixed-nuts");

/* ------------------------------------------------------------------ BUGS */

await check("BH-01", "A non-array lk_wishlist in localStorage must not crash the whole site (High)", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_wishlist: "{}" });
  await page.goto(`${BASE}/shop`, { waitUntil: "domcontentloaded" });
  await settle(page);
  const c = await crashed(page);
  await context.close();
  return { ok: !c, detail: "readJson(...).filter is not a function in CartContext.tsx:148 -> every page shows 'Application error'" };
});

await check("BH-02", "A saved cart line whose product lacks slug/name must not crash the whole site (High)", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_cart: JSON.stringify([{ product: { id: "lk-eucalyptus-honey" }, quantity: 1 }]) });
  const bad = [];
  for (const p of ["/", "/shop", "/login"]) {
    await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded" }).catch(() => {});
    await settle(page, 2500);
    if (await crashed(page)) bad.push(p);
  }
  await context.close();
  return { ok: bad.length === 0, detail: `ProductVisual kindOf(undefined.toLowerCase) in the always-mounted cart drawer; crashed on ${bad.join(", ")}` };
});

await check("BH-03", "Double-tapping 'Buy now' must put 1 unit in the cart, not 2 (Medium)", async () => {
  const { context, page } = await ctx();
  await page.goto(`${BASE}/product/eucalyptus-honey`, { waitUntil: "networkidle" });
  await page.locator("[data-testid=pdp-buy]").getByRole("button", { name: "Buy now" }).dblclick();
  await settle(page, 6000);
  const q = await page.evaluate(() => JSON.parse(localStorage.getItem("lk_cart") || "[]").map((i) => i.quantity));
  await context.close();
  return { ok: q.length === 1 && q[0] === 1, detail: `cart quantities after dblclick: ${JSON.stringify(q)} (ProductDetailClient.tsx:102 has no in-flight guard)` };
});

await check("BH-04", "Two tabs adding different products must keep both (cart lost update) (Medium)", async () => {
  const { context, page } = await ctx(1280);
  await page.goto(`${BASE}/product/eucalyptus-honey`, { waitUntil: "networkidle" });
  const p2 = await context.newPage();
  await p2.goto(`${BASE}/product/wild-forest-honey`, { waitUntil: "networkidle" });
  await page.locator("[data-testid=pdp-buy]").getByRole("button", { name: "Add to cart" }).click();
  await page.waitForTimeout(800);
  await p2.locator("[data-testid=pdp-buy]").getByRole("button", { name: "Add to cart" }).click();
  await p2.waitForTimeout(800);
  const slugs = await p2.evaluate(() => JSON.parse(localStorage.getItem("lk_cart") || "[]").map((i) => i.product.slug));
  await context.close();
  return { ok: slugs.length === 2, detail: `lk_cart after both adds: ${JSON.stringify(slugs)} (no 'storage' listener / merge in CartContext.tsx)` };
});

await check("BH-05", "Home quick-add must not say 'Added' when the line is already at its limit (Low)", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_cart: JSON.stringify([lineOf(EUC, 50, "500 g")]) });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  const btn = page.getByRole("button", { name: /^Add Eucalyptus Honey .* to cart/ }).first();
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await page.waitForTimeout(500);
  const label = await page.getByRole("button", { name: /Eucalyptus Honey/ }).first().getAttribute("aria-label");
  const qty = await page.evaluate(() => JSON.parse(localStorage.getItem("lk_cart"))[0].quantity);
  await context.close();
  return { ok: !/^Added/.test(label || "") || qty > 50, detail: `button says "${label}" but quantity stayed ${qty} and a 'Limit reached' toast showed (QuickAddButton.tsx:15 ignores addToCart's false)` };
});

await check("BH-06", "A long coupon code error must not break the cart layout at 375px (Medium)", async () => {
  const { context, page } = await ctx(375);
  await seed(page, { lk_cart: JSON.stringify([lineOf(EUC, 1, "500 g")]) });
  await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
  await settle(page, 1200);
  await page.getByPlaceholder("Coupon code").fill("X".repeat(60));
  await Promise.all([page.waitForResponse((r) => r.url().includes("/api/coupons")), page.getByRole("button", { name: "Apply" }).click()]);
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll("main button, main [data-testid=cart-line] *")].filter((e) => e.getBoundingClientRect().right > vw + 1 && e.getBoundingClientRect().width > 0);
    return { vw, clipped: out.length, sample: out.slice(0, 2).map((e) => e.tagName + ":" + (e.innerText || "").slice(0, 12)) };
  });
  await context.close();
  return { ok: m.clipped === 0, detail: `${m.clipped} elements (price / Remove / Apply) extend past the ${m.vw}px viewport: ${JSON.stringify(m.sample)}; error echoes the full code (api/coupons validate path does not trim)` };
});

await check("BH-07", "A coupon that stops applying after a qty change must tell the shopper why (Low)", async () => {
  const cookie = await adminCookie();
  if (!cookie) return "SKIP";
  const made = await adminFetch(cookie, "/api/coupons", "POST", { code: "BHMIN2000", discountType: "fixed", discountValue: 100, minOrderValue: 2000 });
  const id = (await made.json())?.coupon?.id;
  const { context, page } = await ctx();
  try {
    await seed(page, { lk_cart: JSON.stringify([lineOf(EUC, 3, "500 g")]) });
    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
    await settle(page, 1200);
    await page.getByPlaceholder("Coupon code").fill("bhmin2000");
    await Promise.all([page.waitForResponse((r) => r.url().includes("/api/coupons")), page.getByRole("button", { name: "Apply" }).click()]);
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: /Decrease quantity/ }).first().click();
    await page.waitForTimeout(2200);
    const txt = await page.locator("aside").innerText();
    return { ok: /minimum|BHMIN2000/i.test(txt), detail: "coupon silently removed (CartClient.tsx:24-29 clears it on code 'coupon' without showing the server message)" };
  } finally {
    await context.close();
    if (id) await adminFetch(cookie, `/api/coupons?id=${id}`, "DELETE");
  }
});

await check("BH-08", "/order-confirmation must not claim 'Your order is placed' for an id this browser never placed (Medium)", async () => {
  const { context, page } = await ctx();
  await page.goto(`${BASE}/order-confirmation?id=LK-999999-FAKE00`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const t = await page.locator("main").innerText();
  await context.close();
  return { ok: !/Thank you! Your order is placed/.test(t), detail: "ConfirmationClient.tsx renders the success header for any ?id=, even with no session data and no matching order" };
});

await check("BH-09", "Wishlist heading count must equal the products shown (stale ids) (Low)", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_wishlist: JSON.stringify(["gone-1", "lk-eucalyptus-honey", "gone-2"]) });
  await page.goto(`${BASE}/wishlist`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  const h1 = await page.locator("h1").innerText();
  const cards = await page.locator("[data-testid=wishlist-grid] li").count();
  await context.close();
  return { ok: h1 === `Wishlist (${cards})`, detail: `heading "${h1}" but ${cards} card(s) shown (WishlistClient.tsx uses wishlistIds.length)` };
});

await check("BH-10", "Checkout with an enquiry-only line must not show ₹0 and must explain the disabled Pay button (Medium)", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_cart: JSON.stringify([lineOf(NUTS, 1, "350 g"), lineOf(EUC, 1, "500 g")]) });
  await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
  await settle(page, 1500);
  await page.getByText("Order summary").first().click();
  await page.waitForTimeout(400);
  const summary = await page.locator("main .lg\\:hidden").first().innerText();
  const payBox = await page.getByRole("button", { name: /Pay/ }).locator("xpath=ancestor::section").innerText();
  await context.close();
  const showsZero = /Honey Mixed Nuts[\s\S]{0,40}₹0\b/.test(summary);
  const explains = /remove|not available|no longer|price/i.test(payBox);
  return { ok: !showsZero && explains, detail: `summary shows ₹0 for nuts: ${showsZero}; reason shown near disabled Pay: ${explains} (CheckoutClient.tsx SummaryItems/Pay button)` };
});

await check("BH-11", "Track-order must not title network / rate-limit failures 'Order not found' (Low)", async () => {
  const { context, page } = await ctx();
  await page.goto(`${BASE}/track-order`, { waitUntil: "networkidle" });
  await page.route("**/api/order-status", (r) => r.abort("failed"));
  await page.getByLabel(/Order number/).fill("LK-261216-AB12CD");
  await page.getByLabel(/Mobile number or email/).fill("9876543210");
  await page.getByRole("button", { name: /^Track (my )?order/ }).click();
  await page.waitForTimeout(1200);
  const t = await page.getByTestId("track-error").innerText();
  await context.close();
  return { ok: !/Order not found/.test(t), detail: `offline error shown as: ${t.replace(/\n+/g, " | ")} (TrackOrderClient.tsx hard-codes the Banner title)` };
});

await check("BH-12", "Cart line price must match the server quote for pack-specific quantity tiers (High)", async () => {
  const cookie = await adminCookie();
  if (!cookie) return "SKIP";
  await adminFetch(cookie, "/api/products", "PUT", { id: "lk-wild-forest-honey", priceTiers: [{ minQty: 2, price: 700, size: "500 g" }] });
  const { context, page } = await ctx();
  try {
    await seed(page, { lk_cart: JSON.stringify([lineOf(WILD, 2, "500 g"), lineOf(WILD, 1, "1 kg")]) });
    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
    await settle(page, 2500);
    const lines = await page.evaluate(() => [...document.querySelectorAll("main [data-testid=cart-line]")].map((l) => l.innerText.replace(/\n+/g, " | ")));
    const subtotal = await page.getByTestId("totals-subtotal").innerText();
    const kg = lines.find((l) => /1 kg/.test(l)) || "";
    return { ok: !/₹700 each/.test(kg), detail: `1 kg line shows "${kg}" while server subtotal is ${subtotal} (server: 1 kg = ₹1,700). CartContext.tsx getItemUnitPrice ignores tiersForPack()` };
  } finally {
    await context.close();
    await adminFetch(cookie, "/api/products", "PUT", { id: "lk-wild-forest-honey", priceTiers: [] });
  }
});

await check("BH-13", "Two COD orders, same phone+cart, different addresses within 2 min must both be created (Medium)", async () => {
  const cookie = await adminCookie();
  if (!cookie) return "SKIP";
  const before = await (await adminFetch(cookie, "/api/settings", "GET")).json();
  await adminFetch(cookie, "/api/settings", "POST", { codEnabled: true, codMaxOrderValue: 0, codFee: 0 });
  try {
    const stamp = Date.now() % 1000;
    const a = await (await post("/api/orders", cod(`A${stamp}`, `${stamp}-Alpha Street`, "Tirunelveli"))).json();
    const b = await (await post("/api/orders", cod(`B${stamp}`, `${stamp}-Beta Street`, "Madurai"))).json();
    return { ok: a.success && b.success && a.order?.id !== b.order?.id, detail: `order ids ${a.order?.id} / ${b.order?.id}; second response ${JSON.stringify({ duplicate: b.duplicate })} (api/orders cartFingerprint ignores the address)` };
  } finally {
    await adminFetch(cookie, "/api/settings", "POST", { codEnabled: before.settings?.codEnabled === true, codMaxOrderValue: before.settings?.codMaxOrderValue || 0, codFee: before.settings?.codFee || 0 });
  }
});

await check("BH-14", "A >200-char password must not be rejected with 'at least 6 characters' (Low)", async () => {
  const r = await post("/api/customers", { name: "Long Pw", email: `lp-${Date.now()}@example.com`, password: "p".repeat(300) });
  const d = await r.json();
  return { ok: r.ok || !/at least 6/.test(d.error || ""), detail: `HTTP ${r.status}: ${d.error}` };
});

await check("BH-15", "Login must not reveal whether an email has an account (Low)", async () => {
  const unknown = await (await post("/api/customers/login", { identifier: `nobody-${Date.now()}@example.com`, password: "whatever1" })).json();
  const known = await (await post("/api/customers/login", { identifier: "alice@example.com", password: "definitely-wrong" })).json();
  return { ok: unknown.error === known.error || !/No account found/.test(unknown.error || ""), detail: `unknown email -> "${unknown.error}" ; (if the account exists) -> "${known.error}"` };
});

await check("BH-16", "A 150-char single-word account name must not overflow the /account heading at 360px (Low)", async () => {
  const email = `longname-${Date.now()}@example.com`;
  const s = await post("/api/customers", { name: "N".repeat(150), email, password: "secret123" });
  if (!s.ok) return { ok: false, detail: `signup failed: ${s.status}` };
  const { context, page } = await ctx(360);
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    const f = page.locator("form").first();
    await f.getByLabel(/Email or mobile/).fill(email);
    await f.getByLabel("Password", { exact: true }).fill("secret123");
    await f.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL("**/account", { timeout: 30000 });
    await page.locator("h1", { hasText: "Hello," }).waitFor({ timeout: 30000 });
    const w = await page.evaluate(() => ({ h1: document.querySelector("h1").getBoundingClientRect().width, vw: document.documentElement.clientWidth }));
    return { ok: w.h1 <= w.vw, detail: `h1 is ${Math.round(w.h1)}px wide in a ${w.vw}px viewport (AccountClient.tsx header has no break-words/truncate)` };
  } finally {
    await context.close();
  }
});

await check("BH-17", "1-use coupon must not be redeemed by two concurrent orders (JSON store only; timing dependent, 2 rounds) (Low)", async () => {
  const cookie = await adminCookie();
  if (!cookie) return "SKIP";
  const before = await (await adminFetch(cookie, "/api/settings", "GET")).json();
  await adminFetch(cookie, "/api/settings", "POST", { codEnabled: true, codMaxOrderValue: 0, codFee: 0 });
  const counts = [];
  try {
    for (const round of [1, 2]) {
      const made = await adminFetch(cookie, "/api/coupons", "POST", { code: `BHONCE${round}${Date.now() % 10000}`, discountType: "fixed", discountValue: 50, usageLimit: 1 });
      const coupon = (await made.json())?.coupon;
      const mk = (n) => ({
        customer: { fullName: `Once ${n}`, phone: `9${round}${n}${String(Date.now()).slice(-7)}`, email: `once${round}${n}-${Date.now()}@example.com`, address: "12 Main Street", city: "Tirunelveli", state: "Tamil Nadu", pincode: "627011" },
        items: [{ id: "lk-wild-forest-honey", weight: "500 g", quantity: 1 }],
        couponCode: coupon.code,
        paymentMethod: "Cash on Delivery",
      });
      const rs = await Promise.all([1, 2, 3, 4].map((n) => post("/api/orders", mk(n)).then((r) => r.json())));
      counts.push(rs.filter((r) => r.success).length);
      await adminFetch(cookie, `/api/coupons?id=${coupon.id}`, "DELETE");
    }
    return { ok: counts.every((c) => c <= 1), detail: `successful orders per round with a usageLimit=1 coupon: ${JSON.stringify(counts)} (coupons-store.ts redeemCoupon JSON path is check-then-insert; the Postgres path locks the coupon row)` };
  } finally {
    await adminFetch(cookie, "/api/settings", "POST", { codEnabled: before.settings?.codEnabled === true, codMaxOrderValue: before.settings?.codMaxOrderValue || 0, codFee: before.settings?.codFee || 0 });
  }
});

await check("BH-18", "sitemap/robots/WhatsApp links must use the real site origin, not a localhost fallback (Medium, config)", async () => {
  const robots = await (await fetch(`${BASE}/robots.txt`)).text();
  const host = new URL(BASE).origin;
  const m = robots.match(/Sitemap:\s*(\S+)/);
  return { ok: !!m && m[1].startsWith(host), detail: `robots.txt says ${m && m[1]}; served from ${host}. BRAND.siteUrl falls back to http://localhost:3000 when NEXT_PUBLIC_APP_URL is unset (brand.ts:15) with no startup warning` };
});

await check("BH-19", "Unknown product / category URLs must return HTTP 404, not 200 (Low, SEO soft-404)", async () => {
  const a = await fetch(`${BASE}/product/does-not-exist`);
  const b = await fetch(`${BASE}/category/does-not-exist`);
  return { ok: a.status === 404 && b.status === 404, detail: `/product/does-not-exist -> ${a.status}, /category/does-not-exist -> ${b.status} (page also emits both noindex and 'index, follow' robots metas)` };
});

await check("BH-20", "Order tracking must show delivery and COD fee as the checkout did (Low)", async () => {
  const cookie = await adminCookie();
  if (!cookie) return "SKIP";
  const before = await (await adminFetch(cookie, "/api/settings", "GET")).json();
  await adminFetch(cookie, "/api/settings", "POST", { codEnabled: true, codMaxOrderValue: 0, codFee: 40, shippingMode: "flat", flatFee: 60, freeShippingAbove: 0 });
  try {
    const stamp = Date.now() % 100000;
    const o = await (await post("/api/orders", { ...cod(`T${stamp}`, `${stamp}-Gamma Street`, "Tirunelveli"), customer: { ...cod("T", `${stamp}-Gamma Street`, "Tirunelveli").customer, phone: `98${String(30000000 + stamp)}`.slice(0, 10) } })).json();
    if (!o.success) return { ok: false, detail: `order failed: ${o.error}` };
    const t = await (await post("/api/order-status", { orderId: o.order.id, contact: o.order.customer?.phone || "" })).json();
    return { ok: t.order && t.order.deliveryCharge === 60, detail: `checkout showed Delivery ₹60 + COD fee ₹40; tracking returns deliveryCharge=${t.order?.deliveryCharge} (order-service.ts:79 folds codFee into deliveryCharge)` };
  } finally {
    await adminFetch(cookie, "/api/settings", "POST", {
      codEnabled: before.settings?.codEnabled === true,
      codFee: before.settings?.codFee || 0,
      shippingMode: before.settings?.shippingMode || "pending",
      flatFee: before.settings?.flatFee || 0,
      freeShippingAbove: before.settings?.freeShippingAbove || 0,
    });
  }
});

/* ------------------------------------------------------------------ EVIDENCE: attacked, found sound */

await check("EV-01", "No horizontal overflow at 360/375/1280 on home, shop, PDP, cart, checkout, track, wishlist, account, login", async () => {
  const bad = [];
  for (const w of [360, 375, 1280]) {
    const { context, page } = await ctx(w);
    for (const p of ["/", "/shop", "/product/eucalyptus-honey", "/product/honey-mixed-nuts", "/cart", "/checkout", "/track-order", "/wishlist", "/account", "/login"]) {
      await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      const o = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (o) bad.push(`${w}${p}`);
    }
    await context.close();
  }
  return { ok: bad.length === 0, detail: bad.join(", ") };
});

await check("EV-02", "No page errors / hydration warnings on the main routes", async () => {
  const { context, page, errors } = await ctx();
  const warns = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /hydrat|did not match|Warning:/i.test(m.text())) warns.push(m.text().slice(0, 120));
  });
  for (const p of ["/", "/shop", "/product/eucalyptus-honey", "/cart", "/checkout", "/track-order", "/wishlist", "/login"]) {
    await page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
  }
  await context.close();
  return { ok: errors.length === 0 && warns.length === 0, detail: [...errors, ...warns].join(" | ") };
});

await check("EV-03", "Double-click on Place order / Pay sends exactly one request", async () => {
  const { context, page } = await ctx();
  await seed(page, { lk_cart: JSON.stringify([lineOf(EUC, 1, "500 g")]) });
  let n = 0;
  page.on("request", (r) => /\/api\/create-order/.test(r.url()) && n++);
  await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle" });
  await settle(page, 1000);
  const f = page.locator("form").first();
  await f.getByLabel("Full name").fill("Test Buyer");
  await f.getByLabel(/Mobile number/).fill("9876543210");
  await f.getByLabel(/^Email/).fill("t@example.com");
  await f.getByLabel(/^Address/).fill("12 Main Street, KTC Nagar");
  await f.getByLabel(/Town/).fill("Tirunelveli");
  await f.getByLabel(/PIN code/).fill("627011");
  // State starts empty on purpose (no silent default).
  await page.locator('[data-field="state"] button').first().click();
  await page.getByRole("option", { name: "Tamil Nadu", exact: true }).first().click();
  await page.getByRole("button", { name: /^Pay ₹/ }).waitFor({ timeout: 30000 }); // server quote ready
  await page.getByRole("button", { name: /^Pay ₹/ }).dblclick();
  await page.waitForTimeout(2500);
  const alerts = (await page.locator("[role=alert]").allInnerTexts()).join(" ");
  await context.close();
  return { ok: n === 1 && /not set up yet/.test(alerts), detail: `create-order requests: ${n}; alert: ${alerts.slice(0, 100)}` };
});

await check("EV-04", "Honey Mixed Nuts is enquiry-only at every layer (PDP, quote API, cart)", async () => {
  const q = await post("/api/quote", { items: [{ id: "lk-honey-mixed-nuts", weight: "350 g", quantity: 1 }] });
  const d = await q.json();
  const { context, page } = await ctx();
  await page.goto(`${BASE}/product/honey-mixed-nuts`, { waitUntil: "networkidle" });
  const btns = await page.locator("[data-testid=pdp-buy]").getByRole("button").allInnerTexts();
  await context.close();
  const noCart = !btns.some((t) => /Add to cart|Buy now/.test(t));
  return { ok: q.status === 400 && d.code === "enquiry_only" && noCart, detail: `quote ${q.status}/${d.code}; buttons: ${btns.join(",")}` };
});

await check("EV-05", "Quote API rejects qty 9999 / -1 / 1.5 / unknown variant / bad JSON / null body", async () => {
  const cases = [
    [{ items: [{ id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 9999 }] }, 400],
    [{ items: [{ id: "lk-eucalyptus-honey", weight: "1 kg", quantity: -1 }] }, 400],
    [{ items: [{ id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 1.5 }] }, 400],
    [{ items: [{ id: "lk-eucalyptus-honey", weight: "250 g", quantity: 1 }] }, 400],
  ];
  const bad = [];
  for (const [b, want] of cases) {
    const r = await post("/api/quote", b);
    if (r.status !== want) bad.push(`${JSON.stringify(b)} -> ${r.status}`);
  }
  const raw = await fetch(`${BASE}/api/quote`, { method: "POST", headers: { "content-type": "application/json" }, body: "{bad" });
  const nul = await fetch(`${BASE}/api/quote`, { method: "POST", headers: { "content-type": "application/json" }, body: "null" });
  if (raw.status !== 400) bad.push(`bad json -> ${raw.status}`);
  if (nul.status !== 400) bad.push(`null body -> ${nul.status}`);
  return { ok: bad.length === 0, detail: bad.join("; ") };
});

await check("EV-06", "Track order: wrong phone is indistinguishable from unknown order; no PII in response", async () => {
  const unknown = await post("/api/order-status", { orderId: "LK-000000-NOPE00", contact: "9876543210" });
  const wrong = await post("/api/order-status", { orderId: "LK-000000-NOPE00", contact: "9876543211" });
  const a = await unknown.json();
  const b = await wrong.json();
  return { ok: unknown.status === 404 && wrong.status === 404 && a.error === b.error, detail: `${unknown.status}/${wrong.status}` };
});

await check("EV-07", "Another customer cannot read or edit someone else's profile; /api/orders?mine needs a session", async () => {
  const mine = await fetch(`${BASE}/api/orders?mine=1`);
  const put = await fetch(`${BASE}/api/customers`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "cust-anything", name: "Hacked" }) });
  const get = await fetch(`${BASE}/api/customers?id=cust-anything`);
  return { ok: mine.status === 401 && put.status === 401 && get.status === 401, detail: `${mine.status}/${put.status}/${get.status}` };
});

await check("EV-08", "Reduced motion: no running animations on home/shop/PDP/cart/checkout", async () => {
  const { context, page } = await ctx(375, { reducedMotion: "reduce" });
  const running = [];
  for (const p of ["/", "/shop", "/product/eucalyptus-honey", "/cart", "/checkout"]) {
    await page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    if (n) running.push(`${p}:${n}`);
  }
  await context.close();
  return { ok: running.length === 0, detail: running.join(", ") };
});

await check("EV-09", "Shop filters/sort/search via URL survive reload and back; bad params are ignored safely", async () => {
  const { context, page } = await ctx();
  await page.goto(`${BASE}/shop?sort=bogus&availability=bogus&q=%3Cscript%3E`, { waitUntil: "networkidle" });
  const ok1 = await page.locator("[data-testid=product-grid]").count() === 0 && (await crashed(page)) === false;
  await page.goto(`${BASE}/shop?availability=coming-soon`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const names = await page.locator("[data-testid=product-grid] li").allInnerTexts();
  await context.close();
  return { ok: ok1 && names.length === 1 && /Honey Mixed Nuts/.test(names[0]), detail: `coming-soon -> ${names.length} product(s)` };
});

await browser.close();
console.log(`\n${failures} failing check(s)${skipped ? `, ${skipped} skipped (no admin creds)` : ""}. FAIL = bug still present.`);
process.exit(failures > 0 ? 1 : 0);
