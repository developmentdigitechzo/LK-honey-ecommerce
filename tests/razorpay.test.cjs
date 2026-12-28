const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { verifyRazorpaySignature, verifyWebhookSignature } = require("@/lib/razorpay");

const SECRET = "test_secret_not_real";
const hmac = (s, body) => crypto.createHmac("sha256", s).update(body).digest("hex");

test("checkout signature: valid, tampered, wrong secret, missing secret", () => {
  const sig = hmac(SECRET, "order_1|pay_1");
  assert.equal(verifyRazorpaySignature("order_1", "pay_1", sig, SECRET), true);
  assert.equal(verifyRazorpaySignature("order_1", "pay_2", sig, SECRET), false);
  assert.equal(verifyRazorpaySignature("order_2", "pay_1", sig, SECRET), false);
  assert.equal(verifyRazorpaySignature("order_1", "pay_1", hmac("other", "order_1|pay_1"), SECRET), false);
  assert.equal(verifyRazorpaySignature("order_1", "pay_1", sig, ""), false);
  assert.equal(verifyRazorpaySignature("order_1", "pay_1", "short", SECRET), false);
});

test("webhook signature covers the raw body", () => {
  const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { amount: 75000 } } } });
  const sig = hmac(SECRET, body);
  assert.equal(verifyWebhookSignature(body, sig, SECRET), true);
  assert.equal(verifyWebhookSignature(body.replace("75000", "100"), sig, SECRET), false);
  assert.equal(verifyWebhookSignature(body, null, SECRET), false);
  assert.equal(verifyWebhookSignature(body, sig, undefined), false);
});
