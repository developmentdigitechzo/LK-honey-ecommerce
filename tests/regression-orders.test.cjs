/**
 * Bug hunt: order placement, double submit, stock, cancellation, JSON-store robustness.
 * Regression guards: each BH-* test reproduced a bug found in the bug hunt and passes since the fix.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const session = require("@/lib/session");
const { updateStoreSettingsInDb } = require("@/lib/store-settings");
const { updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
const { getOrdersFromDb, insertOrderOnce } = require("@/lib/orders-store");

const WILD = "lk-wild-forest-honey";
const setWildStock = (n) =>
  updateProductInDb(WILD, { variants: [{ size: "500 g", price: 850, sku: "LK-WIL-500", stock: n }, { size: "1 kg", price: 1700, sku: "LK-WIL-1KG" }] });
const wildStock = async () => (await getProductByIdFromDb(WILD)).variants[0].stock;
const adminCookie = () => ({ [session.ADMIN_COOKIE]: session.createToken("admin", "owner@example.com", "owner@example.com", { adminRole: "super_admin" }) });

test("BH-30 double submit: the same COD checkout posted twice (double click) creates two orders and takes stock twice", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(10);
    const { POST } = require("@/app/api/orders/route");
    const body = { customer: customer({ phone: "9000000030", email: "dbl30@example.com" }), items: [{ id: WILD, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery" };
    const [a, b] = await Promise.all([call(POST, req("/api/orders", { body })), call(POST, req("/api/orders", { body }))]);
    const mine = (await getOrdersFromDb()).filter((o) => o.customer.email === "dbl30@example.com");
    assert.equal(mine.length, 1, `statuses ${a.status}/${b.status}; ${mine.length} orders created, stock now ${await wildStock()}`);
  } finally {
    restore();
  }
});

test("BH-31 last unit: two concurrent COD orders for the last unit are BOTH accepted (second is only flagged 'needs review')", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(1);
    const { POST } = require("@/app/api/orders/route");
    const mk = (n) => ({ customer: customer({ phone: `90000003${n}0`, email: `last${n}@example.com` }), items: [{ id: WILD, quantity: 1, weight: "500 g" }], paymentMethod: "Cash on Delivery" });
    const rs = await Promise.all([call(POST, req("/api/orders", { body: mk(1) })), call(POST, req("/api/orders", { body: mk(2) }))]);
    const accepted = rs.filter((r) => r.status === 201);
    assert.equal(accepted.length, 1, `COD (nothing paid yet) must refuse the oversold order; got ${rs.map((r) => r.status)} and stock ${await wildStock()}`);
  } finally {
    restore();
  }
});

test("BH-32 cancel after the admin clears 'needs review' restocks units that were never taken", async () => {
  const restore = quiet();
  try {
    await setWildStock(0);
    const { createOrderFromPriced } = require("@/lib/order-service");
    const priced = {
      ok: true,
      items: [{ id: WILD, name: "Wild Forest Honey", weight: "500 g", price: 850, image: "", quantity: 1, lineTotal: 850, categorySlug: "honey" }],
      subtotal: 850, deliveryCharge: 0, discount: 0, total: 850,
    };
    const { order } = await createOrderFromPriced({ customer: customer({ email: "rs32@example.com" }), priced, paymentMethod: "UPI", paymentStatus: "Paid" });
    assert.match(order.reviewReason || "", /Stock was NOT reduced/);
    const { PUT } = require("@/app/api/orders/route");
    assert.equal((await call(PUT, req("/api/orders", { method: "PUT", body: { id: order.id, needsReview: false }, cookies: adminCookie() }))).status, 200);
    assert.equal((await call(PUT, req("/api/orders", { method: "PUT", body: { id: order.id, status: "Cancelled" }, cookies: adminCookie() }))).status, 200);
    assert.equal(await wildStock(), 0, "phantom stock created by the cancel");
  } finally {
    restore();
  }
});

test("BH-33 JSON store: a corrupted custom-orders.json is silently treated as empty and overwritten by the next order", async () => {
  const restore = quiet();
  try {
    const f = path.join(process.env.LK_DATA_DIR, "custom-orders.json");
    const original = '[{"id":"LK-OLD-1","customer":{"fullName":"Old"},"items":[],"totalAmount":1}'; // truncated write (missing "]")
    fs.writeFileSync(f, original);
    await insertOrderOnce({
      customer: customer({ email: "c33@example.com" }), items: [], subtotal: 1, deliveryCharge: 0, discount: 0, totalAmount: 1,
      paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed",
    }).catch(() => {});
    assert.ok(fs.readFileSync(f, "utf8").includes("LK-OLD-1"), "existing order history was destroyed");
  } finally {
    // the store now refuses to read a corrupted file; reset it so later tests start clean
    fs.writeFileSync(path.join(process.env.LK_DATA_DIR, "custom-orders.json"), "[]");
    restore();
  }
});

test("BH-34 JSON kv store: a corrupted coupon_redemptions file resets every coupon's usage (limit bypass) and is overwritten", async () => {
  const restore = quiet();
  try {
    const { addCouponToDb, redeemCoupon } = require("@/lib/coupons-store");
    assert.equal((await addCouponToDb({ code: "ONCE34", discountType: "fixed", discountValue: 10, usageLimit: 1 })).success, true);
    assert.equal((await redeemCoupon("ONCE34", "LK-34-A", { phone: "9000000341" })).ok, true);
    const f = path.join(process.env.LK_DATA_DIR, "kv", "coupon_redemptions.json");
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").slice(0, -3)); // torn write
    const second = await redeemCoupon("ONCE34", "LK-34-B", { phone: "9000000342" }).catch((e) => ({ ok: false, error: e.message }));
    assert.equal(second.ok, false, "usage limit 1 was used a second time after the file got corrupted");
  } finally {
    fs.writeFileSync(path.join(process.env.LK_DATA_DIR, "kv", "coupon_redemptions.json"), "{}");
    restore();
  }
});

test("BH-35 status flow: an order can be moved backwards (Shipped -> Packed, Processing -> Placed)", async () => {
  const restore = quiet();
  try {
    const { order } = await insertOrderOnce({
      customer: customer({ email: "c35@example.com" }), items: [], subtotal: 1, deliveryCharge: 0, discount: 0, totalAmount: 1,
      paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Shipped",
    });
    const { PUT } = require("@/app/api/orders/route");
    const r = await call(PUT, req("/api/orders", { method: "PUT", body: { id: order.id, status: "Packed" }, cookies: adminCookie() }));
    assert.equal(r.status, 409, "Shipped -> Packed was accepted");
  } finally {
    restore();
  }
});
