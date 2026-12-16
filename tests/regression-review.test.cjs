/**
 * Regression guards for the code-review findings (HIGH-1, HIGH-2, M2, M4, M6, M7, M8, L2, L3, L7, L10, L12, ...)
 * that had no bug-hunt test. JSON store (no DATABASE_URL).
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const session = require("@/lib/session");
const { updateStoreSettingsInDb, sanitizeSettingsUpdate } = require("@/lib/store-settings");
const { updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
const { getOrdersFromDb, insertOrderOnce, getOrderByIdFromDb, getOrderByRazorpayId, deleteOrderFromDb } = require("@/lib/orders-store");

const WILD = "lk-wild-forest-honey";
const setWildStock = (n) =>
  updateProductInDb(WILD, { variants: [{ size: "500 g", price: 850, sku: "LK-WIL-500", stock: n }, { size: "1 kg", price: 1700, sku: "LK-WIL-1KG" }] });
const wildStock = async () => (await getProductByIdFromDb(WILD)).variants[0].stock;
const owner = () => ({ [session.ADMIN_COOKIE]: session.createToken("admin", "owner@example.com", "owner@example.com", { adminRole: "super_admin" }) });
const asRole = (role, email = `${role}@example.com`) => ({ [session.ADMIN_COOKIE]: session.createToken("admin", email, email, { adminRole: role }) });
const custCookie = (res) => ({ [session.CUSTOMER_COOKIE]: res.cookies.get(session.CUSTOMER_COOKIE)?.value });
const baseOrder = (over = {}) => ({
  customer: customer(over.customer || {}), items: [], subtotal: 100, deliveryCharge: 0, discount: 0, totalAmount: 100,
  paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed", ...over,
});

test("HIGH-1 ?mine=1 matches the account email only (not phone), returns the reduced view, deleted account -> 401", async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const orders = require("@/app/api/orders/route");
    const { deleteCustomerFromDb } = require("@/lib/customers-store");
    const signup = await call(customers.POST, req("/api/customers", { body: { name: "Asha", email: "asha.h1@example.com", phone: "9811100001", password: "secret123" } }));
    assert.equal(signup.status, 201, JSON.stringify(signup.json));
    const cookies = custCookie(signup.res);
    // F-01: a password sign-up is unverified; the email only links orders once it is proven (Google / reset link)
    await require("@/lib/customers-store").markEmailVerified(signup.json.customer.id);
    // someone else's order with the SAME phone but a different email must not be visible
    await insertOrderOnce(baseOrder({ customer: { phone: "9811100001", email: "stranger.h1@example.com" } }));
    // her own order (by email) is visible, without internal fields
    await insertOrderOnce(baseOrder({ customer: { phone: "9000000000", email: "Asha.H1@example.com" }, razorpayOrderId: "order_h1", notes: "internal", needsReview: true, reviewReason: "x" }));
    const mine = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies }));
    assert.equal(mine.status, 200);
    assert.equal(mine.json.orders.length, 1, JSON.stringify(mine.json.orders.map((o) => o.customer.email)));
    const o = mine.json.orders[0];
    for (const k of ["razorpayOrderId", "razorpayPaymentId", "notes", "needsReview", "reviewReason"]) assert.equal(k in o, false, `${k} leaked`);
    assert.ok(o.id && o.items && o.totalAmount !== undefined && o.status);

    await deleteCustomerFromDb(signup.json.customer.id);
    const after = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies }));
    assert.equal(after.status, 401);
  } finally {
    restore();
  }
});

test("HIGH-1 phone uniqueness: changing your phone to another account's number is a 409", async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const a = await call(customers.POST, req("/api/customers", { body: { name: "A", email: "a.pu@example.com", phone: "9822200001", password: "secret123" } }));
    const b = await call(customers.POST, req("/api/customers", { body: { name: "B", email: "b.pu@example.com", password: "secret123" } }));
    assert.equal(a.status, 201);
    const put = await call(customers.PUT, req("/api/customers", { method: "PUT", body: { id: b.json.customer.id, phone: "+91 98222 00001" }, cookies: custCookie(b.res) }));
    assert.equal(put.status, 409, JSON.stringify(put.json));
    assert.equal(put.json.code, "phone_taken");
  } finally {
    restore();
  }
});

test("HIGH-2 client IP: cf-connecting-ip / x-real-ip / x-vercel-forwarded-for are ignored unless the deployment trusts them", () => {
  const { clientIp } = require("@/lib/rate-limit");
  const r = (h) => ({ headers: { get: (k) => h[k.toLowerCase()] ?? null } });
  const h = { "cf-connecting-ip": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-vercel-forwarded-for": "3.3.3.3", "x-forwarded-for": "6.6.6.6, 203.0.113.9" };
  const saved = { ...process.env };
  try {
    delete process.env.TRUST_CF; delete process.env.TRUST_X_REAL_IP; delete process.env.VERCEL; delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(clientIp(r(h)), "203.0.113.9");
    process.env.TRUST_X_REAL_IP = "1";
    assert.equal(clientIp(r(h)), "2.2.2.2");
    process.env.TRUST_CF = "1";
    assert.equal(clientIp(r(h)), "1.1.1.1");
    process.env.VERCEL = "1";
    assert.equal(clientIp(r(h)), "3.3.3.3");
  } finally {
    for (const k of ["TRUST_CF", "TRUST_X_REAL_IP", "VERCEL", "TRUSTED_PROXY_HOPS"]) {
      if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
    }
  }
});

test("HIGH-2 admin login is limited per (email + address); a spoofed X-Forwarded-For (no TRUST_PROXY) buys no fresh attempts", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/admin/login/route");
    const statuses = [];
    delete process.env.TRUST_PROXY;
    for (let i = 0; i < 7; i++) {
      // the helper gives every request a fresh x-forwarded-for address; without TRUST_PROXY=1 the header is ignored
      statuses.push((await call(POST, req("/api/admin/login", { body: { email: "Victim.Admin@example.com", password: `guess-${i}` } }))).status);
    }
    assert.ok(statuses.slice(0, 5).every((s) => s !== 429), statuses.join(","));
    assert.equal(statuses[5], 429, statuses.join(","));
    assert.equal(statuses[6], 429, statuses.join(","));
  } finally {
    restore();
  }
});

test("M2 coupons: the public list only shows coupons marked showOnSite; private codes stay hidden", async () => {
  const restore = quiet();
  try {
    const { addCouponToDb } = require("@/lib/coupons-store");
    assert.equal((await addCouponToDb({ code: "PRIVATEM2", discountType: "fixed", discountValue: 50 })).success, true);
    assert.equal((await addCouponToDb({ code: "PUBLICM2", discountType: "fixed", discountValue: 50, showOnSite: true })).success, true);
    const { GET } = require("@/app/api/coupons/route");
    const pub = await call(GET, req("/api/coupons", { method: "GET" }));
    const codes = pub.json.coupons.map((c) => c.code);
    assert.ok(codes.includes("PUBLICM2"));
    assert.ok(!codes.includes("PRIVATEM2"), "private coupon listed publicly");
    assert.equal(pub.json.coupons.find((c) => c.code === "PUBLICM2").usedCount, undefined);
    const admin = await call(GET, req("/api/coupons", { method: "GET", cookies: owner() }));
    assert.ok(admin.json.coupons.some((c) => c.code === "PRIVATEM2"));
  } finally {
    restore();
  }
});

test("M4 a paid-amount / currency mismatch flags an order that already exists", async () => {
  const restore = quiet();
  try {
    const { finalizeOnlineOrder } = require("@/lib/order-service");
    await insertOrderOnce(baseOrder({ totalAmount: 750, paymentMethod: "UPI", paymentStatus: "Paid", razorpayOrderId: "order_m4" }));
    const ok = await finalizeOnlineOrder("order_m4", "pay_m4", "upi", 75000, "INR");
    assert.notEqual(ok.needsReview, true);
    const bad = await finalizeOnlineOrder("order_m4", "pay_m4", "upi", 100, "INR");
    assert.equal(bad.needsReview, true);
    assert.equal((await getOrderByRazorpayId("order_m4")).needsReview, true);
    await insertOrderOnce(baseOrder({ totalAmount: 750, paymentMethod: "UPI", paymentStatus: "Paid", razorpayOrderId: "order_m4b" }));
    assert.equal((await finalizeOnlineOrder("order_m4b", "pay_m4b", "upi", 75000, "USD")).needsReview, true);
  } finally {
    restore();
  }
});

test("M6 product save: stock is kept unless sent; a stale updatedAt is a 409 conflict", async () => {
  const restore = quiet();
  try {
    await setWildStock(7);
    const loaded = await getProductByIdFromDb(WILD);
    // an order takes a unit after the editor loaded the product
    const { decrementStockForItems } = require("@/lib/products-store");
    if (decrementStockForItems) await decrementStockForItems([{ id: WILD, weight: "500 g", quantity: 1 }]);
    else await setWildStock(6);
    assert.equal(await wildStock(), 6);
    const { PUT } = require("@/app/api/products/route");
    const stale = await call(PUT, req("/api/products", { method: "PUT", cookies: owner(), body: { id: WILD, name: loaded.name, updatedAt: loaded.updatedAt, variants: loaded.variants } }));
    assert.equal(stale.status, 409, JSON.stringify(stale.json));
    assert.equal(stale.json.code, "conflict");
    assert.equal(await wildStock(), 6);
    // a save without stock fields (e.g. only the description) never resets stock
    const fresh = await getProductByIdFromDb(WILD);
    const noStock = fresh.variants.map(({ stock: _s, ...v }) => v);
    const r = await call(PUT, req("/api/products", { method: "PUT", cookies: owner(), body: { id: WILD, updatedAt: fresh.updatedAt, variants: noStock, description: "Updated text" } }));
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(await wildStock(), 6);
  } finally {
    restore();
  }
});

test("M7 admin sessions are revoked on password change, deactivation, role change and removal", async () => {
  const restore = quiet();
  try {
    const { createMember, updateMember, deleteMember } = require("@/lib/team");
    const { requireAdmin, getAdminTokenVersion } = require("@/lib/admin-guard");
    const m = await createMember({ email: "m7@example.com", name: "M7", role: "manager", password: "longpassword1" });
    const tokenNow = async () => ({ [session.ADMIN_COOKIE]: session.createToken("admin", m.email, m.email, { adminRole: "manager", tv: await getAdminTokenVersion(m.email) }) });
    const check = async (cookies) => (await requireAdmin(req("/api/orders", { method: "GET", cookies }), "orders"))?.status ?? 200;

    let c = await tokenNow();
    assert.equal(await check(c), 200);
    await updateMember(m.id, { name: "Renamed" }); // harmless change keeps the session
    assert.equal(await check(c), 200);
    await updateMember(m.id, { password: "anotherpassword2" });
    assert.equal(await check(c), 401, "password change did not revoke the old session");
    c = await tokenNow();
    await updateMember(m.id, { role: "staff" });
    assert.equal(await check(c), 401, "role change did not revoke");
    c = await tokenNow();
    await updateMember(m.id, { active: false });
    assert.equal(await check(c), 401, "deactivation did not revoke");
    await updateMember(m.id, { active: true });
    c = await tokenNow();
    await deleteMember(m.id);
    assert.equal(await check(c), 401, "removal did not revoke");
  } finally {
    restore();
  }
});

test("BH-24 role checks inside the routes: staff cannot change settings, coupons, team, subscribers; manager cannot delete orders", async () => {
  const restore = quiet();
  try {
    const settings = require("@/app/api/settings/route");
    const subs = require("@/app/api/subscribers/route");
    const team = require("@/app/api/admin/team/route");
    const orders = require("@/app/api/orders/route");
    assert.equal((await call(settings.POST, req("/api/settings", { body: { codEnabled: true }, cookies: asRole("staff") }))).status, 403);
    assert.equal((await call(subs.GET, req("/api/subscribers", { method: "GET", cookies: asRole("staff") }))).status, 403);
    assert.equal((await call(subs.GET, req("/api/subscribers", { method: "GET" }))).status, 401);
    assert.equal((await call(team.POST, req("/api/admin/team", { body: { email: "x@example.com" }, cookies: asRole("manager") }))).status, 403);
    assert.equal((await call(orders.DELETE, req("/api/orders?id=LK-X", { method: "DELETE", cookies: asRole("manager") }))).status, 403);
  } finally {
    restore();
  }
});

test("M8 web opt-ins are unconfirmed: excluded from broadcasts until confirmed; transactional consent unaffected", async () => {
  const restore = quiet();
  try {
    const { upsertContact, confirmOptIn, canMessage, getContact } = require("@/lib/contacts");
    const { resolveSegment } = require("@/lib/broadcasts");
    await upsertContact({ phone: "9833300001", optIn: true, source: "popup" });
    const c = await getContact("9833300001");
    assert.equal(c.optInStatus, "unconfirmed");
    assert.equal(canMessage(c).ok, true, "order updates still allowed");
    const phones = async () => (await resolveSegment({ type: "all" })).map((x) => x.phone);
    assert.ok(!(await phones()).includes(c.phone), "unconfirmed number receives marketing");
    await confirmOptIn("9833300001");
    assert.ok((await phones()).includes(c.phone));
  } finally {
    restore();
  }
});

test("L2 orders DELETE: Super Admin only, puts stock back, and a late payment webhook does not recreate the order", async () => {
  const restore = quiet();
  try {
    await setWildStock(4);
    const { order } = await insertOrderOnce(
      baseOrder({ items: [{ id: WILD, name: "Wild", weight: "500 g", price: 850, quantity: 2 }], stockDeducted: true, razorpayOrderId: "order_l2", paymentStatus: "Paid", paymentMethod: "UPI" })
    );
    const { savePendingCheckout, markPendingFulfilled } = require("@/lib/pending-checkouts");
    await savePendingCheckout({ razorpayOrderId: "order_l2", customer: customer(), items: [], subtotal: 100, deliveryCharge: 0, discount: 0, total: 100, paymentMethod: "UPI", createdAt: Date.now() });
    await markPendingFulfilled("order_l2", order.id);
    const { DELETE } = require("@/app/api/orders/route");
    assert.equal((await call(DELETE, req(`/api/orders?id=${order.id}`, { method: "DELETE", cookies: asRole("manager") }))).status, 403);
    assert.equal((await call(DELETE, req(`/api/orders?id=${order.id}`, { method: "DELETE", cookies: owner() }))).status, 200);
    assert.equal(await getOrderByIdFromDb(order.id), null);
    assert.equal(await wildStock(), 6, "stock not put back");
    const { finalizeOnlineOrder } = require("@/lib/order-service");
    assert.equal(await finalizeOnlineOrder("order_l2", "pay_l2", "upi", 10000, "INR"), null);
    assert.equal(await getOrderByRazorpayId("order_l2"), null, "webhook retry recreated a deleted order");
  } finally {
    restore();
  }
});

test("webhook tombstone also holds when the pending checkout is gone", async () => {
  const restore = quiet();
  try {
    const { order } = await insertOrderOnce(baseOrder({ razorpayOrderId: "order_tomb", paymentStatus: "Paid", paymentMethod: "UPI", stockDeducted: false }));
    await deleteOrderFromDb(order.id);
    const { finalizeOnlineOrder } = require("@/lib/order-service");
    assert.equal(await finalizeOnlineOrder("order_tomb", "pay_tomb", "upi", 10000, "INR"), null);
    assert.equal((await getOrdersFromDb()).some((o) => o.razorpayOrderId === "order_tomb"), false);
  } finally {
    restore();
  }
});

test("L3 Google OAuth redirect_uri comes from NEXT_PUBLIC_APP_URL, not the request Host", async () => {
  const saved = { ...process.env };
  try {
    process.env.GOOGLE_CLIENT_ID = "cid-test";
    process.env.GOOGLE_CLIENT_SECRET = "secret-test";
    process.env.NEXT_PUBLIC_APP_URL = "https://shop.example.com";
    const { GET } = require("@/app/api/auth/google/route");
    const res = await GET(req("http://evil.example.net/api/auth/google", { method: "GET", headers: { host: "evil.example.net" } }));
    const loc = new URL(res.headers.get("location"));
    assert.equal(loc.searchParams.get("redirect_uri"), "https://shop.example.com/api/auth/callback/google");
  } finally {
    for (const k of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "NEXT_PUBLIC_APP_URL"]) {
      if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
    }
  }
});

test("L7 cron worker: secret only via header (not ?secret=), compared safely", async () => {
  const saved = process.env.CRON_SECRET;
  const restore = quiet();
  try {
    process.env.CRON_SECRET = "cron-secret-l7";
    const { GET } = require("@/app/api/cron/whatsapp/route");
    assert.equal((await call(GET, req("/api/cron/whatsapp?secret=cron-secret-l7", { method: "GET" }))).status, 403);
    assert.equal((await call(GET, req("/api/cron/whatsapp", { method: "GET", headers: { "x-cron-secret": "cron-secret-l7x" } }))).status, 403);
    assert.equal((await call(GET, req("/api/cron/whatsapp", { method: "GET", headers: { "x-cron-secret": "cron-secret-l7" } }))).status, 200);
    assert.equal((await call(GET, req("/api/cron/whatsapp", { method: "GET", headers: { authorization: "Bearer cron-secret-l7" } }))).status, 200);
  } finally {
    if (saved === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = saved;
    restore();
  }
});

test("L10 settings: codEnabled 'false' (string) does not switch COD on", async () => {
  assert.equal(sanitizeSettingsUpdate({ codEnabled: "false" }).codEnabled, false);
  assert.equal(sanitizeSettingsUpdate({ codEnabled: 1 }).codEnabled, false);
  assert.equal(sanitizeSettingsUpdate({ codEnabled: true }).codEnabled, true);
});

test("L12 db-setup uses the same SSL rule as the app", async () => {
  const { sslFor } = await import("../scripts/db-setup.mjs");
  const { sslConfigFor } = require("@/lib/db");
  const cases = [
    ["postgresql://u@localhost/x", {}],
    ["postgresql://u@db.abc.supabase.co/x", {}],
    ["postgresql://u@aws-0.pooler.supabase.com/x", {}],
    ["postgresql://u@host/x", { DB_SSL: "true" }],
    ["postgresql://u@host/x", { DB_SSL: "require" }],
    ["postgresql://u@host/x", { VERCEL: "1" }],
  ];
  for (const [url, env] of cases) assert.deepEqual(sslFor(url, env), sslConfigFor(url, env), `${url} ${JSON.stringify(env)}`);
});

test("password reset signs out existing customer sessions", async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const me = require("@/app/api/customers/me/route");
    const { bumpCustomerSessionVersion } = require("@/lib/customers-store");
    const s = await call(customers.POST, req("/api/customers", { body: { name: "R", email: "reset.sv@example.com", password: "secret123" } }));
    const cookies = custCookie(s.res);
    assert.equal((await call(me.GET, req("/api/customers/me", { method: "GET", cookies }))).status, 200);
    await bumpCustomerSessionVersion(s.json.customer.id); // what /api/customers/reset does after a reset
    assert.equal((await call(me.GET, req("/api/customers/me", { method: "GET", cookies }))).status, 401);
  } finally {
    restore();
  }
});

test("COD: idempotencyKey replays return the first order (200, duplicate) and open unpaid COD orders are capped at 3 per phone", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(50);
    const { POST } = require("@/app/api/orders/route");
    const key = crypto.randomUUID();
    const body = (phone, email, extra = {}) => ({ customer: customer({ phone, email }), items: [{ id: WILD, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery", ...extra });
    const first = await call(POST, req("/api/orders", { body: body("9844400001", "cod1@example.com", { idempotencyKey: key }) }));
    assert.equal(first.status, 201, JSON.stringify(first.json));
    const again = await call(POST, req("/api/orders", { body: body("9844400001", "cod1@example.com", { idempotencyKey: key }) }));
    assert.equal(again.status, 200);
    assert.equal(again.json.duplicate, true);
    assert.equal(again.json.order.id, first.json.order.id);
    assert.equal(await wildStock(), 49, "replay took stock again");
    assert.equal((await call(POST, req("/api/orders", { body: body("9844400001", "cod1@example.com", { idempotencyKey: "bad key!" }) }))).json.code, "invalid_idempotency_key");

    for (let i = 0; i < 2; i++) {
      const r = await call(POST, req("/api/orders", { body: body("9844400001", "cod1@example.com", { idempotencyKey: crypto.randomUUID() }) }));
      assert.equal(r.status, 201, JSON.stringify(r.json));
    }
    const fourth = await call(POST, req("/api/orders", { body: body("9844400001", "cod1@example.com", { idempotencyKey: crypto.randomUUID() }) }));
    assert.equal(fourth.status, 429, JSON.stringify(fourth.json));
    assert.equal(fourth.json.code, "cod_open_limit");
  } finally {
    restore();
  }
});

test("BH-10/11 state: unknown state is 400 invalid_state at checkout; known state is accepted case-insensitively", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(20);
    const { POST } = require("@/app/api/orders/route");
    const mk = (state) => ({ customer: customer({ phone: "9855500001", email: "st@example.com", state }), items: [{ id: WILD, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery", idempotencyKey: crypto.randomUUID() });
    const bad = await call(POST, req("/api/orders", { body: mk("Atlantis") }));
    assert.equal(bad.status, 400);
    assert.equal(bad.json.code, "invalid_state");
    const good = await call(POST, req("/api/orders", { body: mk("  tamil nadu ") }));
    assert.equal(good.status, 201, JSON.stringify(good.json));
    assert.equal(good.json.order.customer.state, "Tamil Nadu");
  } finally {
    restore();
  }
});
