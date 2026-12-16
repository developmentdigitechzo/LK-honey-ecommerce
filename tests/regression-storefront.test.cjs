/**
 * Storefront wave: gift note, COD idempotency key, reorder endpoint access rules, bestsellers, product relation fields,
 * pack comparison, "pairs well with", safe links.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const session = require("@/lib/session");
const { updateStoreSettingsInDb } = require("@/lib/store-settings");
const { getOrdersFromDb } = require("@/lib/orders-store");

const WILD = "lk-wild-forest-honey";
const item = { id: WILD, quantity: 1, weight: "500 g" };

async function cod(body) {
  const { POST } = require("@/app/api/orders/route");
  return call(POST, req("/api/orders", { body: { paymentMethod: "Cash on Delivery", items: [item], ...body } }));
}

test("gift note: a valid note is saved on the order notes and never returned in the customer view", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const r = await cod({ customer: customer({ phone: "9000010001", email: "gift1@example.com" }), giftNote: "  Happy   birthday,\nAmma!  " });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    const stored = (await getOrdersFromDb()).find((o) => o.customer.email === "gift1@example.com");
    assert.match(stored.notes, /Gift note: Happy birthday, Amma!/);
    assert.equal(JSON.stringify(r.json).includes("Happy birthday"), false, "customer view must not echo internal notes");
  } finally {
    restore();
  }
});

test("gift note: too long or not text is refused (400) and no order is created", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const before = (await getOrdersFromDb()).length;
    const c = customer({ phone: "9000010002", email: "gift2@example.com" });
    const long = await cod({ customer: c, giftNote: "x".repeat(301) });
    assert.equal(long.status, 400);
    assert.equal(long.json.code, "invalid_gift_note");
    const obj = await cod({ customer: c, giftNote: { a: 1 } });
    assert.equal(obj.status, 400);
    assert.equal((await getOrdersFromDb()).length, before);
  } finally {
    restore();
  }
});

test("gift note: parseGiftNote trims, strips control characters and treats empty as no note", () => {
  const { parseGiftNote, GIFT_NOTE_MAX } = require("@/lib/gift-note");
  assert.deepEqual(parseGiftNote(undefined), { ok: true, note: undefined });
  assert.deepEqual(parseGiftNote("   "), { ok: true, note: undefined });
  assert.deepEqual(parseGiftNote("Hi\u0007 there"), { ok: true, note: "Hi there" });
  assert.equal(parseGiftNote("a".repeat(GIFT_NOTE_MAX)).ok, true);
  assert.equal(parseGiftNote("a".repeat(GIFT_NOTE_MAX + 1)).ok, false);
});

test("COD idempotency key: a retry with the same key returns the SAME order (no second order, no second stock take)", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const body = { customer: customer({ phone: "9000010003", email: "idem@example.com" }), idempotencyKey: "attempt-1111-aaaa-2222" };
    const a = await cod(body);
    const b = await cod(body);
    assert.equal(a.status, 201);
    assert.equal(b.status, 200);
    assert.equal(b.json.duplicate, true);
    assert.equal(a.json.order.id, b.json.order.id);
    assert.equal((await getOrdersFromDb()).filter((o) => o.customer.email === "idem@example.com").length, 1);
  } finally {
    restore();
  }
});

test("COD idempotency key: a NEW key for the same cart makes a new order (a deliberate second order is not swallowed)", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const c = customer({ phone: "9000010004", email: "idem2@example.com" });
    const a = await cod({ customer: c, idempotencyKey: "attempt-aaaa-0001-xxxx" });
    const b = await cod({ customer: c, idempotencyKey: "attempt-bbbb-0002-yyyy" });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.notEqual(a.json.order.id, b.json.order.id);
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------ reorder endpoint */

async function placeOrderFor(email, phone) {
  const r = await cod({ customer: customer({ email, phone }), idempotencyKey: `k-${email.replace(/[^a-z0-9]/gi, "")}-${Date.now()}`, items: [{ id: WILD, quantity: 2, weight: "500 g" }] });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return r.json.order.id;
}
const reorder = (body, cookies) => {
  const { POST } = require("@/app/api/reorder/route");
  return call(POST, req("/api/reorder", { body, cookies }));
};

test("reorder: order id + the phone on the order returns only pack lines (no price, address, phone or payment data)", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const id = await placeOrderFor("ro1@example.com", "9000010011");
    const r = await reorder({ orderId: id, contact: "90000 10011" });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.lines, [{ id: WILD, name: "Wild Forest Honey", weight: "500 g", quantity: 2 }]);
    const text = JSON.stringify(r.json);
    for (const leak of ["9000010011", "ro1@example.com", "1 Main St", "price", "payment", "Cash on Delivery"]) assert.equal(text.includes(leak), false, `leaked ${leak}`);
  } finally {
    restore();
  }
});

test("reorder: the email on the order also works; a wrong or missing contact is the same 404 as an unknown order", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const id = await placeOrderFor("ro2@example.com", "9000010012");
    assert.equal((await reorder({ orderId: id, contact: "RO2@example.com" })).status, 200);
    const wrong = await reorder({ orderId: id, contact: "9111111111" });
    const none = await reorder({ orderId: id });
    const unknown = await reorder({ orderId: "LK-000000-NOPE00", contact: "9000010012" });
    for (const r of [wrong, none, unknown]) assert.equal(r.status, 404);
    assert.equal(wrong.json.error, unknown.json.error, "must not reveal whether the order exists");
  } finally {
    restore();
  }
});

test("reorder: a signed-in customer can reorder their own order without a contact, but not someone else's", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const { addCustomerToDb, markEmailVerified } = require("@/lib/customers-store");
    const { customerToken } = require("@/lib/customer-session");
    const mine = (await addCustomerToDb({ name: "Mina", email: "mina@example.com", password: "secret123" })).customer;
    await markEmailVerified(mine.id); // F-01: an unverified email never claims orders by address
    const other = (await addCustomerToDb({ name: "Other", email: "other-ro@example.com", password: "secret123" })).customer;
    const id = await placeOrderFor("mina@example.com", "9000010013"); // placed with the account's email
    const asMe = { [session.CUSTOMER_COOKIE]: customerToken(mine) };
    const asOther = { [session.CUSTOMER_COOKIE]: customerToken(other) };
    assert.equal((await reorder({ orderId: id }, asMe)).status, 200);
    assert.equal((await reorder({ orderId: id }, asOther)).status, 404);
    assert.equal((await reorder({ orderId: id })).status, 404, "a guest without contact is refused");
  } finally {
    restore();
  }
});

test("reorder: bad input is rejected", async () => {
  const restore = quiet();
  try {
    assert.equal((await reorder({})).status, 400);
    assert.equal((await reorder({ orderId: "x".repeat(60) })).status, 400);
    assert.equal((await reorder({ orderId: "LK-1", contact: { a: 1 } })).status, 404);
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------ bestsellers */

test("bestsellers: only product ids, empty until there is real sales history", async () => {
  const restore = quiet();
  try {
    const { GET } = require("@/app/api/bestsellers/route");
    const before = await call(GET, req("/api/bestsellers", { method: "GET" }));
    assert.equal(before.status, 200);
    assert.ok(Array.isArray(before.json.productIds));
    // the earlier tests in this file created unpaid COD orders for WILD: those never count (F-11: Paid or Delivered only)
    assert.deepEqual(before.json.productIds, []);
    assert.deepEqual(Object.keys(before.json).sort(), ["productIds", "success"], "no counts or customer data");
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------ product relation fields */

test("product store: relatedIds / tasteNote are normalised and survive an update", async () => {
  const { normalizeProduct, updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
  const p = normalizeProduct({ id: "x", name: "X", relatedIds: ["a", " b ", "", 7, "a".repeat(80)], tasteNote: "  Mild and floral.  " });
  assert.deepEqual(p.relatedIds.slice(0, 3), ["a", "b", "7"]);
  assert.equal(p.relatedIds[3].length, 50);
  assert.equal(p.tasteNote, "Mild and floral.");
  assert.deepEqual(normalizeProduct({ id: "y", name: "Y" }).relatedIds, []);
  await updateProductInDb(WILD, { relatedIds: ["lk-eucalyptus-honey"], tasteNote: "Bold." });
  const saved = await getProductByIdFromDb(WILD);
  assert.deepEqual(saved.relatedIds, ["lk-eucalyptus-honey"]);
  assert.equal(saved.tasteNote, "Bold.");
  await updateProductInDb(WILD, { name: saved.name }); // an unrelated edit keeps them
  assert.deepEqual((await getProductByIdFromDb(WILD)).relatedIds, ["lk-eucalyptus-honey"]);
});

/* ------------------------------------------------------------ pure helpers */

test("pack-compare: price per 100 g comes only from real prices; Honey Mixed Nuts (no price) is never compared", () => {
  const { packRows, lowestPer100, gramsOf } = require("@/lib/pack-compare");
  assert.equal(gramsOf("500 g"), 500);
  assert.equal(gramsOf("1 kg"), 1000);
  assert.equal(gramsOf("1.5 kg"), 1500);
  assert.equal(gramsOf("Gift box"), 0);
  assert.equal(gramsOf("Gift box", 750), 750);
  const p = { id: "p", slug: "p", name: "P", weight: "500 g", price: 750, status: "Published", inStock: true, variants: [{ size: "500 g", price: 750 }, { size: "1 kg", price: 1400 }] };
  const rows = packRows(p);
  assert.deepEqual(rows.map((r) => [r.size, r.per100]), [["500 g", 150], ["1 kg", 140]]);
  assert.equal(lowestPer100(rows).size, "1 kg");
  const same = packRows({ ...p, variants: [{ size: "500 g", price: 750 }, { size: "1 kg", price: 1500 }] });
  assert.equal(lowestPer100(same), null, "equal price per 100 g: no 'lowest' claim");
  const nuts = { ...p, price: 0, variants: [{ size: "250 g" }, { size: "500 g" }] };
  assert.equal(packRows(nuts).length, 0);
});

test("pairs: owner list first, default = other buyable products of the same category, never self or enquiry-only", () => {
  const { pairsFor, pairsForCart } = require("@/lib/pairs");
  const mk = (id, over = {}) => ({ id, slug: id, name: id, weight: "500 g", price: 100, status: "Published", inStock: true, categorySlug: "honey", variants: [{ size: "500 g", price: 100 }], ...over });
  const a = mk("a"), b = mk("b"), c = mk("c"), nuts = mk("nuts", { categorySlug: "nuts", price: 0, variants: [{ size: "250 g" }] }), sold = mk("sold", { inStock: false });
  const all = [a, b, c, nuts, sold];
  assert.deepEqual(pairsFor(a, all).map((p) => p.id), ["b", "c"]);
  assert.deepEqual(pairsFor({ ...a, relatedIds: ["c", "nuts", "a", "sold", "nope"] }, all).map((p) => p.id), ["c"]);
  assert.deepEqual(pairsForCart([a, b], all).map((p) => p.id), ["c"]);
});

test("safe-url: only same-site paths and https links are allowed", () => {
  const { safeHref, isHttpsUrl } = require("@/lib/safe-url");
  assert.equal(safeHref("/shop"), "/shop");
  assert.equal(safeHref("https://example.com/x"), "https://example.com/x");
  for (const bad of ["javascript:alert(1)", "//evil.com", "/\\evil.com", "http://example.com", "data:text/html,x", " ", "", null, undefined]) assert.equal(safeHref(bad), "", String(bad));
  assert.equal(isHttpsUrl("https://courier.example/track?id=1"), true);
  assert.equal(isHttpsUrl("javascript:1"), false);
});

test("rich-html: backslash tricks are not accepted as links or images", () => {
  const { sanitizeHtml } = require("@/lib/rich-html");
  const out = sanitizeHtml('<a href="/\\evil.com">x</a><img src="/\\evil.com/a.png"><a href="/ok">y</a>');
  assert.equal(out.includes("evil.com"), false, out);
  assert.match(out, /href="\/ok"/);
});

test("gift note: an online (Razorpay) checkout carries the note to the order when the payment is confirmed", async () => {
  const restore = quiet();
  try {
    const { savePendingCheckout } = require("@/lib/pending-checkouts");
    const { finalizeOnlineOrder } = require("@/lib/order-service");
    await savePendingCheckout({
      razorpayOrderId: "order_giftTest1",
      customer: customer({ email: "gift-online@example.com", phone: "9000010021" }),
      items: [{ id: WILD, name: "Wild Forest Honey", weight: "500 g", price: 850, image: "", quantity: 1, lineTotal: 850, categorySlug: "honey" }],
      subtotal: 850, deliveryCharge: 0, discount: 0, total: 850, paymentMethod: "Online (Razorpay)", createdAt: Date.now(),
      giftNote: "For Appa, with love",
    });
    const order = await finalizeOnlineOrder("order_giftTest1", "pay_giftTest1");
    assert.match(order.notes || "", /Gift note: For Appa, with love/);
  } finally {
    restore();
  }
});

/* ------------------------------------------------------------ bug-hunt regressions */

test("BH-12: cart line prices use the same pack-specific tier rules as the server", () => {
  const { tieredLineUnitPrice } = require("@/lib/bulk-pricing");
  const product = {
    variants: [{ size: "500 g", price: 850 }, { size: "1 kg", price: 1700 }],
    priceTiers: [{ minQty: 2, price: 700, size: "500 g" }],
  };
  assert.equal(tieredLineUnitPrice(product, "500 g", 850, 2, 3), 700);
  assert.equal(tieredLineUnitPrice(product, "500 g", 850, 1, 3), 850, "below the tier");
  assert.equal(tieredLineUnitPrice(product, "1 kg", 1700, 1, 3), 1700, "a 500 g tier never prices the 1 kg pack");
  assert.equal(tieredLineUnitPrice({ variants: [{ size: "500 g", price: 850 }], priceTiers: [{ minQty: 2, price: 900, size: "500 g" }] }, "500 g", 850, 5, 5), 850, "a tier never raises the price");
});

test("BH-13: with no idempotency key, the same cart to a DIFFERENT address is a second order; the same address is a duplicate", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    const base = { phone: "9000010021", email: "bh13@example.com" };
    const a = await cod({ customer: customer({ ...base, address: "1 Main St" }) });
    const same = await cod({ customer: customer({ ...base, address: "1 Main St" }) });
    const other = await cod({ customer: customer({ ...base, address: "22 Other Road" }) });
    assert.equal(a.status, 201, JSON.stringify(a.json));
    assert.equal(same.status, 200);
    assert.equal(same.json.duplicate, true);
    assert.equal(other.status, 201, JSON.stringify(other.json));
    assert.notEqual(other.json.order.id, a.json.order.id);
  } finally {
    restore();
  }
});

test("BH-20: the customer sees delivery and the COD fee as two lines; the sum and the total are unchanged", async () => {
  const { splitDelivery } = require("@/lib/order-views");
  assert.deepEqual(splitDelivery({ deliveryCharge: 100, notes: "COD fee ₹40 | Gift note: hi" }), { deliveryCharge: 60, codFee: 40 });
  assert.deepEqual(splitDelivery({ deliveryCharge: 60, notes: undefined }), { deliveryCharge: 60 });
  assert.deepEqual(splitDelivery({ deliveryCharge: 20, notes: "COD fee ₹40" }), { deliveryCharge: 0, codFee: 20 }, "never negative");
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true, codFee: 40 });
    const r = await cod({ customer: customer({ phone: "9000010022", email: "bh20@example.com" }) });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    const o = r.json.order;
    assert.equal(o.codFee, 40);
    assert.equal(Math.round((o.subtotal - o.discount + o.deliveryCharge + o.codFee) * 100) / 100, o.totalAmount);
  } finally {
    await updateStoreSettingsInDb({ codFee: 0 });
    restore();
  }
});

test("BH-15: login gives the same error for an unknown email and a wrong password", async () => {
  const restore = quiet();
  try {
    const { POST: signup } = require("@/app/api/customers/route");
    const { POST: login } = require("@/app/api/customers/login/route");
    const ip = { "x-forwarded-for": "10.9.9.15" };
    const s = await call(signup, req("/api/customers", { body: { name: "Known", email: "known15@example.com", phone: "9000010023", password: "secret-pass-1" }, headers: ip }));
    assert.ok(s.status === 200 || s.status === 201, JSON.stringify(s.json));
    const wrong = await call(login, req("/api/customers/login", { body: { identifier: "known15@example.com", password: "nope-nope" }, headers: ip }));
    const unknown = await call(login, req("/api/customers/login", { body: { identifier: "nobody15@example.com", password: "nope-nope" }, headers: ip }));
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.json.error, unknown.json.error);
  } finally {
    restore();
  }
});

test("BH-06: an invalid coupon code is not echoed in full", async () => {
  const { validateCouponInDb } = require("@/lib/coupons-store");
  const r = await validateCouponInDb("X".repeat(500), 1000);
  assert.equal(r.valid, false);
  assert.ok(r.error.length < 80, r.error);
});
