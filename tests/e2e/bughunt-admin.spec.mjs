/**
 * Admin bug-hunt repro script (plain node + Playwright, no test runner).
 *
 *   BASE_URL=http://localhost:3211 ADMIN_EMAIL=admin@lkhoney.test ADMIN_PASSWORD=... node tests/e2e/bughunt-admin.spec.mjs
 *
 * Every check asserts the CORRECT behaviour. "BUG" = the assertion failed, i.e. the defect is still present.
 * "ok"  = no defect found (also used for guard checks that prove an angle is clean).
 * Exit code 1 when at least one BUG is reproduced.
 *
 * WARNING: this writes real data (products, orders, coupons, categories, team members, settings) and
 * deliberately locks out throw-away team accounts. Run it ONLY against an isolated copy with its own
 * LK_DATA_DIR, never against a shared or production store. It never changes the owner password.
 *
 * Env: BASE_URL (default http://localhost:3211), ADMIN_EMAIL, ADMIN_PASSWORD (the server's owner login).
 * B11 needs the server started with TRUST_PROXY=1 (it sends X-Forwarded-For to play different client addresses; without a trusted
 * proxy the header is ignored on purpose and every client shares one address).
 * Options: SKIP_UI=1 runs the API checks only (UI checks need Playwright + Chromium and are slow on `next dev`).
 */
import { createRequire } from "node:module";

const BASE = (process.env.BASE_URL || "http://localhost:3211").replace(/\/$/, "");
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD are required.");
  process.exit(2);
}
const SKIP_UI = process.env.SKIP_UI === "1";
const RUN = Math.random().toString(36).slice(2, 8);

/* ------------------------------------------------------------------ helpers */

async function api(ck, method, path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(ck ? { cookie: ck } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    redirect: "manual",
  });
  const text = await res.text();
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    j = text.slice(0, 200);
  }
  return { s: res.status, j, sc: res.headers.get("set-cookie") || "", loc: res.headers.get("location") };
}
async function login(email, password, headers = {}) {
  const res = await fetch(BASE + "/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ email, password }),
  });
  const j = await res.json().catch(() => ({}));
  return { s: res.status, ck: (res.headers.get("set-cookie") || "").split(";")[0], j };
}
const results = [];
async function check(id, sev, title, fn) {
  try {
    await fn();
    results.push({ id, sev, title, status: "ok" });
    console.log(`ok   ${id} [${sev}] ${title}`);
  } catch (e) {
    results.push({ id, sev, title, status: "BUG", detail: e.message });
    console.log(`BUG  ${id} [${sev}] ${title}\n       ${String(e.message).split("\n").join("\n       ")}`);
  }
}
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

const COD_CUSTOMER = {
  fullName: "Bughunt Tester",
  phone: "9876500000",
  email: "bughunt@example.com",
  address: "1 Main Street",
  city: "Tirunelveli",
  state: "Tamil Nadu",
  pincode: "627011",
};
let phoneSeq = 0;
async function placeCod(productId, weight, qty) {
  phoneSeq += 1;
  const phone = `98765${String(10000 + phoneSeq + Math.floor(Math.random() * 80000)).slice(0, 5)}`;
  return api("", "POST", "/api/orders", {
    customer: { ...COD_CUSTOMER, phone },
    items: [{ id: productId, quantity: qty, weight }],
    paymentMethod: "Cash on Delivery",
    idempotencyKey: `bh${RUN}${Math.random().toString(36).slice(2, 12)}`,
  });
}
const stockOf = async (own, id, i = 0) => (await api(own, "GET", `/api/products?id=${id}`)).j.product.variants[i].stock;

/* ------------------------------------------------------------------ setup */

let own = (await login(EMAIL, PASSWORD)).ck;
if (!own) {
  console.error("Owner login failed. Check ADMIN_EMAIL / ADMIN_PASSWORD (and the 15-minute login rate limit).");
  process.exit(2);
}
await api(own, "POST", "/api/settings", { codEnabled: true, shippingMode: "flat", flatFee: 60, codFee: 0, storeName: "LK Honey Products" });
const PID = `bh-${RUN}-stock`;
await api(own, "POST", "/api/products", { id: PID, name: `BH Stock ${RUN}`, status: "Published", variants: [{ size: "500 g", price: 100, stock: 20 }] });
const PW = "Passw0rd!x1";
async function member(role, label) {
  const email = `${label}-${RUN}@bughunt.test`;
  const r = await api(own, "POST", "/api/admin/team", { email, name: label, role, password: PW });
  expect(r.s === 200, `could not create ${label}: ${r.s} ${JSON.stringify(r.j)}`);
  return { ...r.j.member, email, ck: (await login(email, PW)).ck };
}
const staff = await member("staff", "staff");
const manager = await member("manager", "manager");

/* ================================================================== GUARDS (angles that must stay clean) */

await check("G01", "guard", "price negative / text / empty name / dup slug / decimal variant stock / bad JSON are rejected", async () => {
  expect((await api(own, "POST", "/api/products", { name: "x", price: -1 })).s === 400, "negative price accepted");
  expect((await api(own, "POST", "/api/products", { name: "x", price: "abc" })).s === 400, "text price accepted");
  expect((await api(own, "POST", "/api/products", { name: "   ", price: 5 })).s === 400, "blank name accepted");
  expect((await api(own, "POST", "/api/products", { name: "dupe", slug: "eucalyptus-honey", price: 5 })).s === 400, "duplicate slug accepted");
  expect((await api(own, "POST", "/api/products", { name: "v", variants: [{ size: "500 g", price: 5, stock: 2.5 }] })).s === 400, "decimal variant stock accepted");
  expect((await api(own, "POST", "/api/products", "{not json")).s === 400, "bad JSON not a 400");
  expect((await api(own, "POST", "/api/products", "null")).s === 400, "null body not a 400");
});

await check("G02", "guard", "three concurrent cancels of one order restock exactly once", async () => {
  const o = await placeCod(PID, "500 g", 2);
  expect(o.s === 201, `order not placed: ${o.s} ${JSON.stringify(o.j)}`);
  const before = await stockOf(own, PID);
  const rs = await Promise.all([1, 2, 3].map(() => api(own, "PUT", "/api/orders", { id: o.j.order.id, status: "Cancelled" })));
  const after = await stockOf(own, PID);
  expect(after - before === 2, `stock moved by ${after - before}, expected +2 (statuses ${rs.map((r) => r.s)})`);
});

await check("G03", "guard", "status cannot go backwards / out of Delivered / Cancelled; unknown status is a 400", async () => {
  const o = await placeCod(PID, "500 g", 1);
  const id = o.j.order.id;
  expect((await api(own, "PUT", "/api/orders", { id, status: "Delivered" })).s === 200, "skip to Delivered refused");
  expect((await api(own, "PUT", "/api/orders", { id, status: "Packed" })).s === 409, "backward move allowed");
  expect((await api(own, "PUT", "/api/orders", { id, status: "Cancelled" })).s === 409, "cancel after Delivered allowed");
  expect((await api(own, "PUT", "/api/orders", { id, status: "Bogus" })).s === 400, "unknown status accepted");
});

await check("G04", "guard", "two editors of one product: the second save with the old updatedAt gets 409", async () => {
  const p = (await api(own, "GET", `/api/products?id=${PID}`)).j.product;
  const rs = await Promise.all([
    api(own, "PUT", "/api/products", { id: PID, name: "Edit A", updatedAt: p.updatedAt }),
    api(own, "PUT", "/api/products", { id: PID, name: "Edit B", updatedAt: p.updatedAt }),
  ]);
  expect(rs.map((r) => r.s).sort().join() === "200,409", `statuses ${rs.map((r) => r.s)}`);
});

await check("G05", "guard", "staff and manager are blocked from owner-only APIs (DELETE orders, settings, team, audit)", async () => {
  const o = await placeCod(PID, "500 g", 1);
  for (const who of [staff, manager]) {
    expect((await api(who.ck, "DELETE", `/api/orders?id=${o.j.order.id}`)).s === 403, `${who.email} could DELETE an order`);
    expect((await api(who.ck, "POST", "/api/settings", { codEnabled: false })).s === 403, `${who.email} could change settings`);
    expect((await api(who.ck, "GET", "/api/admin/team")).s === 403, `${who.email} could list the team`);
    expect((await api(who.ck, "GET", "/api/admin/audit")).s === 403, `${who.email} could read the audit log`);
    expect((await api(who.ck, "POST", "/api/admin/auth", { email: "a@b.co", currentPassword: "x" })).s === 403, `${who.email} could hit owner auth`);
  }
  expect((await api(staff.ck, "POST", "/api/coupons", { code: "STAFF" + RUN.toUpperCase(), discountType: "fixed", discountValue: 1 })).s === 403, "staff could create a coupon");
  expect((await api(staff.ck, "GET", "/api/subscribers")).s === 403, "staff could read subscribers");
});

await check("G06", "guard", "a member's session dies when the password is reset or the member is deactivated", async () => {
  const m = await member("staff", "revoke");
  expect((await api(m.ck, "GET", "/api/orders")).s === 200, "fresh session refused");
  await api(own, "PUT", "/api/admin/team", { id: m.id, password: "Another1Pass!" });
  expect((await api(m.ck, "GET", "/api/orders")).s === 401, "old session still works after password reset");
  const again = (await login(m.email, "Another1Pass!")).ck;
  await api(own, "PUT", "/api/admin/team", { id: m.id, active: false });
  expect((await api(again, "GET", "/api/orders")).s === 401, "session survives deactivation");
});

/* ================================================================== BUGS (API level) */

await check("B01", "High", "a team password of 201+ characters is accepted but can never sign in (self-lockout; same for the owner password)", async () => {
  const email = `long-${RUN}@bughunt.test`;
  const long = "p".repeat(201);
  const c = await api(own, "POST", "/api/admin/team", { email, name: "long", role: "staff", password: long });
  if (c.s === 400) return; // refused at set time: the self-lockout cannot happen
  expect(c.s === 200, `precondition: create returned ${c.s}`);
  const l = await login(email, long);
  expect(l.s === 200, `password accepted at creation but sign-in answers ${l.s} "${l.j.error}" (login rejects > 200 chars, creation has no max). Same gap in POST /api/admin/auth for the owner.`);
});

await check("B02", "High", "a product saved with inStock:false (Honey Mixed Nuts seed) can never be bought, and the admin form has no control to fix it", async () => {
  const id = `bh-${RUN}-nuts`;
  await api(own, "POST", "/api/products", { id, name: `BH Nuts ${RUN}`, status: "Published", inStock: false, variants: [{ size: "350 g" }] });
  // what ProductForm sends now: an explicit "Available to buy" switch (inStock) next to the new price (the flag is never flipped silently)
  const put = await api(own, "PUT", "/api/products", { id, name: `BH Nuts ${RUN}`, status: "Published", inStock: true, variants: [{ size: "350 g", price: 450 }] });
  expect(put.s === 200, `PUT ${put.s}`);
  const q = await api("", "POST", "/api/quote", { items: [{ id, quantity: 1, weight: "350 g" }], state: "Tamil Nadu", paymentMethod: "cod" });
  expect(q.j.success === true, `after adding a price the pack is still not purchasable: ${q.j.error} [${q.j.code}] (inStock stays false, no admin UI toggles it)`);
});

await check("B03", "Medium", "deleting a DELIVERED order puts its stock back on the shelf (inventory inflated)", async () => {
  const before = await stockOf(own, PID);
  const o = await placeCod(PID, "500 g", 3);
  expect((await stockOf(own, PID)) === before - 3, "precondition: order did not take stock");
  await api(own, "PUT", "/api/orders", { id: o.j.order.id, status: "Delivered" });
  const d = await api(own, "DELETE", `/api/orders?id=${o.j.order.id}`);
  expect(d.s === 200, `delete ${d.s}`);
  const after = await stockOf(own, PID);
  expect(after === before - 3, `stock went ${before} -> ${after}; the 3 jars were delivered, so stock should stay ${before - 3}`);
});

await check("B04", "Medium", "coupon update can turn a fixed coupon into 500%", async () => {
  const c = await api(own, "POST", "/api/coupons", { code: `FIX${RUN}`.toUpperCase(), discountType: "fixed", discountValue: 500 });
  const u = await api(own, "PUT", "/api/coupons", { id: c.j.coupon.id, discountType: "percentage" });
  expect(u.s === 400, `PUT accepted percentage with discountValue ${u.j.coupon?.discountValue} (create rejects > 100%)`);
});
await check("B05", "Medium", "coupon with expiry BEFORE its start date is accepted (can never be used)", async () => {
  const r = await api(own, "POST", "/api/coupons", { code: `EXP${RUN}`.toUpperCase(), discountType: "fixed", discountValue: 5, startsAt: "2026-12-20", expiresAt: "2026-12-10" });
  expect(r.s === 400, `create returned ${r.s}`);
});
await check("B06", "Medium", "renaming a coupon to an existing code creates two coupons with the same code", async () => {
  const a = await api(own, "POST", "/api/coupons", { code: `DUPA${RUN}`.toUpperCase(), discountType: "fixed", discountValue: 5 });
  const b = await api(own, "POST", "/api/coupons", { code: `DUPB${RUN}`.toUpperCase(), discountType: "fixed", discountValue: 7 });
  const r = await api(own, "PUT", "/api/coupons", { id: b.j.coupon.id, code: a.j.coupon.code });
  expect(r.s !== 200, `rename to existing code ${a.j.coupon.code} accepted`);
});
await check("B07", "Low", "coupon accepts absurd values (1e12 fixed, unknown discountType silently fixed, negative min order)", async () => {
  const r = await api(own, "POST", "/api/coupons", { code: `BIG${RUN}`.toUpperCase(), discountType: "bogus", discountValue: 1e12, minOrderValue: -100 });
  expect(r.s === 400, `accepted: type=${r.j.coupon?.discountType} value=${r.j.coupon?.discountValue} min=${r.j.coupon?.minOrderValue}`);
});

await check("B08", "Medium", "category create has no duplicate-slug check and ids collide under concurrency (React duplicate-key errors in admin)", async () => {
  const name = `Dup ${RUN}`;
  const a = await api(own, "POST", "/api/categories", { name });
  const b = await api(own, "POST", "/api/categories", { name });
  expect(!(a.s === 201 && b.s === 201 && a.j.category.slug === b.j.category.slug), `two categories now share slug "${a.j.category?.slug}"`);
});
await check("B09", "Medium", "twelve concurrent category creates can produce duplicate ids (id = cat-<Date.now()>; timing dependent)", async () => {
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => api(own, "POST", "/api/categories", { name: `Conc${RUN}${i}` })));
  const ids = rs.map((r) => r.j.category?.id);
  expect(new Set(ids).size === ids.length, `ids: ${ids.join(" ")}`);
});

await check("B10", "Medium", "a team member can be created with the OWNER's email, and deactivating it signs the OWNER out (shared token version)", async () => {
  const shadowOf = async () => ((await api(own, "GET", "/api/admin/team")).j.team || []).find((t) => t.email === EMAIL.toLowerCase());
  const left = await shadowOf(); // leftover from an earlier run
  if (left) {
    await api(own, "DELETE", `/api/admin/team?id=${left.id}`);
    own = (await login(EMAIL, PASSWORD)).ck;
  }
  const ownerSession = (await login(EMAIL, PASSWORD)).ck;
  const r = await api(own, "POST", "/api/admin/team", { email: EMAIL, name: "shadow", role: "staff", password: PW });
  if (r.s !== 200) return; // creation refused: nothing more to prove
  await api(own, "PUT", "/api/admin/team", { id: r.j.member.id, active: false });
  const alive = (await api(ownerSession, "GET", "/api/orders")).s === 200;
  own = (await login(EMAIL, PASSWORD)).ck;
  await api(own, "DELETE", `/api/admin/team?id=${r.j.member.id}`);
  own = (await login(EMAIL, PASSWORD)).ck;
  expect(false, `a team member with the owner's own email was created, and deactivating it ${alive ? "left" : "REVOKED"} the owner's live session (${alive ? "ok" : "401"})`);
});

await check("B11", "Medium", "anyone can lock any admin account for 15 minutes with 10 wrong passwords (per-account limiter)", async () => {
  const victim = await member("staff", "victim");
  for (let i = 0; i < 11; i++) await login(victim.email, `wrong${i}`, { "x-forwarded-for": `10.20.30.${i + 1}` });
  const ok = await login(victim.email, PW, { "x-forwarded-for": "10.20.30.99" });
  expect(ok.s === 200, `correct password now answers ${ok.s}: "${ok.j.error}" (11 anonymous bad guesses locked the real user out)`);
});

await check("B12", "Low", "an all-whitespace password is accepted (team); owner path /api/admin/auth has the same gap", async () => {
  const r = await api(own, "POST", "/api/admin/team", { email: `ws-${RUN}@bughunt.test`, name: "ws", role: "staff", password: "        " });
  expect(r.s !== 200, "8 spaces accepted as a password");
});

await check("B13", "Medium", "absurd money values are accepted and PUBLISHED (price 1e12; MRP lower than price)", async () => {
  const a = await api(own, "POST", "/api/products", { name: `BH huge ${RUN}`, status: "Published", price: 1e12 });
  expect(a.s === 400, `price 1,000,000,000,000 accepted and live (${a.s})`);
});
await check("B14", "Low", "MRP lower than the selling price is accepted by the API (form blocks it, API does not)", async () => {
  const a = await api(own, "POST", "/api/products", { name: `BH mrp ${RUN}`, variants: [{ size: "500 g", price: 100, mrp: 10 }] });
  expect(a.s === 400, `accepted price 100 with MRP 10 (${a.s})`);
});
await check("B15", "Low", "duplicate SKU across packs / products is accepted", async () => {
  const a = await api(own, "POST", "/api/products", { name: `BH sku ${RUN}`, variants: [{ size: "500 g", price: 10, sku: `DUP-${RUN}` }, { size: "1 kg", price: 20, sku: `DUP-${RUN}` }] });
  expect(a.s === 400, `same SKU on two packs accepted (${a.s})`);
});
await check("B16", "Medium", "product-level stock 'abc' silently turns stock tracking OFF (oversell); -3 silently becomes 0", async () => {
  const a = await api(own, "POST", "/api/products", { name: `BH stk ${RUN}`, price: 5, stock: "abc" });
  expect(a.s === 400, `stock "abc" accepted and stored as ${JSON.stringify(a.j.product?.stock)} (= not tracked, unlimited)`);
});

await check("B17", "Low", "internal error text is leaked to the client (team, categories, site-images accept raw bodies)", async () => {
  const a = await api(own, "POST", "/api/admin/team", "garbage");
  const b = await api(own, "POST", "/api/categories", { name: 123 });
  expect(!/JSON|trim|is not a function|Unexpected token/i.test(JSON.stringify(a.j) + JSON.stringify(b.j)), `team: ${JSON.stringify(a.j)} categories: ${JSON.stringify(b.j)}`);
});

await check("B18", "Medium", "coupon / category / site-image / review changes are not written to the audit log", async () => {
  const code = `AUD${RUN}`.toUpperCase();
  const c = await api(own, "POST", "/api/coupons", { code, discountType: "fixed", discountValue: 5 });
  await api(own, "DELETE", `/api/coupons?id=${c.j.coupon.id}`);
  const log = (await api(own, "GET", "/api/admin/audit")).j.entries || [];
  expect(log.some((e) => JSON.stringify(e).includes(code)), `creating and deleting coupon ${code} left no audit entry`);
});

await check("B19", "Low", "payment status can be flipped on Delivered / Cancelled orders (Delivered -> Failed, Cancelled -> Paid)", async () => {
  const o = await placeCod(PID, "500 g", 1);
  await api(own, "PUT", "/api/orders", { id: o.j.order.id, status: "Cancelled" });
  const r = await api(own, "PUT", "/api/orders", { id: o.j.order.id, paymentStatus: "Paid" });
  expect(r.s !== 200, `Cancelled order marked Paid (${r.s})`);
});
await check("B20", "Low", "tracking id / courier have no length limit (100,000 chars stored)", async () => {
  const o = await placeCod(PID, "500 g", 1);
  const r = await api(own, "PUT", "/api/orders", { id: o.j.order.id, trackingId: "T".repeat(100000) });
  expect(r.s === 400 || String(r.j.order?.trackingId).length < 200, `stored ${String(r.j.order?.trackingId).length} chars`);
});
await check("B21", "Low", "site-images accepts a javascript: URL", async () => {
  const r = await api(own, "POST", "/api/site-images", { home_hero_desktop: "javascript:alert(1)" });
  expect(r.s === 400 || r.j.images?.home_hero_desktop !== "javascript:alert(1)", "javascript: URL stored for the hero banner");
  await api(own, "POST", "/api/site-images", { home_hero_desktop: "" });
});
await check("B22", "Low", "settings accept blank store name and absurd fees (COD fee 1e12)", async () => {
  const r = await api(own, "POST", "/api/settings", { storeName: "", codFee: 1e12 });
  const s = (await api(own, "GET", "/api/settings")).j.settings;
  await api(own, "POST", "/api/settings", { storeName: "LK Honey Products", codFee: 0 });
  expect(s.storeName !== "" && s.codFee < 1e6, `storeName=${JSON.stringify(s.storeName)} codFee=${s.codFee}`);
});

/* ================================================================== UI checks */

if (!SKIP_UI) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctxFor = async (ck, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.width || 1280, height: opts.height || 800 }, timezoneId: opts.tz });
    if (ck) {
      const [n, ...v] = ck.split("=");
      await ctx.addCookies([{ name: n, value: v.join("="), url: BASE }]);
    }
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    return { ctx, page };
  };
  const go = async (page, path, settle = 4000) => {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
    await page.waitForTimeout(settle);
  };

  await check("U01", "Medium", "settings saved from a stale tab silently reverts another admin's change (COD toggle)", async () => {
    await api(own, "POST", "/api/settings", { codEnabled: false });
    const A = await ctxFor(own);
    const B = await ctxFor(own);
    try {
      await go(A.page, "/admin/settings");
      await go(B.page, "/admin/settings");
      await B.page.getByText("Cash on delivery").first().click();
      await B.page.getByRole("button", { name: "Save settings" }).click();
      await B.page.waitForTimeout(1500);
      expect((await api(own, "GET", "/api/settings")).j.settings.codEnabled === true, "precondition: B could not enable COD");
      await A.page.getByLabel("Phone").first().fill("+91 90000 11111");
      await A.page.getByRole("button", { name: "Save settings" }).click();
      await A.page.waitForTimeout(1500);
      const s = (await api(own, "GET", "/api/settings")).j.settings;
      expect(s.codEnabled === true, `A saved only a phone number, but COD is now ${s.codEnabled} (B's change was overwritten with A's stale copy)`);
    } finally {
      await api(own, "POST", "/api/settings", { codEnabled: true, storePhone: "+91 90806 29743" });
      await A.ctx.close();
      await B.ctx.close();
    }
  });

  await check("U02", "Medium", "typing 1.2.3 in 'Flat fee' saves 0 (free delivery) and still says 'Settings saved'", async () => {
    await api(own, "POST", "/api/settings", { shippingMode: "flat", flatFee: 60 });
    const A = await ctxFor(own);
    try {
      await go(A.page, "/admin/settings");
      await A.page.getByLabel("Flat fee (₹)").fill("1.2.3");
      await A.page.getByRole("button", { name: "Save settings" }).click();
      await A.page.waitForTimeout(1500);
      const s = (await api(own, "GET", "/api/settings")).j.settings;
      expect(s.flatFee === 60, `flat fee became ${s.flatFee} (was 60); UI showed a success toast`);
    } finally {
      await api(own, "POST", "/api/settings", { flatFee: 60 });
      await A.ctx.close();
    }
  });

  await check("U03", "Low", "leaving the product editor via in-app 'Back' with unsaved edits gives no warning", async () => {
    const A = await ctxFor(own);
    try {
      let dialogs = 0;
      A.page.on("dialog", async (d) => {
        dialogs++;
        await d.dismiss();
      });
      await go(A.page, `/admin/products/edit/${PID}`);
      await A.page.getByLabel("Name").first().fill("Unsaved edit " + RUN);
      await A.page.getByRole("link", { name: "Back" }).click();
      await A.page.waitForURL((u) => !/\/admin\/products\/edit\//.test(u.pathname), { timeout: 15000 }).catch(() => {});
      await A.page.waitForTimeout(1000);
      expect(/\/admin\/products\/edit\//.test(A.page.url()) || dialogs > 0, `left the editor (${A.page.url()}) with no confirmation; the edit is lost (beforeunload only covers refresh/close)`);
    } finally {
      await A.ctx.close();
    }
  });

  await check("U04", "Medium", "courier + tracking typed in the order drawer are dropped when 'Mark shipped' is used on a New order", async () => {
    const o = await placeCod(PID, "500 g", 1);
    const A = await ctxFor(own);
    try {
      await go(A.page, `/admin/orders?id=${o.j.order.id}`, 6000);
      await A.page.getByLabel("Courier").fill("India Post");
      await A.page.getByLabel("Tracking ID").fill("TRK" + RUN);
      await A.page.getByRole("button", { name: "Mark shipped" }).click();
      await A.page.waitForTimeout(2000);
      const saved = (await api(own, "GET", `/api/orders?id=${o.j.order.id}`)).j.order;
      expect(saved.status === "Shipped" && saved.trackingId === "TRK" + RUN, `status ${saved.status}, trackingId ${JSON.stringify(saved.trackingId)}: the order is Shipped with no tracking, the customer WhatsApp text has none`);
    } finally {
      await A.ctx.close();
    }
  });

  await check("U05", "Low", "coupon 'until' date is shown in the BROWSER time zone (16 Dec IST expiry reads 17 Dec in NZ, start dates read a day early in the US)", async () => {
    const code = `TZ${RUN}`.toUpperCase();
    await api(own, "POST", "/api/coupons", { code, discountType: "percentage", discountValue: 10, expiresAt: "2026-12-16" });
    const A = await ctxFor(own, { tz: "Pacific/Auckland" });
    try {
      await go(A.page, "/admin/coupons");
      const t = await A.page.locator("body").innerText();
      const line = (t.match(new RegExp(code + "[^\\n]*\\n?[^\\n]*")) || [""])[0];
      expect(/until 16 Dec 2026/.test(line), `coupon entered as valid until 2026-12-16 (India) is listed as: ${line.replace(/\n/g, " ")}`);
    } finally {
      await A.ctx.close();
    }
  });

  await check("U06", "Low", "a Super Admin TEAM member is shown the owner 'Your login' form, which always answers 403", async () => {
    const sa = await member("super_admin", "sa");
    const A = await ctxFor(sa.ck);
    try {
      await go(A.page, "/admin/settings");
      const formShown = (await A.page.getByLabel("Current password").count()) > 0;
      expect(!formShown, "owner login/password form is offered to a non-owner Super Admin; saving returns 'Only the store owner can change the owner login.'");
    } finally {
      await A.ctx.close();
    }
  });

  await check("G07", "guard", "XSS payloads (customer name/address, product name, review, message) render as text in admin; packing slip escapes them", async () => {
    const X = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
    await api("", "POST", "/api/contact", { name: "Mal " + X, email: "m@example.com", message: "hi " + X, topic: X });
    await api("", "POST", "/api/reviews", { name: "Rev " + X, comment: "c " + X, title: X, rating: 5 });
    const ph = `98123${String(10000 + Math.floor(Math.random() * 80000))}`;
    const o = await api("", "POST", "/api/orders", {
      customer: { ...COD_CUSTOMER, phone: ph, fullName: "Cust " + X, address: "<script>window.__xss=77</script> " + X },
      items: [{ id: PID, quantity: 1, weight: "500 g" }],
      paymentMethod: "Cash on Delivery",
      idempotencyKey: `bhx${RUN}${Date.now()}`,
    });
    expect(o.s === 201, `xss order not placed ${o.s} ${JSON.stringify(o.j)}`);
    const A = await ctxFor(own);
    try {
      let dialogs = 0;
      A.page.on("dialog", async (d) => {
        dialogs++;
        await d.dismiss();
      });
      for (const p of ["/admin/orders?tab=all", "/admin/messages", "/admin/reviews", "/admin/customers", "/admin/products"]) {
        await go(A.page, p, 4000);
        if (p.startsWith("/admin/orders")) {
          await A.page.getByText(o.j.order.id).first().click();
          await A.page.waitForTimeout(1500);
          const [pop] = await Promise.all([A.ctx.waitForEvent("page"), A.page.getByRole("button", { name: "Packing slip" }).click()]);
          pop.on("dialog", async (d) => {
            dialogs++;
            await d.dismiss();
          });
          await pop.waitForLoadState();
          await pop.waitForTimeout(800);
          expect((await pop.evaluate(() => window.__xss)) === undefined, "payload executed in the packing slip");
          await pop.close();
        }
        expect((await A.page.evaluate(() => window.__xss)) === undefined, `payload executed on ${p}`);
        expect((await A.page.locator("img[onerror]").count()) === 0, `injected <img onerror> on ${p}`);
      }
      expect(dialogs === 0, "a dialog opened");
    } finally {
      await A.ctx.close();
    }
  });

  await check("G08", "guard", "double-clicking 'Create product' on a slow network creates exactly one product", async () => {
    const A = await ctxFor(own, { width: 375, height: 740 });
    try {
      await go(A.page, "/admin/products/new", 3000);
      const name = `BH dbl ${RUN}`;
      await A.page.getByLabel("Name").first().fill(name);
      await A.page.getByLabel("Price (₹)").first().fill("120");
      await A.page.route("**/api/products", async (r) => {
        if (r.request().method() === "POST") await new Promise((x) => setTimeout(x, 1200));
        await r.continue();
      });
      await A.page.getByRole("button", { name: "Create product" }).dblclick();
      await A.page.waitForTimeout(4500);
      const n = (await api(own, "GET", "/api/products")).j.products.filter((p) => p.name === name).length;
      expect(n === 1, `${n} products created`);
    } finally {
      await A.ctx.close();
    }
  });

  await check("G09", "guard", "a failed network save keeps the typed values and says 'No connection'", async () => {
    const A = await ctxFor(own, { width: 375, height: 740 });
    try {
      await go(A.page, `/admin/products/edit/${PID}`, 3000);
      await A.page.getByLabel("Name").first().fill("Net fail " + RUN);
      await A.page.route("**/api/products", (r) => (r.request().method() === "PUT" ? r.abort() : r.continue()));
      await A.page.getByRole("button", { name: "Save changes" }).click();
      await A.page.waitForTimeout(1500);
      expect(/No connection/.test(await A.page.locator("body").innerText()), "no failure message");
      expect((await A.page.getByLabel("Name").first().inputValue()) === "Net fail " + RUN, "typed value lost");
    } finally {
      await A.ctx.close();
    }
  });

  await check("G10", "guard", "no horizontal overflow at 360px on orders, products, coupons, settings, team, blog", async () => {
    const A = await ctxFor(own, { width: 360, height: 700 });
    try {
      const bad = [];
      for (const p of ["/admin/orders?tab=all", "/admin/products", "/admin/coupons", "/admin/settings", "/admin/team", "/admin/blog"]) {
        await go(A.page, p, 3500);
        const over = await A.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) bad.push(`${p}: +${over}px`);
      }
      expect(bad.length === 0, bad.join(", "));
    } finally {
      await A.ctx.close();
    }
  });

  await browser.close();
}

/* ------------------------------------------------------------------ summary */
const bugs = results.filter((r) => r.status === "BUG");
console.log(`\n${results.length} checks: ${results.length - bugs.length} ok, ${bugs.length} BUG(S) reproduced`);
for (const sev of ["Critical", "High", "Medium", "Low"]) {
  const n = bugs.filter((b) => b.sev === sev).length;
  if (n) console.log(`  ${sev}: ${n}  (${bugs.filter((b) => b.sev === sev).map((b) => b.id).join(", ")})`);
}
process.exit(bugs.length ? 1 : 0);
