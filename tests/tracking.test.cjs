const test = require("node:test");
const assert = require("node:assert/strict");
const { lookupOrderForTracking, contactMatchesOrder, toPublicOrderView } = require("@/lib/order-tracking");

const order = {
  id: "LK-261216-ABCDEF", date: "16 Dec 2026", createdAt: 0,
  customer: { fullName: "Test Buyer", email: "buyer@example.com", phone: "+91 90000 00001", address: "1 Test Street", city: "Tirunelveli", state: "Tamil Nadu", pincode: "627000" },
  items: [{ id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", price: 750, quantity: 1 }],
  subtotal: 750, deliveryCharge: 0, discount: 0, totalAmount: 750, paymentMethod: "Online (Razorpay)", paymentStatus: "Paid",
  status: "Shipped", trackingId: "TRK1", razorpayOrderId: "order_x", razorpayPaymentId: "pay_x",
};
const getOrder = async (id) => (id.toUpperCase() === order.id ? order : null);

test("matching phone (any format) or email returns the order", async () => {
  assert.ok(await lookupOrderForTracking(order.id, "9000000001", getOrder));
  assert.ok(await lookupOrderForTracking(order.id, "090000 00001", getOrder));
  assert.ok(await lookupOrderForTracking(order.id.toLowerCase(), "BUYER@example.com ", getOrder));
});

test("wrong contact and unknown order give the same null answer", async () => {
  assert.equal(await lookupOrderForTracking(order.id, "9000000002", getOrder), null);
  assert.equal(await lookupOrderForTracking(order.id, "other@example.com", getOrder), null);
  assert.equal(await lookupOrderForTracking("LK-000000-XXXXXX", "9000000001", getOrder), null);
  assert.equal(await lookupOrderForTracking(order.id, "", getOrder), null);
  assert.equal(contactMatchesOrder(order, "0001"), false); // partial numbers never match
});

test("public view leaks no address, phone, email or payment ids", () => {
  const v = JSON.stringify(toPublicOrderView(order));
  for (const secret of ["1 Test Street", "90000", "buyer@example.com", "pay_x", "order_x", "627000"]) {
    assert.equal(v.includes(secret), false, `leaked ${secret}`);
  }
  assert.ok(v.includes("Shipped"));
});
