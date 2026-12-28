const { test } = require("node:test");
const assert = require("node:assert/strict");
const { answerQuestion, matchProducts } = require("../src/lib/honey-guide.ts");

const p = (slug, name, price) => ({ id: slug, slug, name, price, weight: "500 g", inStock: price > 0, status: "Published", variants: [{ size: "500 g", price: price || undefined }] });
const products = [p("eucalyptus-honey", "Eucalyptus Honey", 750), p("wild-forest-honey", "Wild Forest Honey", 850), p("kashmir-saffron-honey", "Kashmir Saffron Honey", 950), p("honey-mixed-nuts", "Honey Mixed Nuts", 0)];
const ask = (q) => answerQuestion(q, products);

test("a named honey shows only that honey", () => {
  assert.deepEqual(ask("how much is saffron?").slugs, ["kashmir-saffron-honey"]);
  assert.deepEqual(matchProducts("WILD FOREST", products).map((x) => x.slug), ["wild-forest-honey"]);
});
test("honey mixed nuts is enquiry only and never gets a price card", () => {
  const a = ask("price of mixed nuts");
  assert.equal(a.goal, undefined);
  assert.match(a.text, /enquiry only/);
});
test("health questions are never answered with a claim", () => {
  for (const q of ["is honey good for diabetes", "will it cure cough", "for my baby", "Eucalyptus for cold", "honey for cholesterol", "blood pressure", "sore throat", "wound", "is it healthy for heart patients", "சர்க்கரை நோய்க்கு தேன் நல்லதா", "இருமல் தேன்", "irumal ku honey"]) {
    const a = ask(q);
    assert.match(a.text, /can't give health advice/, q);
    assert.equal(a.goal, undefined, q);
  }
});
test("benefit questions get the general facts, the baby caution and the page", () => {
  for (const q of ["health benefits of saffron honey", "is honey healthy", "தேன் பயன்கள்"]) {
    const a = ask(q);
    assert.equal(a.link.href, "/#benefits", q);
    assert.match(a.text, /baby under 1/, q);
  }
  assert.match(ask("health benefits for diabetes").text, /can't give health advice/);
});
test("benefit copy never claims to treat, prevent or cure", () => {
  const b = require("../src/lib/honey-benefits.ts");
  const copy = JSON.stringify([b.HONEY_BENEFITS, b.HIBISCUS_BENEFIT]);
  assert.doesNotMatch(copy, /cure|treat|prevent|heal|immun|disease|blood|cholesterol|weight|cough/i);
  assert.match(b.HONEY_CAUTION, /under 1 year/);
  assert.match(b.HONEY_CAUTION, /diabetes/);
});
test("hibiscus is enquiry only until it is in the store", () => {
  for (const q of ["hibiscus honey price", "செம்பருத்தி தேன்"]) {
    const a = ask(q);
    assert.match(a.text, /enquiry only/, q);
    assert.equal(a.goal, undefined, q);
  }
});
test("words are matched whole: 'this' is not 'hi', 'shipping' is delivery", () => {
  assert.doesNotMatch(ask("this").text, /Vanakkam/);
  assert.match(ask("hi").text, /Vanakkam/);
  assert.equal(ask("shipping charge?").link.href, "/shipping-policy");
  assert.equal(ask("where is my order").link.href, "/track-order");
});
test("no answer states a price in prose", () => {
  for (const q of ["price", "saffron", "gift", "family pack", "விலை", "தேன்", "nuts", "xyz", ""]) assert.doesNotMatch(ask(q).text, /₹|\d{3}/, q);
});
test("tamil price and honey words work, unknown text says so", () => {
  assert.equal(ask("விலை என்ன").goal, "compare");
  assert.equal(ask("தேன்").goal, "try");
  assert.match(ask("asdf qwerty").text, /not sure/);
});
test("regex characters and long input do not break it", () => {
  assert.doesNotThrow(() => ask("(((*+?[ \\ " + "a".repeat(5000)));
});
