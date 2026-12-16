/**
 * Bug hunt: server-side pricing, shipping and coupons.
 * Regression guards: each BH-* test reproduced a bug found in the bug hunt and passes since the fix.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveLinesAgainst, totalsFor, priceCart } = require("@/lib/pricing");
const { defaultStoreSettings, updateStoreSettingsInDb } = require("@/lib/store-settings");
const { evaluateCoupon, addCouponToDb, redeemCoupon, validateCouponInDb } = require("@/lib/coupons-store");
const seed = require("@/data/custom-products.json");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const EUC = "lk-eucalyptus-honey";

test("BH-10 shipping: omitting `state` dodges the out-of-state fee (flat mode)", () => {
  const settings = { ...defaultStoreSettings(), shippingMode: "flat", flatFee: 60, homeState: "Tamil Nadu", otherStatesFee: 150 };
  const r = resolveLinesAgainst(seed, [{ id: EUC, quantity: 1, weight: "500 g" }]);
  assert.equal(r.ok, true);
  const delhi = totalsFor(r.items, settings, null, { state: "Delhi" });
  const none = totalsFor(r.items, settings, null, {}); // create-order allows a customer without state
  assert.equal(delhi.deliveryCharge, 150);
  assert.ok(!none.ok || none.deliveryCharge === 150, `no state -> charged home fee ₹${none.deliveryCharge} instead of being rejected`);
});

test("BH-11 shipping: omitting `state` bypasses serviceableStates (order accepted for a non-served area)", () => {
  const settings = { ...defaultStoreSettings(), shippingMode: "flat", flatFee: 60, serviceableStates: ["Tamil Nadu"] };
  const r = resolveLinesAgainst(seed, [{ id: EUC, quantity: 1, weight: "500 g" }]);
  assert.equal(totalsFor(r.items, settings, null, { state: "Kerala" }).ok, false);
  const none = totalsFor(r.items, settings, null, {});
  assert.equal(none.ok, false, "with a serviceable-state list, a missing state must not be treated as serviceable");
});

test("BH-12 pricing: product-level quantity tier price is applied to the 1 kg pack (mixing packs buys 1 kg at the 500 g tier)", () => {
  const products = seed.map((p) => (p.id === EUC ? { ...p, priceTiers: [{ minQty: 3, price: 700 }] } : p));
  // 2 x 500 g + 1 x 1 kg = 3 units of the product -> tier ₹700 intended for the ₹750 pack
  const r = resolveLinesAgainst(products, [
    { id: EUC, quantity: 2, weight: "500 g" },
    { id: EUC, quantity: 1, weight: "1 kg" },
  ]);
  assert.equal(r.ok, true);
  const kg = r.items.find((i) => i.weight === "1 kg");
  assert.equal(kg.price, 1499, `1 kg pack priced at ₹${kg.price} (list price ₹1499)`);
});

test("BH-13 coupons: a date-only expiry ('YYYY-MM-DD') dies at 05:30 IST on that day instead of end of day IST", () => {
  const realNow = Date.now;
  try {
    // 16 Dec 2026, 10:00 IST (04:30 UTC) – the coupon "valid until 16 Dec" must still work
    Date.now = () => Date.parse("2026-12-16T04:30:00Z");
    const c = { id: "x", code: "DEC16", discountType: "fixed", discountValue: 50, status: "Active", createdAt: 0, expiresAt: "2026-12-16" };
    const r = evaluateCoupon(c, 1000);
    assert.equal(r.valid, true, r.error);
  } finally {
    Date.now = realNow;
  }
});

test("BH-14 coupons: perCustomerLimit is bypassed by reusing the same email with a different phone", async () => {
  assert.equal((await addCouponToDb({ code: "ONEPER", discountType: "fixed", discountValue: 50, perCustomerLimit: 1 })).success, true);
  assert.deepEqual(await redeemCoupon("ONEPER", "LK-A", { phone: "9000000011", email: "same@example.com" }), { ok: true });
  const again = await validateCouponInDb("ONEPER", 1000, [], { phone: "9000000022", email: "SAME@example.com" });
  assert.equal(again.valid, false, "same customer (same email) used it already");
  const redeem = await redeemCoupon("ONEPER", "LK-B", { phone: "9000000022", email: "same@example.com" });
  assert.equal(redeem.ok, false, "redeem must also refuse the second use by the same email");
});

test("BH-15 coupons: a cancelled order keeps consuming the coupon's usage limit", async () => {
  // usageLimit 1; order paid with it, then cancelled by admin -> the coupon stays dead for everyone.
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    assert.equal((await addCouponToDb({ code: "SOLO", discountType: "fixed", discountValue: 50, usageLimit: 1 })).success, true);
    const orders = require("@/app/api/orders/route");
    const placed = await call(orders.POST, req("/api/orders", { body: { customer: customer({ phone: "9000000033", email: "c1@example.com" }), items: [{ id: EUC, quantity: 1, weight: "500 g" }], couponCode: "SOLO", paymentMethod: "Cash on Delivery" } }));
    assert.equal(placed.status, 201, JSON.stringify(placed.json));
    const session = require("@/lib/session");
    const admin = session.createToken("admin", "owner@example.com", "owner@example.com", { adminRole: "super_admin" });
    const cancel = await call(orders.PUT, req("/api/orders", { method: "PUT", body: { id: placed.json.order.id, status: "Cancelled" }, cookies: { [session.ADMIN_COOKIE]: admin } }));
    assert.equal(cancel.status, 200, JSON.stringify(cancel.json));
    const after = await validateCouponInDb("SOLO", 1000, [], { phone: "9000000044" });
    assert.equal(after.valid, true, `after cancelling the only order that used it: ${after.error}`);
  } finally {
    restore();
  }
});

test("BH-16 pricing: quantity `true` / [2] are accepted as numbers", () => {
  const { parseCartLines } = require("@/lib/pricing");
  assert.equal(parseCartLines([{ id: EUC, quantity: true }]), null, "boolean quantity accepted as 1");
  assert.equal(parseCartLines([{ id: EUC, quantity: [2] }]), null, "array quantity accepted as 2");
});
