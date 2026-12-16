/**
 * Deployment + demo data: Vercel readiness rules, demo seed / purge, env documentation.
 * The PostgreSQL part runs only with LK_TEST_PG_URL pointing at a THROWAWAY database (it runs db:setup, seeds and purges).
 *   LK_TEST_PG_URL=postgresql://postgres@127.0.0.1:55441/lk_deploy npm test
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const PG_URL = process.env.LK_TEST_PG_URL;
const pgOpts = { skip: PG_URL ? false : "set LK_TEST_PG_URL to run the PostgreSQL demo-data tests" };
const products = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "custom-products.json"), "utf8"));
const demo = () => import(path.join(ROOT, "scripts", "demo-data.mjs"));

/** Every (product id, pack size) -> price that exists in the product store. */
function priceBook(rows) {
  const book = new Map();
  for (const p of rows) for (const v of p.variants || []) if (Number(v.price) > 0) book.set(`${p.id}|${v.size}`, Number(v.price));
  return book;
}

test("demo data: plausible orders over the last 30 days, every status, only real prices", async () => {
  const { buildDemoData } = await demo();
  const now = Date.UTC(2026, 11, 16, 6, 0, 0);
  const d = buildDemoData(products, { now, storeName: "Store", siteUrl: "https://example.in" });
  assert.ok(d.orders.length >= 25 && d.orders.length <= 40, `order count ${d.orders.length}`);
  for (const s of ["Placed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"]) {
    assert.ok(d.orders.some((o) => o.status === s), `missing status ${s}`);
  }
  assert.ok(d.orders.filter((o) => o.status === "Cancelled").length >= 2);
  const book = priceBook(products);
  for (const o of d.orders) {
    assert.match(o.id, /^DEMO-\d{4}$/);
    assert.ok(o.createdAt <= now && o.createdAt >= now - 31 * 86_400_000, `${o.id} outside the last 30 days`);
    assert.ok(o.lines.length >= 1);
    let sub = 0;
    for (const l of o.lines) {
      assert.notEqual(l.productId, "lk-honey-mixed-nuts", "Honey Mixed Nuts has no price and must never be a purchased line");
      assert.equal(book.get(`${l.productId}|${l.size}`), l.price, `${o.id}: ${l.productId} ${l.size} price not from the product store`);
      sub += l.price * l.quantity;
    }
    assert.equal(o.subtotal, sub);
    assert.equal(o.total, o.subtotal - o.discount + o.deliveryCharge);
    assert.ok(o.discount >= 0 && o.discount < o.subtotal);
  }
  // deterministic: same input, same output
  assert.deepEqual(JSON.stringify(buildDemoData(products, { now })), JSON.stringify(buildDemoData(products, { now })));
});

test("demo data: obviously fake people, no reviews, queue never pending, everything flagged", async () => {
  const { buildDemoData } = await demo();
  const d = buildDemoData(products, { now: Date.now() });
  for (const c of d.customers) {
    assert.match(c.id, /^demo-cust-\d+$/);
    assert.match(c.name, /\(Demo\)$/);
    assert.match(c.email, /@example\.com$/);
    assert.match(c.phone, /^\+91 90000 00\d{3}$/);
  }
  for (const s of d.subscribers) assert.match(s.email, /@example\.com$/);
  for (const m of d.messages) assert.match(m.id, /^demo-msg-/);
  for (const c of d.coupons) {
    assert.match(c.code, /^DEMO/);
    assert.match(c.id, /^demo-coupon-/);
  }
  assert.equal("reviews" in d, false, "demo data must never include reviews or ratings");
  assert.ok(d.queue.length > 0);
  for (const q of d.queue) {
    assert.equal(q.demo, true);
    assert.equal(q.dryRun, true);
    assert.ok(["simulated", "skipped", "cancelled"].includes(q.status), `queue item ${q.id} has status ${q.status}`);
    assert.match(q.id, /^demo-/);
  }
  for (const c of d.contacts) assert.equal(c.demo, true);
  // customer aggregates match their non-cancelled orders
  for (const c of d.customers) {
    const mine = d.orders.filter((o) => o.customer.id === c.id && o.status !== "Cancelled");
    assert.equal(c.orders, mine.length);
    assert.equal(c.spent, mine.reduce((s, o) => s + o.total, 0));
  }
});

test("demo data: refuses a catalogue with no priced pack, ignores unpublished and price-less packs", async () => {
  const { buildDemoData, purchasablePacks } = await demo();
  assert.throws(() => buildDemoData([{ id: "x", name: "X", status: "Published", variants: [{ size: "350 g" }] }]), /No purchasable products/);
  const packs = purchasablePacks([
    { id: "a", name: "A", status: "Draft", variants: [{ size: "1 kg", price: 100 }] },
    { id: "b", name: "B", status: "Published", variants: [{ size: "1 kg", price: 0 }, { size: "2 kg", price: 5 }] },
  ]);
  assert.deepEqual(packs.map((p) => `${p.productId}|${p.size}`), ["b|2 kg"]);
});

test("purge SQL only touches demo-flagged or demo-prefixed rows", async () => {
  const { PURGE_SQL } = await demo();
  for (const stmt of PURGE_SQL.split(";").map((s) => s.trim()).filter(Boolean)) {
    assert.match(stmt, /^DELETE FROM \w+ WHERE /, stmt);
    assert.match(stmt, /is_demo|'DEMO-%'|'demo-[a-z-]*%'|data->>'demo' = 'true'/, stmt);
    assert.doesNotMatch(stmt, /TRUNCATE|DROP/i);
  }
});

test("mapped rows expose the `demo` flag (and only when is_demo is TRUE)", () => {
  const { mapDbRowToOrder } = require("@/lib/orders-store");
  const { mapDbRowToCustomer } = require("@/lib/customers-store");
  const { mapDbRowToCoupon } = require("@/lib/coupons-store");
  const { mapDbRowToSubscriber } = require("@/lib/subscribers-store");
  const { mapDbRowToMessage } = require("@/lib/messages-store");
  const base = { id: "x", created_at: new Date().toISOString(), code: "X", email: "a@example.com", name: "n", message: "m" };
  for (const map of [mapDbRowToOrder, mapDbRowToCustomer, mapDbRowToCoupon, mapDbRowToSubscriber, mapDbRowToMessage]) {
    assert.equal(map({ ...base, is_demo: true }).demo, true);
    assert.equal(map({ ...base, is_demo: false }).demo, undefined);
    assert.equal(map(base).demo, undefined, "a database without the column reads as not demo");
  }
});

test("demo orders never count towards the storefront 'most ordered' label (JSON store)", async () => {
  const { saveCustomOrders, getProductSalesCountMap } = require("@/lib/orders-store");
  const line = { id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", price: 750, quantity: 5 };
  const order = (id) => ({ id, createdAt: Date.now() - 3600_000, items: [line], status: "Delivered", paymentStatus: "Paid", customer: {} });
  saveCustomOrders([order("DEMO-0001"), order("DEMO-0002"), order("LK-261216-REAL01")]);
  const map = await getProductSalesCountMap(180, { settledOnly: true });
  assert.equal(map["lk-eucalyptus-honey"], 5, "only the real order counts");
});

test("serverless host without a database: JSON writes fail with a clear message, not EROFS", () => {
  const { assertFileStoreWritable, StorageNotConfiguredError, NO_DATABASE_ON_SERVERLESS } = require("@/lib/data-dir");
  const orig = console.error;
  console.error = () => {};
  try {
    assert.throws(() => assertFileStoreWritable({ VERCEL: "1" }), (e) => e instanceof StorageNotConfiguredError && /DATABASE_URL/.test(e.message));
    assert.throws(() => assertFileStoreWritable({ NETLIFY: "true" }), StorageNotConfiguredError);
    assert.doesNotThrow(() => assertFileStoreWritable({}));
    assert.doesNotThrow(() => assertFileStoreWritable({ VERCEL: "1", LK_DATA_DIR: "/tmp/x" }));
  } finally {
    console.error = orig;
  }
  assert.match(NO_DATABASE_ON_SERVERLESS, /npm run db:setup/);
  // every JSON writer goes through the guard
  for (const f of ["kv-store", "orders-store", "products-store", "customers-store", "categories-store", "messages-store", "reviews-store", "site-images-store", "subscribers-store"]) {
    const src = fs.readFileSync(path.join(ROOT, "src", "lib", `${f}.ts`), "utf8");
    const writes = (src.match(/fs\.writeFileSync\(/g) || []).length;
    const guards = (src.match(/assertFileStoreWritable\(\)/g) || []).length;
    assert.ok(guards >= 1 && writes >= 1, `${f}: ${writes} writes, ${guards} guards`);
  }
  // no route writes into src/data directly any more
  const fb = fs.readFileSync(path.join(ROOT, "src", "app", "api", "checkout-feedback", "route.ts"), "utf8");
  assert.doesNotMatch(fb, /writeFileSync|from "fs"/);
});

test("Vercel config: valid vercel.json, Hobby-safe cron, long cache for scroll artwork, seed files traced", async () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(v.framework, "nextjs");
  for (const c of v.crons || []) {
    assert.ok(fs.existsSync(path.join(ROOT, "src", "app", ...c.path.split("/").filter(Boolean), "route.ts")), `cron route ${c.path} exists`);
    const [min, hour] = c.schedule.split(" ");
    assert.ok(/^\d+$/.test(min) && /^\d+$/.test(hour), "Hobby plan allows one run per day: fixed minute and hour");
  }
  const cfg = fs.readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
  for (const p of ["/images/hero/:path*", "/images/nuts/:path*"]) assert.ok(cfg.includes(`'${p}'`), `cache header for ${p}`);
  assert.match(cfg, /max-age=604800, s-maxage=31536000/);
  assert.match(cfg, /outputFileTracingIncludes/);
  for (const f of ["custom-products.json", "custom-categories.json", "store-settings.json"]) {
    assert.match(cfg, new RegExp(`src/data/${f.replace(".", "\\.")}`));
    assert.ok(fs.existsSync(path.join(ROOT, "src", "data", f)));
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.scripts["db:seed-demo"], "node scripts/demo-data.mjs seed");
  assert.equal(pkg.scripts["db:purge-demo"], "node scripts/demo-data.mjs purge");
});

test(".env.example documents every environment variable the app reads", () => {
  const example = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  const documented = new Set([...example.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
  const used = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js|mjs|cjs)$/.test(e.name)) {
        const src = fs.readFileSync(p, "utf8");
        for (const m of src.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) used.add(m[1]);
        for (const m of src.matchAll(/intEnv\(env, "([A-Z][A-Z0-9_]+)"/g)) used.add(m[1]);
      }
    }
  };
  walk(path.join(ROOT, "src"));
  walk(path.join(ROOT, "scripts"));
  // set by the platform / framework, never by the owner
  const platform = new Set(["NODE_ENV", "NEXT_RUNTIME", "NEXT_PHASE", "VERCEL", "NETLIFY", "AWS_LAMBDA_FUNCTION_NAME", "NODE_APP_INSTANCE", "HOSTNAME", "PORT"]);
  const missing = [...used].filter((v) => !platform.has(v) && !documented.has(v)).sort();
  assert.deepEqual(missing, [], `add to .env.example: ${missing.join(", ")}`);
});

test("PostgreSQL: db:setup twice, seed twice, purge leaves real rows alone", pgOpts, async () => {
  const pg = require("pg");
  const env = { ...process.env, DATABASE_URL: PG_URL };
  const run = (script, ...args) => execFileSync(process.execPath, [path.join(ROOT, "scripts", script), ...args], { env, encoding: "utf8" });
  assert.match(run("db-setup.mjs"), /001_demo_flag\.sql[\s\S]*Products in database: 4/);
  assert.match(run("db-setup.mjs"), /Products in database: 4/);
  const client = new pg.Client({ connectionString: PG_URL });
  await client.connect();
  try {
    await client.query("DELETE FROM order_items WHERE order_id = 'LK-TEST-REAL'; DELETE FROM orders WHERE id = 'LK-TEST-REAL'");
    await client.query(
      `INSERT INTO orders (id, customer_name, shipping_address, subtotal, total_amount, payment_status, order_status, created_at)
       VALUES ('LK-TEST-REAL', 'Real Person', 'addr', 750, 750, 'Paid', 'Delivered', NOW())`
    );
    await client.query(`INSERT INTO order_items (order_id, product_id, product_name, weight, price, quantity) VALUES ('LK-TEST-REAL', 'lk-eucalyptus-honey', 'Eucalyptus Honey', '500 g', 750, 5)`);
    run("demo-data.mjs", "seed");
    const out = run("demo-data.mjs", "seed");
    const counts = JSON.parse(out.match(/Demo data ready: (\{.*\})/)[1]);
    assert.ok(counts.orders >= 25 && counts.orders <= 40);
    assert.equal(counts.customers, 14);
    // no line item without a catalogue price, never the enquiry-only product
    const bad = await client.query(
      `SELECT oi.* FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id
       WHERE o.is_demo AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p.variants) v WHERE v->>'size' = oi.weight AND (v->>'price')::numeric = oi.price)`
    );
    assert.equal(bad.rows.length, 0);
    assert.equal((await client.query("SELECT COUNT(*)::int n FROM order_items WHERE product_id = 'lk-honey-mixed-nuts'")).rows[0].n, 0);
    assert.equal((await client.query("SELECT COUNT(*)::int n FROM reviews")).rows[0].n, 0, "no reviews seeded");
    assert.equal((await client.query("SELECT COUNT(*)::int n FROM coupons WHERE is_demo AND show_on_site")).rows[0].n, 0);
    assert.equal((await client.query("SELECT COUNT(*)::int n FROM lk_kv WHERE collection = 'wa_queue' AND data->>'status' = 'pending' AND data->>'demo' = 'true'")).rows[0].n, 0);

    // the app reads them as demo, and the public "most ordered" query ignores them
    process.env.DATABASE_URL = PG_URL;
    const { getOrdersFromDb, getProductSalesCountMap } = require("@/lib/orders-store");
    const orders = await getOrdersFromDb();
    assert.ok(orders.filter((o) => o.demo).length >= 25);
    assert.equal(orders.find((o) => o.id === "LK-TEST-REAL").demo, undefined);
    const map = await getProductSalesCountMap(180, { settledOnly: true });
    assert.equal(map["lk-eucalyptus-honey"], 5);
    await require("@/lib/db").getDbPool().end();

    assert.match(run("demo-data.mjs", "purge"), /Demo data removed/);
    const left = await client.query("SELECT (SELECT COUNT(*) FROM orders WHERE is_demo OR id LIKE 'DEMO-%')::int d, (SELECT COUNT(*) FROM orders WHERE id = 'LK-TEST-REAL')::int r, (SELECT COUNT(*) FROM lk_kv WHERE data->>'demo' = 'true')::int k, (SELECT COUNT(*) FROM customers WHERE is_demo)::int c");
    assert.deepEqual(left.rows[0], { d: 0, r: 1, k: 0, c: 0 });
    await client.query("DELETE FROM order_items WHERE order_id = 'LK-TEST-REAL'; DELETE FROM orders WHERE id = 'LK-TEST-REAL'");
  } finally {
    await client.end();
  }
});
