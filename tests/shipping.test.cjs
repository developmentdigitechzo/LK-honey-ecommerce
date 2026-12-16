const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateShipping, DEFAULT_SHIPPING_CONFIG } = require("@/lib/shipping");

const items = [{ id: "a", quantity: 1 }];

test("default config is 'pending': no fee charged, note shown", () => {
  assert.equal(DEFAULT_SHIPPING_CONFIG.shippingMode, "pending");
  const r = calculateShipping(items, "Tamil Nadu", undefined, 750);
  assert.equal(r.fee, 0);
  assert.equal(r.pending, true);
  assert.ok(r.note.length > 0);
});

test("no item-count rules: many units cost the same as one in flat mode", () => {
  const cfg = { shippingMode: "flat", flatFee: 60 };
  assert.equal(calculateShipping([{ id: "a", quantity: 1 }], "Tamil Nadu", cfg, 750).fee, 60);
  assert.equal(calculateShipping([{ id: "a", quantity: 12 }], "Tamil Nadu", cfg, 9000).fee, 60);
});

test("flat fee with other-states fee and free-above threshold", () => {
  const cfg = { shippingMode: "flat", flatFee: 50, otherStatesFee: 90, homeState: "Tamil Nadu", freeShippingAbove: 1500 };
  assert.equal(calculateShipping(items, "Tamil Nadu", cfg, 750).fee, 50);
  assert.equal(calculateShipping(items, "Kerala", cfg, 750).fee, 90);
  const free = calculateShipping(items, "Kerala", cfg, 1500);
  assert.equal(free.fee, 0);
  assert.equal(free.isFree, true);
  assert.equal(calculateShipping(items, "Kerala", cfg, 1000).freeShippingRemaining, 500);
});

test("tiers by subtotal", () => {
  const cfg = { shippingMode: "tiers", shippingTiers: [{ minSubtotal: 0, fee: 80 }, { minSubtotal: 1000, fee: 40 }, { minSubtotal: 2500, fee: 0 }] };
  assert.equal(calculateShipping(items, "", cfg, 750).fee, 80);
  assert.equal(calculateShipping(items, "", cfg, 1200).fee, 40);
  assert.equal(calculateShipping(items, "", cfg, 3000).fee, 0);
});

test("serviceable states list blocks other states", () => {
  const cfg = { shippingMode: "flat", flatFee: 50, serviceableStates: ["Tamil Nadu"] };
  assert.equal(calculateShipping(items, "Kerala", cfg, 750).serviceable, false);
  assert.equal(calculateShipping(items, "tamil nadu", cfg, 750).serviceable, true);
});

test("free mode and empty cart", () => {
  assert.equal(calculateShipping(items, "", { shippingMode: "free" }, 750).isFree, true);
  assert.equal(calculateShipping([], "", { shippingMode: "flat", flatFee: 50 }, 0).fee, 0);
});
