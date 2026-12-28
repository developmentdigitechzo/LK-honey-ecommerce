/**
 * Bug hunt: PostgreSQL-only races. Skipped unless LK_TEST_BUGHUNT_PG_URL points at a THROWAWAY database
 * (a different one from LK_TEST_PG_URL: this file drops and recreates every table). Example:
 *   LK_TEST_BUGHUNT_PG_URL=postgresql://postgres@localhost:5432/lk_bughunt node --require ./tests/setup/register.cjs --test tests/regression-postgres.test.cjs
 * BH-* tests are regression guards for fixed bugs; CLEAN-* tests are evidence that an angle holds.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const URL = process.env.LK_TEST_BUGHUNT_PG_URL;
const opts = { skip: URL ? false : "set LK_TEST_BUGHUNT_PG_URL to run the PostgreSQL bug-hunt tests" };
if (URL) process.env.DATABASE_URL = URL;

test.before(async () => {
  if (!URL) return;
  const { getDbPool } = require("@/lib/db");
  const pool = getDbPool();
  await pool.query("DROP TABLE IF EXISTS order_items, orders, coupon_redemptions, coupons, products, categories, lk_kv, admin_credentials, customers, reviews, subscribers, contact_messages, email_campaigns, site_images, lk_uploads CASCADE");
  await pool.query(fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8"));
});

test.after(async () => {
  if (!URL) return;
  await require("@/lib/db").getDbPool()?.end().catch(() => {});
});

test("BH-40 PG: when the customer INSERT fails (e.g. 40-char phone > VARCHAR(30)) sign-up answers 201 into the JSON file; the account does not exist", opts, async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const me = require("@/app/api/customers/me/route");
    const session = require("@/lib/session");
    const signup = await call(customers.POST, req("/api/customers", { body: { name: "Long Phone", email: "long40@example.com", phone: "9".repeat(40), password: "secret123" } }));
    if (signup.status !== 201) return; // refused up front: fine
    const cookie = signup.res.cookies.get(session.CUSTOMER_COOKIE)?.value;
    const profile = await call(me.GET, req("/api/customers/me", { method: "GET", cookies: { [session.CUSTOMER_COOKIE]: cookie } }));
    assert.equal(profile.status, 200, `sign-up said 201 but /api/customers/me says ${profile.status} ${JSON.stringify(profile.json)}`);
  } finally {
    restore();
  }
});

test("BH-41 PG: two sign-ups in the same millisecond collide on id `cust-<ms>`; the loser is written to the JSON file", opts, async () => {
  const restore = quiet();
  const realNow = Date.now;
  try {
    const { addCustomerToDb } = require("@/lib/customers-store");
    const { getDbPool } = require("@/lib/db");
    Date.now = () => 1_800_000_000_123;
    const rs = await Promise.all([
      addCustomerToDb({ name: "A", email: "a41@example.com", password: "secret123" }),
      addCustomerToDb({ name: "B", email: "b41@example.com", password: "secret123" }),
    ]);
    Date.now = realNow;
    const n = (await getDbPool().query("SELECT COUNT(*)::int AS n FROM customers WHERE email IN ('a41@example.com','b41@example.com')")).rows[0].n;
    assert.equal(n, rs.filter((r) => r.success).length, `${rs.filter((r) => r.success).length} reported created, ${n} in Postgres`);
  } finally {
    Date.now = realNow;
    restore();
  }
});

test("CLEAN-42 PG: browser verify-payment + webhook + duplicate webhook for one payment -> one order, stock and coupon taken once", opts, async () => {
  const restore = quiet();
  try {
    process.env.RAZORPAY_KEY_SECRET = "test_key_secret";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";
    const { updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
    const { addCouponToDb, getCouponByCode } = require("@/lib/coupons-store");
    const { savePendingCheckout } = require("@/lib/pending-checkouts");
    const { getDbPool } = require("@/lib/db");
    await updateProductInDb("lk-kashmir-saffron-honey", { variants: [{ size: "500 g", price: 950, stock: 5 }, { size: "1 kg", price: 1900 }] });
    assert.equal((await addCouponToDb({ code: "PAY42", discountType: "fixed", discountValue: 50, usageLimit: 10 })).success, true);
    const rzpOrder = "order_bh42";
    const payId = "pay_bh42";
    await savePendingCheckout({
      razorpayOrderId: rzpOrder, customer: customer({ email: "pay42@example.com" }),
      items: [{ id: "lk-kashmir-saffron-honey", name: "Kashmir Saffron Honey", weight: "500 g", price: 950, image: "", quantity: 2, lineTotal: 1900, categorySlug: "honey" }],
      subtotal: 1900, deliveryCharge: 0, discount: 50, couponCode: "PAY42", total: 1850, paymentMethod: "Online (Razorpay)", createdAt: Date.now(),
    });
    const sig = crypto.createHmac("sha256", "test_key_secret").update(`${rzpOrder}|${payId}`).digest("hex");
    const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: payId, order_id: rzpOrder, amount: 185000, currency: "INR", method: "upi" } } } });
    const wsig = crypto.createHmac("sha256", "test_webhook_secret").update(event).digest("hex");
    const verify = require("@/app/api/verify-payment/route");
    const hook = require("@/app/api/razorpay-webhook/route");
    const orders = require("@/app/api/orders/route");
    const body = { razorpay_order_id: rzpOrder, razorpay_payment_id: payId, razorpay_signature: sig };
    const rs = await Promise.all([
      call(verify.POST, req("/api/verify-payment", { body })),
      call(verify.POST, req("/api/verify-payment", { body })),
      call(orders.POST, req("/api/orders", { body: { razorpay: body } })),
      call(hook.POST, req("/api/razorpay-webhook", { raw: event, headers: { "x-razorpay-signature": wsig } })),
      call(hook.POST, req("/api/razorpay-webhook", { raw: event, headers: { "x-razorpay-signature": wsig } })),
    ]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 200, 200, 200, 201]);
    const n = (await getDbPool().query("SELECT COUNT(*)::int AS n FROM orders WHERE razorpay_order_id = $1", [rzpOrder])).rows[0].n;
    assert.equal(n, 1);
    assert.equal((await getProductByIdFromDb("lk-kashmir-saffron-honey")).variants[0].stock, 3);
    assert.equal((await getCouponByCode("PAY42")).usedCount, 1);
  } finally {
    restore();
  }
});

test("CLEAN-43 PG: concurrent admin cancels restock exactly once", opts, async () => {
  const restore = quiet();
  try {
    const { updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
    const { insertOrderOnce } = require("@/lib/orders-store");
    const session = require("@/lib/session");
    await updateProductInDb("lk-eucalyptus-honey", { variants: [{ size: "500 g", price: 750, stock: 4 }, { size: "1 kg", price: 1499 }] });
    const { order } = await insertOrderOnce({
      customer: customer({ email: "c43@example.com" }), items: [{ id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", price: 750, quantity: 2 }],
      subtotal: 1500, deliveryCharge: 0, discount: 0, totalAmount: 1500, paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed",
    });
    const cookies = { [session.ADMIN_COOKIE]: session.createToken("admin", "o@example.com", "o@example.com", { adminRole: "super_admin" }) };
    const { PUT } = require("@/app/api/orders/route");
    const rs = await Promise.all(Array.from({ length: 4 }, () => call(PUT, req("/api/orders", { method: "PUT", body: { id: order.id, status: "Cancelled" }, cookies }))));
    assert.ok(rs.every((r) => r.status === 200 || r.status === 409));
    assert.equal((await getProductByIdFromDb("lk-eucalyptus-honey")).variants[0].stock, 6);
  } finally {
    restore();
  }
});
