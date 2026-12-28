const test = require("node:test");
const assert = require("node:assert/strict");
const { matchesSearch } = require("@/lib/catalog");
const seed = require("@/data/custom-products.json");

const hits = (q) => seed.filter((p) => matchesSearch(p, q)).map((p) => p.slug).sort();

test("pack sizes match with or without the space", () => {
  assert.deepEqual(hits("1kg"), hits("1 kg"));
  assert.equal(hits("1kg").length, 3);
  // No product code here, so only the pack rule can match it.
  assert.equal(matchesSearch({ name: "Honey", category: "Honey", variants: [{ size: "1 kg" }] }, "1kg"), true);
  assert.deepEqual(hits("500g"), hits("500 g"));
  assert.deepEqual(hits("350g"), ["honey-mixed-nuts"]);
});

test("order emails use the full address from the brand file", () => {
  const { defaultStoreSettings } = require("@/lib/store-settings");
  assert.equal(defaultStoreSettings().storeAddress, require("@/config/brand").fullAddress());
});

test("extra spaces and capitals do not matter; an empty search shows everything", () => {
  assert.deepEqual(hits("  Wild   FOREST "), ["wild-forest-honey"]);
  assert.equal(hits("   ").length, seed.length);
  assert.deepEqual(hits("(.*"), []);
});
