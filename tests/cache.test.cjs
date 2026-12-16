/**
 * Read caching: reads are cached, every write is visible on the next read, in-flight loads are shared,
 * stale values are served when the loader fails, and the pool options follow the env.
 * Runs in JSON mode; with LK_TEST_PG_URL the same invalidation checks run against Postgres too.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

// Own data folder: test files share one by default and these tests delete / rename products.
process.env.LK_DATA_DIR = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "lk-cache-test-"));

const PG = process.env.LK_TEST_PG_URL;
if (PG) process.env.DATABASE_URL = PG;

test("cached(): serves hits, shares one in-flight load, invalidate() forces a reload", async () => {
  const { cached, invalidate } = require("@/lib/cache");
  let calls = 0;
  const load = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 20));
    return { n: calls, nested: { a: 1 } };
  };
  const o = { ttlSeconds: 60 };
  const [a, b, c] = await Promise.all([cached("settings", "k", o, load), cached("settings", "k", o, load), cached("settings", "k", o, load)]);
  assert.equal(calls, 1, "concurrent misses share one loader call");
  assert.deepEqual([a.n, b.n, c.n], [1, 1, 1]);
  a.nested.a = 99; // callers may mutate their copy
  assert.equal((await cached("settings", "k", o, load)).nested.a, 1, "cache returns clones");
  assert.equal(calls, 1);
  invalidate("settings");
  assert.equal((await cached("settings", "k", o, load)).n, 2, "reload after invalidate");
  assert.equal((await cached("settings", "k", { ...o, fresh: true }, load)).n, 3, "fresh bypasses");
});

test("cached(): a load that started before invalidate() does not repopulate the cache", async () => {
  const { cached, invalidate } = require("@/lib/cache");
  let version = 1;
  const slow = async () => {
    const v = version;
    await new Promise((r) => setTimeout(r, 30));
    return v;
  };
  const first = cached("categories", "race", { ttlSeconds: 60 }, slow);
  await new Promise((r) => setTimeout(r, 5));
  version = 2;
  invalidate("categories");
  assert.equal(await first, 1);
  assert.equal(await cached("categories", "race", { ttlSeconds: 60 }, slow), 2, "stale in-flight result was not stored");
});

test("cached(): serves a stale value when the loader fails", async () => {
  const { cached } = require("@/lib/cache");
  process.env.CACHE_TTL_SECONDS = "1";
  try {
    let fail = false;
    const load = async () => {
      if (fail) throw new Error("pool exhausted");
      return "ok";
    };
    assert.equal(await cached("products", "stale", { ttlSeconds: 1 }, load), "ok");
    await new Promise((r) => setTimeout(r, 1100));
    fail = true;
    assert.equal(await cached("products", "stale", { ttlSeconds: 1 }, load), "ok");
    await assert.rejects(cached("products", "never-loaded", { ttlSeconds: 1 }, load), /pool exhausted/);
  } finally {
    delete process.env.CACHE_TTL_SECONDS;
  }
});

test("CACHE_TTL_SECONDS=0 turns caching off", async () => {
  const { cached } = require("@/lib/cache");
  process.env.CACHE_TTL_SECONDS = "0";
  try {
    let n = 0;
    await cached("settings", "off", { ttlSeconds: 60 }, async () => ++n);
    await cached("settings", "off", { ttlSeconds: 60 }, async () => ++n);
    assert.equal(n, 2);
  } finally {
    delete process.env.CACHE_TTL_SECONDS;
  }
});

test("admin product update is visible on the very next read (list, by id, by slug); unpublish and delete too", async () => {
  const store = require("@/lib/products-store");
  const made = await store.addProductToDb({
    name: "Cache Probe Honey", slug: "cache-probe-honey", status: "Published", category: "Honey",
    variants: [{ size: "500 g", price: 111, stock: 5 }],
  });
  await store.getProductsFromDb("published"); // warm the cache
  assert.equal((await store.getProductsFromDb("published")).some((p) => p.id === made.id), true, "new product is visible at once");

  await store.updateProductInDb(made.id, { name: "Cache Probe Renamed", description: "changed by test" });
  const after = await store.getProductsFromDb("published");
  assert.equal(after.find((p) => p.id === made.id).name, "Cache Probe Renamed");
  assert.equal((await store.getProductByIdFromDb(made.id)).name, "Cache Probe Renamed");
  assert.equal((await store.getProductBySlugFromDb("cache-probe-honey")).name, "Cache Probe Renamed");

  await store.updateProductInDb(made.id, { status: "Unpublished" });
  assert.equal((await store.getProductsFromDb("published")).some((p) => p.id === made.id), false, "unpublished at once");
  assert.equal((await store.getProductsFromDb()).some((p) => p.id === made.id), true, "admin (all statuses) still sees it");

  assert.equal(await store.deleteProductFromDb(made.id), true);
  assert.equal(await store.getProductByIdFromDb(made.id), null);
  assert.equal((await store.getProductsFromDb()).some((p) => p.id === made.id), false);
});

test("stock decrement and restock are visible on the next read", async () => {
  const store = require("@/lib/products-store");
  const made = await store.addProductToDb({
    name: "Cache Stock Probe", slug: "cache-stock-probe", status: "Published", category: "Honey",
    variants: [{ size: "500 g", price: 100, stock: 5 }],
  });
  try {
    assert.equal((await store.getProductByIdFromDb(made.id)).variants[0].stock, 5);
    const r = await store.decrementStockForItems([{ id: made.id, weight: "500 g", quantity: 2 }]);
    assert.equal(r.ok, true);
    assert.equal((await store.getProductByIdFromDb(made.id)).variants[0].stock, 3);
    await store.incrementStockForItems([{ id: made.id, weight: "500 g", quantity: 1 }]);
    assert.equal((await store.getProductByIdFromDb(made.id)).variants[0].stock, 4);
  } finally {
    await store.deleteProductFromDb(made.id);
  }
});

test("store settings update is visible on the next read", async () => {
  const s = require("@/lib/store-settings");
  const a = await s.getStoreSettingsFromDb();
  await s.updateStoreSettingsInDb({ courierName: "CacheTest Courier" });
  assert.equal((await s.getStoreSettingsFromDb()).courierName, "CacheTest Courier");
  assert.notEqual(a.courierName, "CacheTest Courier");
});

test("category write is visible on the next read", async () => {
  const c = require("@/lib/categories-store");
  await c.getCategoriesFromDb();
  const made = await c.addCategoryToDb({ name: "Cache Test Category", slug: "cache-test-category" });
  assert.ok((await c.getCategoriesFromDb()).some((x) => x.id === made.id));
  await c.updateCategoryInDb(made.id, { status: "Unpublished" });
  assert.equal((await c.getCategoriesFromDb("published")).some((x) => x.id === made.id), false);
  await c.deleteCategoryFromDb(made.id);
  assert.equal((await c.getCategoriesFromDb()).some((x) => x.id === made.id), false);
});

test("pool options follow env (serverless vs long-running, pooler mode)", () => {
  const { poolOptionsFor, isTransactionPooler, isDbBusyError } = require("@/lib/db");
  const lr = poolOptionsFor("postgres://u:p@db.example.com:5432/x", {});
  assert.equal(lr.max, 10);
  assert.equal(lr.statement_timeout, 15000);
  assert.equal(lr.keepAlive, true);
  const sv = poolOptionsFor("postgres://u:p@aws-0.pooler.supabase.com:6543/postgres", { VERCEL: "1" });
  assert.equal(sv.max, 3);
  assert.equal(sv.statement_timeout, undefined, "no statement_timeout startup parameter through a transaction pooler");
  assert.equal(sv.idle_in_transaction_session_timeout, undefined);
  assert.ok(sv.query_timeout > 0, "client side timeout still applies");
  assert.equal(poolOptionsFor("postgres://u@h:6543/x", { PG_POOL_MAX: "25", PG_STATEMENT_TIMEOUT_MS: "9000" }).max, 25);
  assert.equal(poolOptionsFor("postgres://u@h:6543/x", { PG_STATEMENT_TIMEOUT_MS: "9000" }).statement_timeout, 9000);
  assert.equal(isTransactionPooler("postgres://u@h:5432/x?pgbouncer=true", {}), true);
  assert.equal(isTransactionPooler("postgres://u@h:5432/x", {}), false);
  assert.equal(isDbBusyError(new Error("timeout exceeded when trying to connect")), true);
  assert.equal(isDbBusyError(Object.assign(new Error("x"), { code: "53300" })), true);
  assert.equal(isDbBusyError(new Error("syntax error")), false);
});

test("cache headers: public for anonymous, private for logged-in sessions", () => {
  const { publicCacheHeaders } = require("@/lib/http-cache");
  const req = (cookie) => ({ headers: { get: (n) => (n.toLowerCase() === "cookie" ? cookie : null) } });
  assert.match(publicCacheHeaders(req(""), { sMaxAge: 30, swr: 120 })["Cache-Control"], /s-maxage=30, stale-while-revalidate=120/);
  assert.match(publicCacheHeaders(req("_ga=1"), { sMaxAge: 30, swr: 120 })["Cache-Control"], /s-maxage=30/);
  assert.equal(publicCacheHeaders(req("lk_admin_session=abc"), { sMaxAge: 30, swr: 120 })["Cache-Control"], "private, no-store");
  assert.equal(publicCacheHeaders(req("a=1; lk_customer_session=abc"), { sMaxAge: 30, swr: 120 })["Cache-Control"], "private, no-store");
});
