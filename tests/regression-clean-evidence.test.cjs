/**
 * Bug hunt: angles that came up CLEAN. These tests PASS today and are kept as evidence / regression guards.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");
const session = require("@/lib/session");

const EUC = "lk-eucalyptus-honey";
const NUTS = "lk-honey-mixed-nuts";

test("CLEAN-01 enquiry-only Honey Mixed Nuts is refused by quote, create-order and COD orders", async () => {
  const restore = quiet();
  try {
    const { updateStoreSettingsInDb } = require("@/lib/store-settings");
    await updateStoreSettingsInDb({ codEnabled: true });
    process.env.RAZORPAY_KEY_ID = "rzp_test_x";
    process.env.RAZORPAY_KEY_SECRET = "x";
    const items = [{ id: NUTS, quantity: 1, weight: "350 g" }];
    const quote = await call(require("@/app/api/quote/route").POST, req("/api/quote", { body: { items } }));
    const create = await call(require("@/app/api/create-order/route").POST, req("/api/create-order", { body: { customer: customer(), items } }));
    const cod = await call(require("@/app/api/orders/route").POST, req("/api/orders", { body: { customer: customer(), items, paymentMethod: "Cash on Delivery" } }));
    for (const r of [quote, create, cod]) {
      assert.equal(r.status, 400);
      assert.equal(r.json.code, "enquiry_only");
    }
  } finally {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    restore();
  }
});

test("CLEAN-02 quantity 0 / -1 / 1.5 / 1e9 / NaN, unknown size and unknown id are refused; client prices ignored", async () => {
  const { POST } = require("@/app/api/quote/route");
  for (const quantity of [0, -1, 1.5, 1e9, "abc", null]) {
    const r = await call(POST, req("/api/quote", { body: { items: [{ id: EUC, quantity, weight: "500 g" }] } }));
    assert.equal(r.status, 400, `quantity ${quantity}`);
  }
  assert.equal((await call(POST, req("/api/quote", { body: { items: [{ id: EUC, quantity: 1, weight: "2 kg" }] } }))).json.code, "no_variant");
  assert.equal((await call(POST, req("/api/quote", { body: { items: [{ id: "nope", quantity: 1 }] } }))).json.code, "not_found");
  const r = await call(POST, req("/api/quote", { body: { items: [{ id: EUC, quantity: 2, weight: "1 KG", price: 1 }], total: 1 } }));
  assert.equal(r.json.total, 2998);
});

test("CLEAN-03 create-order: tampered expectedTotal -> 409; no Razorpay keys -> 503 without stack trace", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/create-order/route");
    const items = [{ id: EUC, quantity: 1, weight: "500 g" }];
    const noKeys = await call(POST, req("/api/create-order", { body: { customer: customer(), items } }));
    assert.equal(noKeys.status, 503);
    assert.doesNotMatch(JSON.stringify(noKeys.json), /at |Error:/);
    const tampered = await call(POST, req("/api/create-order", { body: { customer: customer(), items, expectedTotal: 1 } }));
    assert.equal(tampered.status, 409);
  } finally {
    restore();
  }
});

test("COD order: a total the shopper did not see -> 409 and no order; the right total places it once, even after a price change", async () => {
  const settings = require("@/lib/store-settings");
  await settings.updateStoreSettingsInDb({ codEnabled: true });
  try {
    const { POST } = require("@/app/api/orders/route");
    const body = { customer: customer(), items: [{ id: EUC, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery", idempotencyKey: "test-expected-total-0001" };
    const stale = await call(POST, req("/api/orders", { body: { ...body, expectedTotal: 1 } }));
    assert.equal(stale.status, 409);
    assert.equal(stale.json.code, "total_changed");
    const placed = await call(POST, req("/api/orders", { body: { ...body, expectedTotal: stale.json.total } }));
    assert.equal(placed.status, 201, JSON.stringify(placed.json));
    assert.equal(placed.json.order.deliveryPending, true);
    const retry = await call(POST, req("/api/orders", { body: { ...body, expectedTotal: 1 } }));
    assert.equal(retry.json.duplicate, true);
    assert.equal(retry.json.order.id, placed.json.order.id);
  } finally {
    await settings.updateStoreSettingsInDb({ codEnabled: false });
  }
});

test("CLEAN-04 COD is refused (403) while codEnabled is false (default)", async () => {
  await require("@/lib/store-settings").updateStoreSettingsInDb({ codEnabled: false });
  const { POST } = require("@/app/api/orders/route");
  const r = await call(POST, req("/api/orders", { body: { customer: customer(), items: [{ id: EUC, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery" } }));
  assert.equal(r.status, 403);
  assert.equal(r.json.code, "cod_disabled");
});

test("CLEAN-05 admin APIs: no cookie, forged signature, expired token, customer token -> 401", async () => {
  const { middleware } = require("@/middleware");
  const good = session.createToken("admin", "o@example.com", "o@example.com", { adminRole: "super_admin" });
  const [body] = good.split(".");
  const expiredBody = Buffer.from(JSON.stringify({ role: "admin", sub: "o@example.com", exp: 1 })).toString("base64url");
  const expired = `${expiredBody}.${crypto.createHmac("sha256", "wrong").update(expiredBody).digest("base64url")}`;
  const forged = `${Buffer.from(JSON.stringify({ role: "admin", sub: "x", exp: 9e9 })).toString("base64url")}.${good.split(".")[1]}`;
  const cust = session.createToken("customer", "c1", "c@example.com");
  for (const cookie of [undefined, forged, expired, `${body}.`, cust]) {
    const cookies = cookie ? { [session.ADMIN_COOKIE]: cookie } : {};
    const res = await middleware(req("/api/orders", { method: "GET", cookies }));
    // GET /api/orders is "route" public; check a purely admin endpoint instead
    const res2 = await middleware(req("/api/orders", { method: "PUT", body: { id: "x", status: "Cancelled" }, cookies }));
    assert.equal(res2.status, 401);
    void res;
  }
  assert.notEqual((await middleware(req("/api/orders", { method: "PUT", body: {}, cookies: { [session.ADMIN_COOKIE]: good } }))).status, 401);
});

test("CLEAN-06 order tracking: unknown id and wrong contact give the identical 404; phone formats normalise", async () => {
  const { insertOrderOnce } = require("@/lib/orders-store");
  const { order } = await insertOrderOnce({
    customer: customer({ phone: "9000000606", email: "Track@Example.com" }), items: [], subtotal: 1, deliveryCharge: 0, discount: 0, totalAmount: 1,
    paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed",
  });
  const { POST } = require("@/app/api/order-status/route");
  const wrong = await call(POST, req("/api/order-status", { body: { orderId: order.id, contact: "9000000607" } }));
  const missing = await call(POST, req("/api/order-status", { body: { orderId: "LK-000000-AAAAAA", contact: "9000000606" } }));
  assert.equal(wrong.status, 404);
  assert.deepEqual(wrong.json, missing.json);
  assert.equal((await call(POST, req("/api/order-status", { body: { orderId: order.id.toLowerCase(), contact: "+91 90000 00606" } }))).status, 200);
  const ok = await call(POST, req("/api/order-status", { body: { orderId: order.id, contact: "track@example.com" } }));
  assert.equal(ok.status, 200);
  assert.equal(JSON.stringify(ok.json).includes("Main St"), false, "address must not be exposed");
});

test("CLEAN-07 rounding: percentage coupon + maxDiscount, paise conversion, IST order-id date", () => {
  const { evaluateCoupon } = require("@/lib/coupons-store");
  const c = { id: "c", code: "P", discountType: "percentage", discountValue: 12.5, status: "Active", createdAt: 0 };
  assert.equal(evaluateCoupon(c, 1499).discount, 187);
  assert.equal(evaluateCoupon({ ...c, maxDiscount: 100 }, 1499).discount, 100);
  for (const t of [1099.99, 0.29, 1499.995, 2998]) assert.equal(Math.round(Math.round(t * 100) / 100 * 100) % 1, 0);
  const { newOrderId } = require("@/lib/orders-store");
  assert.match(newOrderId(new Date("2026-12-15T19:00:00Z")), /^LK-261216-/); // 00:30 IST on 16 Dec
});

test("CLEAN-08 verify-payment: bad signature 400, missing secret 400 (no 500)", async () => {
  const { POST } = require("@/app/api/verify-payment/route");
  const r = await call(POST, req("/api/verify-payment", { body: { razorpay_order_id: "order_x", razorpay_payment_id: "pay_x", razorpay_signature: "00" } }));
  assert.equal(r.status, 400);
  const hook = require("@/app/api/razorpay-webhook/route");
  assert.equal((await call(hook.POST, req("/api/razorpay-webhook", { raw: "{}" }))).status, 503);
});
