const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateCoupon, customerKey, validateCouponInput, addCouponToDb, validateCouponInDb, redeemCoupon, getCouponByCode } = require("@/lib/coupons-store");

const base = { id: "c1", code: "HONEY10", discountType: "percentage", discountValue: 10, status: "Active", createdAt: 0 };

test("percentage, fixed, max discount and minimum order", () => {
  assert.equal(evaluateCoupon(base, 1000).discount, 100);
  assert.equal(evaluateCoupon({ ...base, maxDiscount: 50 }, 1000).discount, 50);
  assert.equal(evaluateCoupon({ ...base, discountType: "fixed", discountValue: 200 }, 150).discount, 150);
  const r = evaluateCoupon({ ...base, minOrderValue: 1000 }, 999);
  assert.equal(r.valid, false);
  assert.match(r.error, /minimum order/);
});

test("inactive, expired and category-scoped coupons", () => {
  assert.equal(evaluateCoupon({ ...base, status: "Inactive" }, 1000).valid, false);
  assert.equal(evaluateCoupon({ ...base, expiresAt: "2000-01-01T00:00:00Z" }, 1000).valid, false);
  const scoped = { ...base, applicableCategories: ["honey"] };
  assert.equal(evaluateCoupon(scoped, 1000, [{ categorySlug: "honey-mixed-nuts", lineTotal: 1000 }]).valid, false);
  assert.equal(evaluateCoupon(scoped, 1500, [{ categorySlug: "honey", lineTotal: 500 }, { categorySlug: "x", lineTotal: 1000 }]).discount, 50);
});

test("usage limits: total and per customer", () => {
  assert.equal(evaluateCoupon({ ...base, usageLimit: 2 }, 1000, [], { total: 2, byCustomer: 0 }).valid, false);
  assert.equal(evaluateCoupon({ ...base, perCustomerLimit: 1 }, 1000, [], { total: 5, byCustomer: 1 }).valid, false);
  assert.equal(evaluateCoupon({ ...base, usageLimit: 3, perCustomerLimit: 1 }, 1000, [], { total: 2, byCustomer: 0 }).valid, true);
});

test("customer key prefers the last 10 phone digits", () => {
  assert.equal(customerKey("+91 90000 00001", "A@B.com"), "p:9000000001");
  assert.equal(customerKey("", " A@B.com "), "e:a@b.com");
  assert.equal(customerKey(), "");
});

test("admin input validation rejects bad values", () => {
  assert.ok(validateCouponInput({ code: "", discountType: "fixed", discountValue: 10 }));
  assert.ok(validateCouponInput({ code: "X1", discountType: "percentage", discountValue: 150 }));
  assert.equal(validateCouponInput({ code: "HONEY10", discountType: "percentage", discountValue: 10 }), null);
});

test("JSON store: redemption is atomic per order and enforces the per-customer limit", async () => {
  const created = await addCouponToDb({ code: "ONCE", discountType: "fixed", discountValue: 50, perCustomerLimit: 1, usageLimit: 2 });
  assert.equal(created.success, true, created.error);
  const cust = { phone: "9000000001" };
  assert.equal((await validateCouponInDb("once", 500, [], cust)).valid, true);
  assert.deepEqual(await redeemCoupon("ONCE", "LK-1", cust), { ok: true });
  assert.equal((await redeemCoupon("ONCE", "LK-1", cust)).already, true); // same order twice → counted once
  assert.equal((await validateCouponInDb("ONCE", 500, [], cust)).valid, false);
  assert.equal((await redeemCoupon("ONCE", "LK-2", cust)).ok, false);
  assert.equal((await redeemCoupon("ONCE", "LK-3", { phone: "9000000002" })).ok, true);
  assert.equal((await getCouponByCode("ONCE")).usedCount, 2);
  assert.equal((await validateCouponInDb("ONCE", 500, [], { phone: "9000000003" })).valid, false); // total limit hit
});
