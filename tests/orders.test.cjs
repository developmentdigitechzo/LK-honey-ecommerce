const test = require("node:test");
const assert = require("node:assert/strict");
const { applyStockDeltas, decrementStockForItems, incrementStockForItems, getProductByIdFromDb, updateProductInDb } = require("@/lib/products-store");
const { insertOrderOnce, getOrdersFromDb, newOrderId, transitionOrderStatus } = require("@/lib/orders-store");
const { ORDER_STATUSES } = require("@/types");
const seed = require("@/data/custom-products.json");

const clone = (x) => JSON.parse(JSON.stringify(x));

test("order statuses include Packed", () => {
  assert.deepEqual([...ORDER_STATUSES], ["Placed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"]);
  assert.match(newOrderId(), /^LK-\d{6}-[A-Z0-9]{6}$/);
});

test("applyStockDeltas: per-variant decrement, untracked unchanged, all-or-nothing shortages", () => {
  const products = clone(seed);
  products[0].variants[0].stock = 5;
  const ok = applyStockDeltas(products, [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 2 }, { id: "lk-wild-forest-honey", weight: "1 kg", quantity: 3 }], -1);
  assert.equal(ok.shortages.length, 0);
  assert.equal(ok.changed.get("lk-eucalyptus-honey").variants[0].stock, 3);
  assert.equal(ok.changed.has("lk-wild-forest-honey"), false); // untracked → not touched
  assert.equal(products[0].variants[0].stock, 5); // input not mutated

  const short = applyStockDeltas(products, [{ id: "lk-eucalyptus-honey", weight: "500 g", quantity: 6 }], -1);
  assert.equal(short.shortages.length, 1);
  assert.deepEqual({ requested: short.shortages[0].requested, available: short.shortages[0].available }, { requested: 6, available: 5 });
});

test("JSON store: concurrent decrements never oversell; shortage leaves stock untouched", async () => {
  await updateProductInDb("lk-kashmir-saffron-honey", {
    variants: [{ size: "500 g", price: 950, sku: "LK-KAS-500", stock: 3 }, { size: "1 kg", price: 1900, sku: "LK-KAS-1KG" }],
  });
  const line = { id: "lk-kashmir-saffron-honey", weight: "500 g", quantity: 1 };
  const results = await Promise.all(Array.from({ length: 5 }, () => decrementStockForItems([line])));
  assert.equal(results.filter((r) => r.ok).length, 3);
  assert.equal(results.filter((r) => !r.ok).length, 2);
  let p = await getProductByIdFromDb("lk-kashmir-saffron-honey");
  assert.equal(p.variants[0].stock, 0);
  assert.equal(p.variants[1].stock ?? null, null);

  const { backInStock } = await incrementStockForItems([{ ...line, quantity: 2 }]);
  assert.deepEqual(backInStock, ["lk-kashmir-saffron-honey"]);
  p = await getProductByIdFromDb("lk-kashmir-saffron-honey");
  assert.equal(p.variants[0].stock, 2);
});

test("JSON store: one order per Razorpay order id even when verify + webhook race", async () => {
  const data = {
    customer: { fullName: "T", email: "t@example.com", phone: "9000000001", address: "x" },
    items: [{ id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", price: 750, quantity: 1 }],
    subtotal: 750, deliveryCharge: 0, discount: 0, totalAmount: 750,
    paymentMethod: "Online (Razorpay)", paymentStatus: "Paid", status: "Placed", razorpayOrderId: "order_race_1",
  };
  const [a, b, c] = await Promise.all([insertOrderOnce(data), insertOrderOnce(data), insertOrderOnce(data)]);
  assert.equal([a, b, c].filter((r) => r.created).length, 1);
  assert.equal(new Set([a.order.id, b.order.id, c.order.id]).size, 1);
  assert.equal((await getOrdersFromDb()).filter((o) => o.razorpayOrderId === "order_race_1").length, 1);

  // status transitions are conditional on the current status
  assert.ok(await transitionOrderStatus(a.order.id, ["Placed"], "Packed"));
  assert.equal(await transitionOrderStatus(a.order.id, ["Placed"], "Shipped"), null);
});
