/**
 * Admin bug-hunt fixes (B01..B22, U01..U06 API/logic parts). JSON store (no DATABASE_URL), isolated LK_DATA_DIR.
 * UI-only parts (U03 unsaved prompt, U04 drawer, U05 coupon dates, U06 form hidden) are in tests/e2e/admin.spec.mjs.
 * Run: node --require ./tests/setup/register.cjs --test tests/regression-admin-bughunt.test.cjs
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet } = require("./helpers/bughunt.cjs");

process.env.ADMIN_EMAIL = "owner@lkhoney.test";
process.env.ADMIN_PASSWORD = "Owner-Pass-2026!";
process.env.TRUST_PROXY = "1";

const session = require("@/lib/session");
const { insertOrderOnce, getOrderByIdFromDb } = require("@/lib/orders-store");
const { getProductByIdFromDb } = require("@/lib/products-store");
const { listAudit } = require("@/lib/audit");
const { getAvailability } = require("@/lib/catalog");

const OWNER = process.env.ADMIN_EMAIL;
const asRole = (role, email = `${role}@example.com`) => ({ [session.ADMIN_COOKIE]: session.createToken("admin", email, email, { adminRole: role }) });
const own = () => asRole("super_admin", OWNER);
const route = (p) => require(`@/app/api/${p}/route`);
const api = (p, method, body, cookies = own(), headers) => call(route(p)[method], req(`/api/${p}`, { method, body, cookies, headers }));
const raw = (p, method, text, cookies = own()) => call(route(p)[method], req(`/api/${p}`, { method, raw: text, cookies }));
let n = 0;
const uniq = () => `${Date.now().toString(36)}${n++}`;
const cookieOf = (res) => ({ [session.ADMIN_COOKIE]: /lk_admin[^=]*=([^;]+)/.exec(res.res.headers.get("set-cookie") || "")?.[1] });
const login = (email, password, ip) => call(route("admin/login").POST, req("/api/admin/login", { body: { email, password }, headers: ip ? { "x-forwarded-for": ip } : {} }));
const mkMember = async (role = "staff", password = "Member-Pass-1!") => {
  const email = `m${uniq()}@bughunt.test`;
  const r = await api("admin/team", "POST", { email, name: "M", role, password });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return { ...r.json.member, email, password };
};

/* ------------------------------------------------------------------ auth / team */

test("B01 a password over 200 characters is refused when it is set (team create/reset, owner change)", async () => {
  const restore = quiet();
  try {
    const email = `long${uniq()}@bughunt.test`;
    const bad = await api("admin/team", "POST", { email, name: "L", role: "staff", password: "p".repeat(201) });
    assert.equal(bad.status, 400);
    assert.match(bad.json.error, /at most 200/);
    // exactly 200 works AND can sign in
    const ok = await api("admin/team", "POST", { email, name: "L", role: "staff", password: "p".repeat(200) });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal((await login(email, "p".repeat(200))).status, 200);
    // reset
    const reset = await api("admin/team", "PUT", { id: ok.json.member.id, password: "q".repeat(201) });
    assert.equal(reset.status, 400);
    // owner change
    const ownerLogin = await login(OWNER, process.env.ADMIN_PASSWORD);
    assert.equal(ownerLogin.status, 200, JSON.stringify(ownerLogin.json));
    const change = await api("admin/auth", "POST", { email: OWNER, currentPassword: process.env.ADMIN_PASSWORD, newPassword: "n".repeat(201), confirmPassword: "n".repeat(201) }, cookieOf(ownerLogin));
    assert.equal(change.status, 400, JSON.stringify(change.json));
  } finally {
    restore();
  }
});

test("B12 all-whitespace passwords are refused (team create/reset, owner change)", async () => {
  const restore = quiet();
  try {
    const r = await api("admin/team", "POST", { email: `ws${uniq()}@bughunt.test`, name: "W", role: "staff", password: "          " });
    assert.equal(r.status, 400);
    assert.match(r.json.error, /blank|spaces/i);
    const m = await mkMember();
    assert.equal((await api("admin/team", "PUT", { id: m.id, password: "          " })).status, 400);
    const ownerLogin = await login(OWNER, process.env.ADMIN_PASSWORD);
    const change = await api("admin/auth", "POST", { email: OWNER, currentPassword: process.env.ADMIN_PASSWORD, newPassword: " ".repeat(12), confirmPassword: " ".repeat(12) }, cookieOf(ownerLogin));
    assert.equal(change.status, 400);
  } finally {
    restore();
  }
});

test("B17 team / categories / site-images do not leak parser or TypeError text", async () => {
  const restore = quiet();
  try {
    const bad = [
      await raw("admin/team", "POST", "garbage"),
      await api("admin/team", "POST", { email: 123, name: {}, role: "staff", password: "Valid-Pass-1" }),
      await raw("categories", "POST", "{nope"),
      await api("categories", "POST", { name: 123 }),
      await raw("site-images", "POST", "<<<"),
    ];
    for (const r of bad) {
      assert.ok(r.status >= 400 && r.status < 500, `status ${r.status} ${JSON.stringify(r.json)}`);
      assert.doesNotMatch(JSON.stringify(r.json), /JSON|trim|is not a function|Unexpected token|undefined/i);
    }
  } finally {
    restore();
  }
});

test("B10 a team member cannot use the owner's email, and a legacy one cannot sign the owner out", async () => {
  const restore = quiet();
  try {
    const r = await api("admin/team", "POST", { email: OWNER.toUpperCase(), name: "shadow", role: "staff", password: "Valid-Pass-1" });
    assert.equal(r.status, 400, JSON.stringify(r.json));
    assert.match(r.json.error, /owner/i);

    // a member that already shares the owner's email (created before this fix)
    const { kvPut } = require("@/lib/kv-store");
    const { hashPassword } = require("@/lib/password");
    await kvPut("admin_team", { id: "tm_legacy_shadow", email: OWNER, name: "shadow", role: "staff", passwordHash: hashPassword("Valid-Pass-1"), active: true, createdAt: new Date().toISOString() });
    const ownerSession = own();
    assert.equal((await call(route("admin/auth").GET, req("/api/admin/auth", { method: "GET", cookies: ownerSession }))).status, 200);
    assert.equal((await api("admin/team", "PUT", { id: "tm_legacy_shadow", active: false })).status, 200);
    assert.equal((await call(route("admin/auth").GET, req("/api/admin/auth", { method: "GET", cookies: ownerSession }))).status, 200, "deactivating the shadow member ended the owner's session");
    await call(route("admin/team").DELETE, req("/api/admin/team?id=tm_legacy_shadow", { method: "DELETE", cookies: ownerSession }));
    assert.equal((await call(route("admin/auth").GET, req("/api/admin/auth", { method: "GET", cookies: ownerSession }))).status, 200, "removing the shadow member ended the owner's session");

    // the owner cannot take a team member's email as the owner login either
    const m = await mkMember();
    const ownerLogin = await login(OWNER, process.env.ADMIN_PASSWORD);
    const change = await api("admin/auth", "POST", { email: m.email, currentPassword: process.env.ADMIN_PASSWORD }, cookieOf(ownerLogin));
    assert.equal(change.status, 400, JSON.stringify(change.json));
    assert.match(change.json.error, /team member/i);
  } finally {
    restore();
  }
});

test("U06 /api/admin/auth tells the UI who the owner is (a Super Admin team member is not)", async () => {
  const restore = quiet();
  try {
    const o = await call(route("admin/auth").GET, req("/api/admin/auth", { method: "GET", cookies: own() }));
    assert.equal(o.json.isOwner, true);
    const sa = await mkMember("super_admin");
    const m = await call(route("admin/auth").GET, req("/api/admin/auth", { method: "GET", cookies: asRole("super_admin", sa.email) }));
    assert.equal(m.json.role, "super_admin");
    assert.equal(m.json.isOwner, false);
  } finally {
    restore();
  }
});

test("B11 wrong guesses from strangers cannot lock the real user out; brute force from one address is still stopped", async () => {
  const restore = quiet();
  try {
    const victim = await mkMember();
    // 12 wrong guesses, each from a different address (a proxy we trust reports them)
    for (let i = 0; i < 12; i++) assert.equal((await login(victim.email, `wrong-${i}`, `203.0.113.${i + 1}`)).status, 401);
    // the real user, from their own address, still signs in
    assert.equal((await login(victim.email, victim.password, "198.51.100.7")).status, 200);

    // one address guessing the same account: blocked after 5 wrong tries (even the right password is refused while locked)
    const target = await mkMember();
    for (let i = 0; i < 5; i++) assert.equal((await login(target.email, `bad-${i}`, "192.0.2.50")).status, 401);
    assert.equal((await login(target.email, "bad-again", "192.0.2.50")).status, 429);
    assert.equal((await login(target.email, target.password, "192.0.2.50")).status, 429);
    // ...but that lock is per (account + address): the real user elsewhere is fine
    assert.equal((await login(target.email, target.password, "192.0.2.51")).status, 200);
  } finally {
    restore();
  }
});

test("B11 X-Forwarded-For is ignored unless TRUST_PROXY=1 (a spoofed header buys no fresh attempts)", async () => {
  const restore = quiet();
  const prev = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;
  try {
    const target = await mkMember();
    const results = [];
    for (let i = 0; i < 7; i++) results.push((await login(target.email, `bad-${i}`, `10.9.8.${i + 1}`)).status);
    assert.deepEqual(results, [401, 401, 401, 401, 401, 429, 429]);
  } finally {
    process.env.TRUST_PROXY = prev;
    restore();
  }
});

/* ------------------------------------------------------------------ products */

test("B02 Honey Mixed Nuts can be put on sale from the admin: an explicit 'Available to buy' flag, never flipped silently", async () => {
  const restore = quiet();
  try {
    const id = `nuts-${uniq()}`;
    const created = await api("products", "POST", { id, name: "Nuts", status: "Published", inStock: false, variants: [{ size: "350 g" }] });
    assert.equal(created.status, 200, JSON.stringify(created.json));
    let p = await getProductByIdFromDb(id, { fresh: true });
    assert.equal(getAvailability(p, "350 g").reason, "enquiry_only");

    // adding a price alone does NOT put it on sale (the flag stays as the admin left it)
    await api("products", "PUT", { id, variants: [{ size: "350 g", price: 450 }] });
    p = await getProductByIdFromDb(id, { fresh: true });
    assert.equal(p.inStock, false);
    assert.deepEqual([getAvailability(p, "350 g").purchasable, getAvailability(p, "350 g").reason], [false, "out_of_stock"]);

    // the form's "Available to buy" switch sends inStock:true -> purchasable
    const on = await api("products", "PUT", { id, inStock: true, variants: [{ size: "350 g", price: 450 }] });
    assert.equal(on.status, 200, JSON.stringify(on.json));
    p = await getProductByIdFromDb(id, { fresh: true });
    assert.equal(getAvailability(p, "350 g").purchasable, true);

    // price emptied again: back to enquiry-only even though the switch is on
    await api("products", "PUT", { id, inStock: true, variants: [{ size: "350 g", price: 0 }] });
    p = await getProductByIdFromDb(id, { fresh: true });
    assert.equal(getAvailability(p, "350 g").reason, "enquiry_only");
  } finally {
    restore();
  }
});

test("B13/B14/B15/B16 product price, MRP, SKU and stock are validated on the server", async () => {
  const restore = quiet();
  try {
    const bad = async (body, re) => {
      const r = await api("products", "POST", { name: `V ${uniq()}`, ...body });
      assert.equal(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.json)}`);
      if (re) assert.match(r.json.error, re);
    };
    await bad({ status: "Published", price: 1e12 }, /Price/);
    await bad({ price: 1000001 });
    await bad({ price: "abc" });
    await bad({ variants: [{ size: "500 g", price: 1e12 }] });
    await bad({ variants: [{ size: "500 g", price: 100, mrp: 10 }] }, /MRP/);
    await bad({ price: 100, mrp: 10 }, /MRP/);
    const sku = `SKU-${uniq()}`;
    await bad({ variants: [{ size: "500 g", price: 10, sku }, { size: "1 kg", price: 20, sku: sku.toLowerCase() }] }, /SKU/);
    await bad({ price: 5, stock: "abc" }, /Stock/);
    await bad({ price: 5, stock: -3 }, /Stock/);
    await bad({ price: 5, stock: 2.7 }, /Stock/);
    await bad({ variants: [{ size: "500 g", price: 5, stock: -1 }] }, /Stock/);

    // a SKU used by another product is refused; the same product may keep its own
    const a = await api("products", "POST", { name: `A ${uniq()}`, variants: [{ size: "500 g", price: 10, sku }] });
    assert.equal(a.status, 200, JSON.stringify(a.json));
    await bad({ variants: [{ size: "500 g", price: 10, sku }] }, /another product/);
    const again = await api("products", "PUT", { id: a.json.product.id, variants: [{ size: "500 g", price: 12, sku }] });
    assert.equal(again.status, 200, JSON.stringify(again.json));

    // good values still pass, including explicit "unlimited" and empty stock
    const ok = await api("products", "POST", { name: `OK ${uniq()}`, price: 999999.5, mrp: 1000000, stock: "unlimited" });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.product.stock, null);
    const tracked = await api("products", "POST", { name: `OK2 ${uniq()}`, variants: [{ size: "500 g", price: 10, mrp: 10, stock: "7" }, { size: "1 kg", price: 20, stock: "" }] });
    assert.equal(tracked.status, 200, JSON.stringify(tracked.json));
    assert.deepEqual(tracked.json.product.variants.map((v) => v.stock), [7, undefined]);
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ coupons */

const coupon = (over = {}) => ({ code: `C${uniq()}`.toUpperCase().slice(0, 12), discountType: "fixed", discountValue: 50, ...over });

test("B04 a coupon update is validated as a whole: a fixed 500 cannot become 500%", async () => {
  const restore = quiet();
  try {
    const c = await api("coupons", "POST", coupon({ discountValue: 500 }));
    assert.equal(c.status, 201, JSON.stringify(c.json));
    const u = await api("coupons", "PUT", { id: c.json.coupon.id, discountType: "percentage" });
    assert.equal(u.status, 400, JSON.stringify(u.json));
    assert.match(u.json.error, /100%/);
    const still = (await api("coupons", "GET")).json.coupons.find((x) => x.id === c.json.coupon.id);
    assert.equal(still.discountType, "fixed");
    // changing both together to something valid works
    const ok = await api("coupons", "PUT", { id: c.json.coupon.id, discountType: "percentage", discountValue: 20 });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
  } finally {
    restore();
  }
});

test("B05 a coupon that expires before it starts is refused (create and update)", async () => {
  const restore = quiet();
  try {
    const r = await api("coupons", "POST", coupon({ startsAt: "2026-12-20", expiresAt: "2026-12-10" }));
    assert.equal(r.status, 400);
    assert.match(r.json.error, /before the start/);
    const c = await api("coupons", "POST", coupon({ startsAt: "2026-12-20", expiresAt: "2026-12-21" }));
    assert.equal(c.status, 201);
    assert.equal((await api("coupons", "PUT", { id: c.json.coupon.id, expiresAt: "2026-12-19" })).status, 400);
    assert.equal((await api("coupons", "PUT", { id: c.json.coupon.id, expiresAt: "2026-12-20" })).status, 200, "same day is fine");
    assert.equal((await api("coupons", "POST", coupon({ expiresAt: "not a date" }))).status, 400);
  } finally {
    restore();
  }
});

test("B06 renaming a coupon to an existing code is refused", async () => {
  const restore = quiet();
  try {
    const a = await api("coupons", "POST", coupon());
    const b = await api("coupons", "POST", coupon());
    const r = await api("coupons", "PUT", { id: b.json.coupon.id, code: a.json.coupon.code.toLowerCase() });
    assert.equal(r.status, 400, JSON.stringify(r.json));
    assert.match(r.json.error, /already exists/);
    // renaming to a free code, and saving a coupon with its own code, is fine
    assert.equal((await api("coupons", "PUT", { id: b.json.coupon.id, code: `FREE${uniq()}`.toUpperCase().slice(0, 14) })).status, 200);
    assert.equal((await api("coupons", "PUT", { id: a.json.coupon.id, code: a.json.coupon.code })).status, 200);
  } finally {
    restore();
  }
});

test("B07 coupon amounts, type and limits are bounded", async () => {
  const restore = quiet();
  try {
    for (const bad of [
      { discountValue: 1e12 },
      { discountType: "bogus" },
      { minOrderValue: -100 },
      { minOrderValue: 1e12 },
      { maxDiscount: "abc" },
      { discountValue: "abc" },
      { discountType: "percentage", discountValue: 101 },
      { usageLimit: 2.5 },
      { perCustomerLimit: -1 },
    ]) {
      const r = await api("coupons", "POST", coupon(bad));
      assert.equal(r.status, 400, `${JSON.stringify(bad)} -> ${r.status}`);
    }
    const ok = await api("coupons", "POST", coupon({ discountValue: 1000000, minOrderValue: 0, usageLimit: 10 }));
    assert.equal(ok.status, 201, JSON.stringify(ok.json));
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ categories */

test("B08 a second category with the same URL is refused", async () => {
  const restore = quiet();
  try {
    const name = `Dup ${uniq()}`;
    const a = await api("categories", "POST", { name });
    assert.equal(a.status, 201, JSON.stringify(a.json));
    const b = await api("categories", "POST", { name });
    assert.equal(b.status, 409, JSON.stringify(b.json));
    assert.equal((await api("categories", "POST", { name: "Other", slug: a.json.category.slug.toUpperCase() })).status, 409);
    assert.equal((await api("categories", "POST", { name: "!!!" })).status, 400, "a name with no letters has no URL");
  } finally {
    restore();
  }
});

test("B09 category ids are unique even for concurrent creates, and a client-sent id is ignored", async () => {
  const restore = quiet();
  try {
    const tag = uniq();
    const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => api("categories", "POST", { name: `Conc ${tag} ${i}`, id: "cat-fixed" })));
    assert.ok(rs.every((r) => r.status === 201), rs.map((r) => r.status).join());
    const ids = rs.map((r) => r.json.category.id);
    assert.equal(new Set(ids).size, ids.length, ids.join(" "));
    assert.ok(ids.every((id) => /^cat-[0-9a-f-]{36}$/.test(id)), ids[0]);
    const list = (await api("categories", "GET")).json.categories;
    assert.equal(new Set(list.map((c) => c.id)).size, list.length, "duplicate ids in the stored list");
    assert.equal(new Set(list.map((c) => c.slug)).size, list.length, "duplicate slugs in the stored list");
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ audit */

test("B18 coupon, category and site-image changes are written to the audit log", async () => {
  const restore = quiet();
  try {
    const c = await api("coupons", "POST", coupon({ code: `AUD${uniq()}`.toUpperCase().slice(0, 14) }));
    await api("coupons", "PUT", { id: c.json.coupon.id, status: "Inactive" });
    await api("coupons", "DELETE", undefined, own()).catch(() => {});
    await call(route("coupons").DELETE, req(`/api/coupons?id=${c.json.coupon.id}`, { method: "DELETE", cookies: own() }));
    const cat = await api("categories", "POST", { name: `Audit ${uniq()}` });
    await api("categories", "PUT", { id: cat.json.category.id, description: "changed" });
    await call(route("categories").DELETE, req(`/api/categories?id=${cat.json.category.id}`, { method: "DELETE", cookies: own() }));
    await api("site-images", "POST", { images: { home_story_image: "/uploads/x.jpg" } });
    const log = (await listAudit(1000)).map((e) => `${e.action} ${e.detail || ""}`);
    for (const re of [
      new RegExp(`Created coupon ${c.json.coupon.code}`),
      new RegExp(`Updated coupon ${c.json.coupon.code}`),
      new RegExp(`Deleted coupon ${c.json.coupon.code}`),
      new RegExp(`Created category ${cat.json.category.name}`),
      new RegExp(`Updated category ${cat.json.category.name}`),
      new RegExp(`Deleted category ${cat.json.category.name}`),
      /Updated site images home_story_image/,
    ]) {
      assert.ok(log.some((l) => re.test(l)), `no audit entry matching ${re}`);
    }
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ orders */

const mkOrder = (status, extra = {}) =>
  insertOrderOnce({
    customer: { fullName: "T", email: "t@example.com", phone: "9000000001", address: "1 Main", city: "Tirunelveli", pincode: "627001", state: "Tamil Nadu" },
    items: [], subtotal: 100, deliveryCharge: 0, discount: 0, totalAmount: 100,
    paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status, ...extra,
  }).then((r) => r.order);

test("B03 deleting a Delivered/Shipped order does not put its stock back; a Packed one does", async () => {
  const restore = quiet();
  try {
    const pid = `stock-${uniq()}`;
    const made = await api("products", "POST", { id: pid, name: "Stock", status: "Published", variants: [{ size: "500 g", price: 100, stock: 10 }] });
    assert.equal(made.status, 200, JSON.stringify(made.json));
    const stock = async () => (await getProductByIdFromDb(pid, { fresh: true })).variants[0].stock;
    const items = [{ id: pid, name: "Stock", weight: "500 g", quantity: 3, price: 100 }];
    const del = (o) => call(route("orders").DELETE, req(`/api/orders?id=${o.id}`, { method: "DELETE", cookies: own() }));

    for (const status of ["Delivered", "Shipped", "Cancelled"]) {
      const o = await mkOrder(status, { items, stockDeducted: status !== "Cancelled" });
      assert.equal((await del(o)).status, 200);
      assert.equal(await stock(), 10, `${status} order delete changed stock`);
    }
    const packed = await mkOrder("Packed", { items, stockDeducted: true });
    assert.equal((await del(packed)).status, 200);
    assert.equal(await stock(), 13, "a Packed order still held its stock, which goes back");
    // an order that never took stock (stockDeducted false) restocks nothing, even when it is not shipped
    const never = await mkOrder("Placed", { items, stockDeducted: false });
    await del(never);
    assert.equal(await stock(), 13);
  } finally {
    restore();
  }
});

test("B19 payment status of a Cancelled / Delivered order cannot be flipped to a nonsense value", async () => {
  const restore = quiet();
  try {
    const put = (id, body) => call(route("orders").PUT, req("/api/orders", { method: "PUT", body: { id, ...body }, cookies: own() }));
    const cancelled = await mkOrder("Cancelled");
    assert.equal((await put(cancelled.id, { paymentStatus: "Paid" })).status, 409);
    assert.equal((await put(cancelled.id, { paymentStatus: "Refunded" })).status, 200);
    const delivered = await mkOrder("Delivered");
    assert.equal((await put(delivered.id, { paymentStatus: "Failed" })).status, 409);
    assert.equal((await put(delivered.id, { paymentStatus: "Paid" })).status, 200, "COD collected on delivery");
    assert.equal((await put(delivered.id, { paymentStatus: "Pending" })).status, 409, "Paid cannot be undone on a delivered order");
    // cancelling and refunding in one go is fine
    const live = await mkOrder("Placed");
    assert.equal((await put(live.id, { status: "Cancelled", paymentStatus: "Refunded" })).status, 200);
  } finally {
    restore();
  }
});

test("B20 courier / tracking id have a length limit; U04 tracking is accepted with any forward move", async () => {
  const restore = quiet();
  try {
    const put = (id, body) => call(route("orders").PUT, req("/api/orders", { method: "PUT", body: { id, ...body }, cookies: own() }));
    const o = await mkOrder("Placed");
    assert.equal((await put(o.id, { trackingId: "T".repeat(100000) })).status, 400);
    assert.equal((await put(o.id, { trackingCourier: "C".repeat(81) })).status, 400);
    assert.equal((await put(o.id, { trackingId: 12345 })).status, 400);
    // skipping Processing/Packed straight to Shipped, with tracking in the same request (what the drawer's skip button now sends)
    const r = await put(o.id, { status: "Shipped", trackingCourier: "India Post", trackingId: "TRK123" });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.deepEqual([r.json.order.status, r.json.order.trackingCourier, r.json.order.trackingId], ["Shipped", "India Post", "TRK123"]);
    const saved = await getOrderByIdFromDb(o.id);
    assert.equal(saved.trackingId, "TRK123");
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ site images / settings */

test("B21 site images only take an uploaded path or an http(s) address", async () => {
  const restore = quiet();
  try {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example/x.png", "/a b.png", "ftp://x/y.png", "x".repeat(1001)]) {
      const r = await api("site-images", "POST", { images: { home_hero_desktop: bad } });
      assert.equal(r.status, 400, bad.slice(0, 30));
    }
    assert.equal((await api("site-images", "POST", { images: { not_a_slot: "/x.png" } })).status, 400);
    for (const good of ["/uploads/a.jpg", "https://cdn.example.com/a.webp", ""]) {
      assert.equal((await api("site-images", "POST", { images: { home_hero_desktop: good } })).status, 200, good);
    }
  } finally {
    restore();
  }
});

test("B22/U02 settings reject blank store name, NaN/null/negative/absurd amounts instead of saving 0", async () => {
  const restore = quiet();
  try {
    await api("settings", "POST", { shippingMode: "flat", flatFee: 60, codFee: 10, storeName: "LK Honey Products" });
    const state = async () => (await call(route("settings").GET, req("/api/settings", { method: "GET", cookies: own() }))).json.settings;
    for (const bad of [
      { storeName: "   " }, { storeName: "" }, { codFee: 1e12 }, { flatFee: null }, { flatFee: "1.2.3" }, { flatFee: "abc" },
      { flatFee: -5 }, { freeShippingAbove: null }, { codMaxOrderValue: NaN }, { shippingTiers: [{ minSubtotal: null, fee: 5 }] },
      { shippingMode: "bogus" }, { smtpPort: 70000 }, { smtpPort: 25.5 }, { otherStatesFee: "x" },
    ]) {
      const r = await api("settings", "POST", bad);
      assert.equal(r.status, 400, `${JSON.stringify(bad)} -> ${r.status}`);
    }
    const s = await state();
    assert.deepEqual([s.flatFee, s.codFee, s.storeName], [60, 10, "LK Honey Products"], "a rejected save changed something");
    // good values, including the explicit "no value" forms the form sends
    const ok = await api("settings", "POST", { flatFee: "75.50", codFee: 0, otherStatesFee: null, freeShippingAbove: 1000000, smtpPort: "465" });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.settings.flatFee, 75.5);
    assert.equal(ok.json.settings.otherStatesFee, null);
  } finally {
    restore();
  }
});

test("U01 a settings save that carries only the changed field leaves another admin's change alone", async () => {
  const restore = quiet();
  try {
    await api("settings", "POST", { codEnabled: false, storePhone: "+91 11111 11111" });
    // admin B turns COD on
    await api("settings", "POST", { codEnabled: true });
    // admin A (stale page, COD still shown as off) changes only the phone: the form sends just that field
    const a = await api("settings", "POST", { storePhone: "+91 90000 11111" });
    assert.equal(a.status, 200);
    const s = (await call(route("settings").GET, req("/api/settings", { method: "GET", cookies: own() }))).json.settings;
    assert.equal(s.codEnabled, true, "COD was reverted by the stale save");
    assert.equal(s.storePhone, "+91 90000 11111");
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------------ analytics (IST) */

test("U05 'today' and day buckets are India calendar days whatever the browser time zone", () => {
  const { startOfDay, istYmd, istDayStart, dailySeries } = require("@/components/admin/analytics");
  const t = Date.parse("2026-12-15T20:00:00Z"); // 01:30 on 16 Dec in India, still 15 Dec in the US / UTC
  assert.equal(new Date(startOfDay(t)).toISOString(), "2026-12-15T18:30:00.000Z");
  assert.equal(istYmd(t), "2026-12-16");
  assert.equal(istDayStart("2026-12-16"), startOfDay(t));
  const series = dailySeries([{ id: "x", status: "Placed", paymentStatus: "Paid", totalAmount: 100, createdAt: t }], 2, new Date(t));
  assert.equal(series[1].orders, 1, "an order at 01:30 IST belongs to 16 Dec");
  assert.equal(series[1].label, "16 Dec");
});
