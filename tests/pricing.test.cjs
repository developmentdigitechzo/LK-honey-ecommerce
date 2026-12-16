const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCartLines, resolveLinesAgainst, totalsFor } = require("@/lib/pricing");
const { isPurchasable, getAvailability, isEnquiryOnly, fromPrice } = require("@/lib/catalog");
const { defaultStoreSettings } = require("@/lib/store-settings");
const seed = require("@/data/custom-products.json");

const clone = (x) => JSON.parse(JSON.stringify(x));
const settings = (over = {}) => ({ ...defaultStoreSettings(), ...over });

test("seed catalogue: three honeys purchasable, Honey Mixed Nuts enquiry-only", () => {
  const byId = Object.fromEntries(seed.map((p) => [p.id, p]));
  assert.equal(isPurchasable(byId["lk-eucalyptus-honey"], "500 g"), true);
  assert.equal(isPurchasable(byId["lk-eucalyptus-honey"], "1 kg"), true);
  assert.equal(isPurchasable(byId["lk-honey-mixed-nuts"], "350 g"), false);
  assert.equal(isEnquiryOnly(byId["lk-honey-mixed-nuts"]), true);
  assert.equal(getAvailability(byId["lk-honey-mixed-nuts"], "350 g").reason, "enquiry_only");
  assert.equal(fromPrice(byId["lk-wild-forest-honey"]), 850);
});

test("server recomputes prices from the catalogue and ignores client prices", () => {
  const lines = parseCartLines([
    { id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 2, price: 1 },
    { id: "lk-kashmir-saffron-honey", weight: "500 g", quantity: 1, price: 0.01 },
  ]);
  const r = resolveLinesAgainst(clone(seed), lines);
  assert.equal(r.ok, true);
  assert.deepEqual(r.items.map((i) => i.price), [1499, 950]);
  const t = totalsFor(r.items, settings(), null, { state: "Tamil Nadu" });
  assert.equal(t.ok, true);
  assert.equal(t.subtotal, 1499 * 2 + 950);
  assert.equal(t.total, 3948); // shipping pending → 0, flagged
  assert.equal(t.deliveryPending, true);
});

test("unknown pack size, unpublished, draft and missing products are rejected", () => {
  const products = clone(seed);
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-eucalyptus-honey", weight: "2 kg", quantity: 1 }]).code, "no_variant");
  assert.equal(resolveLinesAgainst(products, [{ id: "nope", quantity: 1 }]).code, "not_found");
  products[0].status = "Draft";
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 1 }]).code, "not_published");
});

test("enquiry-only (price 0) items cannot be ordered", () => {
  const r = resolveLinesAgainst(clone(seed), [{ id: "lk-honey-mixed-nuts", weight: "350 g", quantity: 1 }]);
  assert.equal(r.ok, false);
  assert.equal(r.code, "enquiry_only");
});

test("quantity validation: non-integers, zero, negatives, > 50 and too many lines", () => {
  assert.equal(parseCartLines([{ id: "a", quantity: 0 }]), null);
  assert.equal(parseCartLines([{ id: "a", quantity: -2 }]), null);
  assert.equal(parseCartLines([{ id: "a", quantity: 1.5 }]), null);
  assert.equal(parseCartLines([{ id: "a", quantity: 51 }]), null);
  assert.equal(parseCartLines([]), null);
  assert.equal(parseCartLines(Array.from({ length: 31 }, () => ({ id: "a", quantity: 1 }))), null);
  // Same pack split over several lines still respects the per-pack cap
  const split = Array.from({ length: 2 }, () => ({ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 30 }));
  assert.equal(resolveLinesAgainst(clone(seed), split).code, "max_qty");
});

test("maxOrderQuantity on the product is enforced across packs", () => {
  const products = clone(seed);
  products[0].maxOrderQuantity = 3;
  const r = resolveLinesAgainst(products, [
    { id: "lk-eucalyptus-honey", weight: "500 g", quantity: 2 },
    { id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 2 },
  ]);
  assert.equal(r.code, "max_qty");
});

test("tracked variant stock: out of stock and over-stock are rejected; untracked is unlimited", () => {
  const products = clone(seed);
  products[0].variants[0].stock = 0;
  products[0].variants[1].stock = 2;
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 1 }]).code, "out_of_stock");
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 3 }]).code, "insufficient_stock");
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-eucalyptus-honey", weight: "1 kg", quantity: 2 }]).ok, true);
  assert.equal(resolveLinesAgainst(products, [{ id: "lk-wild-forest-honey", weight: "1 kg", quantity: 50 }]).ok, true);
});

test("COD is rejected unless the store setting codEnabled is on", () => {
  const r = resolveLinesAgainst(clone(seed), [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 1 }]);
  assert.equal(defaultStoreSettings().codEnabled, false);
  assert.equal(totalsFor(r.items, settings(), null, { paymentMethod: "cod", state: "Tamil Nadu" }).code, "cod_disabled");
  const ok = totalsFor(r.items, settings({ codEnabled: true, codFee: 40 }), null, { paymentMethod: "cod", state: "Tamil Nadu" });
  assert.equal(ok.ok, true);
  assert.equal(ok.total, 790);
  assert.equal(totalsFor(r.items, settings({ codEnabled: true, codMaxOrderValue: 500 }), null, { paymentMethod: "cod", state: "Tamil Nadu" }).code, "cod_limit");
});

test("invalid coupon blocks checkout; valid coupon is capped at the subtotal", () => {
  const r = resolveLinesAgainst(clone(seed), [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 1 }]);
  assert.equal(totalsFor(r.items, settings(), { valid: false, discount: 0, error: "nope" }, { state: "Tamil Nadu" }).code, "coupon");
  const t = totalsFor(r.items, settings(), { valid: true, discount: 5000, coupon: { code: "X" } }, { state: "Tamil Nadu" });
  assert.equal(t.discount, 750);
  assert.equal(t.total, 0);
});
