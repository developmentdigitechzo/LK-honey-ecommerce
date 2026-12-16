/**
 * Optional PostgreSQL integration tests. Skipped unless LK_TEST_PG_URL points at a THROWAWAY database
 * (the tests apply db/schema.sql and write rows). Example:
 *   LK_TEST_PG_URL=postgresql://postgres@localhost:5432/lk_test npm test
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const URL = process.env.LK_TEST_PG_URL;
const opts = { skip: URL ? false : "set LK_TEST_PG_URL to run the PostgreSQL tests" };
if (URL) process.env.DATABASE_URL = URL;

test("schema applies twice and seeds only the LK catalogue", opts, async () => {
  const { getDbPool } = require("@/lib/db");
  const pool = getDbPool();
  const sql = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
  await pool.query("DROP TABLE IF EXISTS order_items, orders, coupon_redemptions, coupons, products, categories, lk_kv, admin_credentials, customers CASCADE");
  await pool.query(sql);
  await pool.query(sql);
  const p = await pool.query("SELECT id FROM products ORDER BY sort_order");
  assert.deepEqual(p.rows.map((r) => r.id), ["lk-eucalyptus-honey", "lk-wild-forest-honey", "lk-kashmir-saffron-honey", "lk-honey-mixed-nuts"]);
  for (const t of ["customers", "orders", "coupons", "reviews", "admin_credentials"]) {
    assert.equal((await pool.query(`SELECT COUNT(*)::int AS n FROM ${t}`)).rows[0].n, 0, `${t} must start empty`);
  }
});

test("atomic stock decrement under concurrency (SELECT ... FOR UPDATE)", opts, async () => {
  const { updateProductInDb, decrementStockForItems, getProductByIdFromDb } = require("@/lib/products-store");
  await updateProductInDb("lk-wild-forest-honey", {
    variants: [{ size: "500 g", price: 850, sku: "LK-WIL-500", stock: 4 }, { size: "1 kg", price: 1700, sku: "LK-WIL-1KG" }],
  });
  const line = { id: "lk-wild-forest-honey", weight: "500 g", quantity: 1 };
  const results = await Promise.all(Array.from({ length: 10 }, () => decrementStockForItems([line])));
  assert.equal(results.filter((r) => r.ok).length, 4);
  assert.equal((await getProductByIdFromDb("lk-wild-forest-honey")).variants[0].stock, 0);
});

test("one order per Razorpay order id (UNIQUE + ON CONFLICT DO NOTHING)", opts, async () => {
  const { insertOrderOnce } = require("@/lib/orders-store");
  const data = {
    customer: { fullName: "T", email: "t@example.com", phone: "9000000001", address: "x", state: "Tamil Nadu" },
    items: [{ id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", sku: "LK-EUC-500", price: 750, quantity: 1 }],
    subtotal: 750, deliveryCharge: 0, discount: 0, totalAmount: 750,
    paymentMethod: "Online (Razorpay)", paymentStatus: "Paid", status: "Placed", razorpayOrderId: "order_pg_race",
  };
  const rs = await Promise.all(Array.from({ length: 5 }, () => insertOrderOnce(data)));
  assert.equal(rs.filter((r) => r.created).length, 1);
  assert.equal(new Set(rs.map((r) => r.order.id)).size, 1);
  assert.equal(rs[0].order.items[0].sku, "LK-EUC-500");
});

test("coupon usage limit holds under concurrent redemptions", opts, async () => {
  const { addCouponToDb, redeemCoupon, getCouponByCode } = require("@/lib/coupons-store");
  assert.equal((await addCouponToDb({ code: "PGTWO", discountType: "fixed", discountValue: 10, usageLimit: 2 })).success, true);
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => redeemCoupon("PGTWO", `LK-PG-${i}`, { phone: `900000000${i}` })));
  assert.equal(rs.filter((r) => r.ok).length, 2);
  assert.equal((await getCouponByCode("PGTWO")).usedCount, 2);
});

test.after(async () => {
  if (!URL) return;
  const { getDbPool } = require("@/lib/db");
  await getDbPool()?.end().catch(() => {});
});
