/**
 * Regression guards for the final code-review findings F-01 .. F-21 (see docs/KNOWN_ISSUES.md for the ones that are
 * accepted and not fixed). JSON store (no DATABASE_URL), except the one PostgreSQL migration test at the end, which is
 * skipped unless LK_TEST_FINAL_PG_URL points at a THROWAWAY database.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const ROOT = path.join(__dirname, "..");
const session = require("@/lib/session");
const store = require("@/lib/customers-store");
const { customerToken } = require("@/lib/customer-session");
const { updateStoreSettingsInDb } = require("@/lib/store-settings");
const { updateProductInDb, getProductByIdFromDb } = require("@/lib/products-store");
const { insertOrderOnce, getOrdersFromDb } = require("@/lib/orders-store");
const kv = require("@/lib/kv-store");

const WILD = "lk-wild-forest-honey";
const owner = () => ({ [session.ADMIN_COOKIE]: session.createToken("admin", "owner@example.com", "owner@example.com", { adminRole: "super_admin" }) });
const custCookie = (c) => ({ [session.CUSTOMER_COOKIE]: customerToken(c) });
const guestOrder = (email, phone = "9000000000", over = {}) => ({
  customer: customer({ email, phone }), items: [], subtotal: 100, deliveryCharge: 0, discount: 0, totalAmount: 100,
  paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed", ...over,
});
const setWildStock = (n) =>
  updateProductInDb(WILD, { variants: [{ size: "500 g", price: 850, sku: "LK-WIL-500", stock: n }, { size: "1 kg", price: 1700, sku: "LK-WIL-1KG" }] });
const wildStock = async () => (await getProductByIdFromDb(WILD, { fresh: true })).variants[0].stock;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withEnv = async (vars, fn) => {
  const saved = {};
  for (const k of Object.keys(vars)) saved[k] = process.env[k];
  for (const [k, v] of Object.entries(vars)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
  }
};

/* ================================================================== F-01 account squatting */

test("F-01 a password sign-up with a victim's email never sees the victim's guest orders (?mine=1, reorder)", async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const orders = require("@/app/api/orders/route");
    const reorder = require("@/app/api/reorder/route");
    // squatter registers BEFORE the victim ever ordered; the sign-up signs them in at once
    const signup = await call(customers.POST, req("/api/customers", { body: { name: "Squatter", email: "victim.f01@example.com", password: "squat-pass-1" } }));
    assert.equal(signup.status, 201, JSON.stringify(signup.json));
    const cookies = { [session.CUSTOMER_COOKIE]: signup.res.cookies.get(session.CUSTOMER_COOKIE).value };
    // the victim later orders as a guest with that email
    const victim = await insertOrderOnce(guestOrder("Victim.F01@example.com", "9100000001"));
    const mine = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies }));
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.json.orders, [], "squatter sees the victim's order: " + JSON.stringify(mine.json.orders.map((o) => o.customer)));
    const id = (victim && victim.id) || (await getOrdersFromDb()).find((o) => o.customer.email === "Victim.F01@example.com").id;
    const r = await call(reorder.POST, req("/api/reorder", { body: { orderId: id }, cookies }));
    assert.equal(r.status, 404, "reorder must not treat the squatter as owner");
  } finally {
    restore();
  }
});

test("F-01 an unverified account still sees orders placed while signed in (by customer id)", async () => {
  const restore = quiet();
  try {
    const c = (await store.addCustomerToDb({ name: "Own Orders", email: "own.f01@example.com", password: "secret123" })).customer;
    await insertOrderOnce(guestOrder("someone.else@example.com", "9100000002", { customerId: c.id }));
    const orders = require("@/app/api/orders/route");
    const mine = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies: custCookie(c) }));
    assert.equal(mine.json.orders.length, 1);
  } finally {
    restore();
  }
});

test("F-01 a Google sign-in (verified email) sees guest orders by email, and takes over an unverified password account", async () => {
  const restore = quiet();
  try {
    const customers = require("@/app/api/customers/route");
    const orders = require("@/app/api/orders/route");
    const me = require("@/app/api/customers/me/route");
    const signup = await call(customers.POST, req("/api/customers", { body: { name: "Squatter", email: "owner.f01g@example.com", password: "squat-pass-2" } }));
    const squatterCookies = { [session.CUSTOMER_COOKIE]: signup.res.cookies.get(session.CUSTOMER_COOKIE).value };
    await insertOrderOnce(guestOrder("owner.f01g@example.com", "9100000003"));
    // the real owner signs in with Google for the same address
    const google = await store.findOrCreateGoogleCustomerInDb({ email: "Owner.F01G@example.com", name: "Real Owner" });
    assert.equal(store.isEmailVerified(google), true);
    const ownerSees = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies: custCookie(google) }));
    assert.equal(ownerSees.json.orders.length, 1, "a verified email links its guest orders");
    // the squatter's password and live session are gone
    assert.equal((await call(me.GET, req("/api/customers/me", { method: "GET", cookies: squatterCookies }))).status, 401);
    const login = await store.verifyCustomerCredentialsInDb("owner.f01g@example.com", "squat-pass-2");
    assert.equal(login.success, false, "the squatter's password must stop working");
  } finally {
    restore();
  }
});

test("F-01 using the emailed password-reset link proves the email", async () => {
  const restore = quiet();
  try {
    const c = (await store.addCustomerToDb({ name: "Reset Me", email: "reset.f01@example.com", password: "old-pass-123" })).customer;
    assert.equal(store.verifiedEmailOf(c), "", "password sign-ups start unverified");
    const { createPasswordReset } = require("@/lib/password-resets");
    const token = await createPasswordReset(c.id, c.email);
    const reset = require("@/app/api/customers/reset/route");
    const r = await call(reset.POST, req("/api/customers/reset", { body: { token, password: "new-pass-12345" } }));
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const after = await store.getCustomerByIdFromDb(c.id);
    assert.equal(store.verifiedEmailOf(after), "reset.f01@example.com");
  } finally {
    restore();
  }
});

test("F-01 ownedBy: customer id, or a VERIFIED email; never an unverified one", () => {
  const { ownedBy } = require("@/lib/order-ownership");
  const order = { customerId: "c-1", customer: { email: "a@example.com" } };
  assert.equal(ownedBy(order, { id: "c-1", email: "x@example.com" }), true);
  assert.equal(ownedBy(order, { id: "c-2", email: "A@example.com" }), false, "unverified email");
  assert.equal(ownedBy(order, { id: "c-2", email: "A@example.com", emailVerified: true }), true);
  assert.equal(ownedBy(order, { id: "c-2", email: "A@example.com", provider: "google" }), true);
  assert.equal(ownedBy({ customer: { email: "" } }, { id: "c-2", email: "", emailVerified: true }), false, "empty email never matches");
});

/* ================================================================== F-02 client IP for the admin login */

test("F-02 hasTrustedIpSource: only a configured edge counts", () => {
  const { hasTrustedIpSource } = require("@/lib/rate-limit");
  assert.equal(hasTrustedIpSource({}), false);
  assert.equal(hasTrustedIpSource({ TRUST_PROXY: "0" }), false);
  assert.equal(hasTrustedIpSource({ TRUSTED_PROXY_HOPS: "" }), false);
  for (const env of [{ VERCEL: "1" }, { TRUST_CF: "1" }, { TRUST_X_REAL_IP: "1" }, { TRUST_PROXY: "1" }, { TRUSTED_PROXY_HOPS: "1" }, { TRUSTED_PROXY_HOPS: "2" }]) {
    assert.equal(hasTrustedIpSource(env), true, JSON.stringify(env));
  }
});

test("F-02 production without a trusted IP source logs ONE startup warning", () => {
  const { warnIfNoTrustedIpSource } = require("@/lib/rate-limit");
  const lines = [];
  assert.equal(warnIfNoTrustedIpSource({ NODE_ENV: "development" }, (m) => lines.push(m)), false, "no warning outside production");
  assert.equal(warnIfNoTrustedIpSource({ NODE_ENV: "production", TRUST_PROXY: "1" }, (m) => lines.push(m)), false, "no warning when configured");
  assert.equal(warnIfNoTrustedIpSource({ NODE_ENV: "production" }, (m) => lines.push(m)), true);
  assert.equal(warnIfNoTrustedIpSource({ NODE_ENV: "production" }, (m) => lines.push(m)), false, "only once per process");
  assert.equal(lines.length, 1);
  assert.match(lines[0], /TRUST_PROXY|TRUSTED_PROXY_HOPS/);
});

const login = (email, ip) =>
  call(require("@/app/api/admin/login/route").POST, req("/api/admin/login", { body: { email, password: "wrong-password-1" }, headers: ip ? { "x-forwarded-for": ip } : {} }));

test("F-02 no trusted IP source: the per-IP bucket is not shared by everyone (only the per-email lockout applies)", async () => {
  const restore = quiet();
  try {
    await withEnv({ TRUST_PROXY: undefined, TRUSTED_PROXY_HOPS: undefined, VERCEL: undefined, TRUST_CF: undefined, TRUST_X_REAL_IP: undefined }, async () => {
      // 25 different people / emails: a shared 20-per-15-minutes bucket would answer 429 from the 21st on
      const statuses = [];
      for (let i = 0; i < 25; i++) statuses.push((await login(`person${i}.f02@example.com`)).status);
      assert.ok(statuses.every((s) => s !== 429), statuses.join(","));
      // ...and the owner's address is still protected per email
      const owner = [];
      for (let i = 0; i < 7; i++) owner.push((await login("boss.f02@example.com")).status);
      assert.equal(owner[5], 429, owner.join(","));
    });
  } finally {
    restore();
  }
});

test("F-02 behind a trusted proxy the real client address is used: one address is limited, another is not", async () => {
  const restore = quiet();
  try {
    await withEnv({ TRUST_PROXY: undefined, TRUSTED_PROXY_HOPS: "1", VERCEL: undefined }, async () => {
      const first = [];
      for (let i = 0; i < 22; i++) first.push((await login(`h${i}.f02b@example.com`, "203.0.113.50")).status);
      assert.notEqual(first[19], 429, "20 attempts are allowed");
      assert.equal(first[20], 429, first.join(","));
      // another visitor behind the same proxy is not locked out by that address
      assert.notEqual((await login("fresh.f02b@example.com", "203.0.113.51")).status, 429);
    });
  } finally {
    restore();
  }
});

/* ================================================================== F-03 / F-04 migrations */

test("F-03/F-04 migration probe is derived from the column list, and the list matches db/schema.sql", () => {
  const db = require("@/lib/db");
  const probeColumns = [...db.MIGRATION_PROBE.matchAll(/column_name IN \(([^)]*)\)/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().replace(/'/g, "")));
  assert.equal(probeColumns.length, db.MIGRATION_EXPECTED_COLUMNS, "probe count must equal the number of columns it names");
  assert.equal(new Set(probeColumns).size, probeColumns.length);
  for (const col of ["related_ids", "taste_note", "email_verified", "customer_id", "session_version"]) assert.ok(probeColumns.includes(col), col);
  for (const [table, cols] of Object.entries(db.MIGRATION_COLUMNS)) {
    for (const col of Object.keys(cols)) {
      assert.match(db.RUNTIME_MIGRATIONS, new RegExp(`ALTER TABLE IF EXISTS ${table} ADD COLUMN IF NOT EXISTS ${col} `), `${table}.${col} missing from the runtime upgrade`);
    }
  }
  // every ALTER TABLE ... ADD COLUMN in schema.sql is covered by the runtime upgrade (so an old DB keeps working)
  const schema = fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8");
  const inSchema = [...schema.matchAll(/ALTER TABLE (\w+) ADD COLUMN IF NOT EXISTS (\w+)/g)].map((m) => `${m[1]}.${m[2]}`).sort();
  const inCode = Object.entries(db.MIGRATION_COLUMNS).flatMap(([t, cols]) => Object.keys(cols).map((c) => `${t}.${c}`)).sort();
  assert.deepEqual(inCode, inSchema);
  assert.equal(db.MIGRATION_EXPECTED_COLUMNS, 11);
});

const PG = process.env.LK_TEST_FINAL_PG_URL;
test("F-03/F-04 PG: an old database gets the new columns at runtime, and a migrated one returns the expected probe count", { skip: PG ? false : "set LK_TEST_FINAL_PG_URL to a throwaway database" }, async () => {
  const db = require("@/lib/db");
  const { Client } = require("pg");
  const raw = new Client({ connectionString: PG });
  await raw.connect();
  try {
    await raw.query("DROP TABLE IF EXISTS order_items, orders, coupon_redemptions, coupons, products, categories, lk_kv, admin_credentials, customers, reviews, subscribers, contact_messages, email_campaigns, site_images, lk_uploads CASCADE");
    await raw.query(fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8"));
    // 1. a database built from schema.sql: the probe counts every column, so the upgrade is skipped on cold start
    const probe = (await raw.query(db.MIGRATION_PROBE)).rows[0];
    assert.equal(Number(probe.cols), db.MIGRATION_EXPECTED_COLUMNS);
    assert.equal(probe.idx, true);
    // 2. an OLDER database: the newest columns are missing and the probe notices
    await raw.query("ALTER TABLE products DROP COLUMN related_ids, DROP COLUMN taste_note");
    await raw.query("ALTER TABLE customers DROP COLUMN email_verified");
    assert.equal(Number((await raw.query(db.MIGRATION_PROBE)).rows[0].cols), db.MIGRATION_EXPECTED_COLUMNS - 3);
    // 3. a fresh server process (the upgrade runs once per process, before its first query) adds them again
    const child = spawnSync(
      process.execPath,
      ["--require", path.join(ROOT, "tests", "setup", "register.cjs"), "-e", `
        process.env.DATABASE_URL = ${JSON.stringify(PG)};
        (async () => {
          const pool = require("@/lib/db").getDbPool();
          const { addProductToDb, getProductByIdFromDb } = require("@/lib/products-store");
          await pool.query("SELECT 1");
          const p = { id: "old-db-p", slug: "old-db-p", name: "Old DB", price: 100, status: "Published", relatedIds: ["x"], tasteNote: "mild" };
          await addProductToDb(p);
          const back = await getProductByIdFromDb("old-db-p", { fresh: true });
          console.log(JSON.stringify({ relatedIds: back.relatedIds, tasteNote: back.tasteNote }));
          await pool.end();
        })().catch((e) => { console.error(e); process.exit(1); });`],
      { env: { ...process.env, LK_TEST_KEEP_ENV: "1" }, encoding: "utf8" }
    );
    assert.equal(child.status, 0, child.stderr);
    assert.deepEqual(JSON.parse(child.stdout.trim().split("\n").pop()), { relatedIds: ["x"], tasteNote: "mild" });
    // 4. and now the database is complete: the probe returns the expected count again (no more ALTERs on cold start)
    assert.equal(Number((await raw.query(db.MIGRATION_PROBE)).rows[0].cols), db.MIGRATION_EXPECTED_COLUMNS);
  } finally {
    await raw.end();
  }
});

/* ================================================================== F-05 settings on the money path */

test("F-05 priceCart reads store settings fresh: a change made by another instance applies at once", async () => {
  const restore = quiet();
  try {
    const { getStoreSettingsFromDb } = require("@/lib/store-settings");
    const { priceCart } = require("@/lib/pricing");
    await setWildStock(50);
    await updateStoreSettingsInDb({ codEnabled: true });
    const primed = await getStoreSettingsFromDb(); // warms this process's 30 s cache with COD ON
    assert.equal(primed.codEnabled, true);
    // another instance turns COD off: it writes to the shared store, this process's cache is NOT invalidated
    await kv.kvPut("settings", { id: "store", ...primed, codEnabled: false, updatedAt: new Date().toISOString() });
    assert.equal((await getStoreSettingsFromDb()).codEnabled, true, "precondition: the cached read is stale");
    const priced = await priceCart([{ id: WILD, quantity: 1, weight: "500 g" }], undefined, { paymentMethod: "cod", state: "Tamil Nadu", phone: "9000030001", email: "f05@example.com" });
    assert.equal(priced.ok, false);
    assert.equal(priced.code, "cod_disabled");
    await updateStoreSettingsInDb({ codEnabled: true });
  } finally {
    restore();
  }
});

/* ================================================================== F-06 shared rate limiter */

test("F-06 the Postgres rate limiter is chosen automatically on serverless / multi-instance hosts with a database", () => {
  const { rateLimitStoreMode } = require("@/lib/rate-limit");
  assert.equal(rateLimitStoreMode({}), "memory");
  assert.equal(rateLimitStoreMode({ DATABASE_URL: "postgres://x" }), "memory", "single process: memory is right");
  assert.equal(rateLimitStoreMode({ VERCEL: "1" }), "memory", "serverless without a database cannot use it");
  assert.equal(rateLimitStoreMode({ VERCEL: "1", DATABASE_URL: "postgres://x" }), "postgres");
  assert.equal(rateLimitStoreMode({ NODE_APP_INSTANCE: "0", DATABASE_URL: "postgres://x" }), "postgres");
  assert.equal(rateLimitStoreMode({ MULTI_INSTANCE: "1", DB_PASSWORD: "x" }), "postgres");
  assert.equal(rateLimitStoreMode({ RATE_LIMIT_STORE: "postgres" }), "postgres");
  assert.equal(rateLimitStoreMode({ RATE_LIMIT_STORE: "memory", VERCEL: "1", DATABASE_URL: "postgres://x" }), "memory", "explicit opt-out");
});

test("F-06 create-order, orders, reorder and cart-capture use the distributed limiter", () => {
  for (const f of ["create-order", "orders", "reorder", "cart-capture"]) {
    const src = fs.readFileSync(path.join(ROOT, "src", "app", "api", f, "route.ts"), "utf8");
    assert.match(src, /await rateLimitDistributed\(/, f);
    assert.doesNotMatch(src, /[^a-zA-Z]rateLimit\(req/, `${f} still uses the per-process limiter`);
  }
});

/* ================================================================== F-07 payment_pending consent */

test("F-07 create-order messages only a number with a confirmed opt-in or the signed-in customer's own number", async () => {
  const restore = quiet();
  try {
    const razorpay = require("@/lib/razorpay");
    let n = 0;
    razorpay.getRazorpayClient = () => ({ orders: { create: async (o) => ({ id: `order_f07_${++n}`, amount: o.amount, currency: "INR" }) } });
    const contacts = require("@/lib/contacts");
    const { POST } = require("@/app/api/create-order/route");
    await setWildStock(50);
    const queuedFor = async (phone) => (await kv.kvList("wa_queue")).filter((q) => String(q.phone || "").endsWith(phone) && q.ruleId === "r_payment_recovery");
    const items = [{ id: WILD, quantity: 1, weight: "500 g" }];
    const start = async (phone, cookies = {}) => {
      const r = await call(POST, req("/api/create-order", { body: { customer: customer({ phone, email: `p${phone}@example.com` }), items }, cookies }));
      assert.equal(r.status, 200, JSON.stringify(r.json));
      await sleep(80); // the reminder is queued without waiting for the response
    };

    // 1. a stranger's number typed into the public checkout: nothing is queued
    await start("9000070001");
    assert.equal((await queuedFor("9000070001")).length, 0, "never message an unverified arbitrary number");

    // 2. an unconfirmed web opt-in is not enough
    await contacts.upsertContact({ phone: "9000070002", optIn: true, confirmed: false, source: "test" });
    await start("9000070002");
    assert.equal((await queuedFor("9000070002")).length, 0);

    // 3. a confirmed opt-in is messaged
    await contacts.upsertContact({ phone: "9000070003", optIn: true, confirmed: true, source: "test" });
    await start("9000070003");
    assert.equal((await queuedFor("9000070003")).length, 1);

    // 4. confirmed but STOPped: not messaged
    await contacts.upsertContact({ phone: "9000070004", optIn: true, confirmed: true, source: "test" });
    await contacts.setOptOut("9000070004", true, "test");
    await start("9000070004");
    assert.equal((await queuedFor("9000070004")).length, 0);

    // 5. the signed-in customer's own number is messaged; someone else's number typed while signed in is not
    const me = (await store.addCustomerToDb({ name: "Signed In", email: "f07.me@example.com", phone: "9000070005", password: "secret123" })).customer;
    await start("9000070005", custCookie(me));
    assert.equal((await queuedFor("9000070005")).length, 1);
    await start("9000070006", custCookie(me));
    assert.equal((await queuedFor("9000070006")).length, 0);
  } finally {
    restore();
  }
});

/* ================================================================== F-08 unsubscribe */

test("F-08 one-click unsubscribe POSTs from a shared mail-provider address are never refused; invalid tokens are limited", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/unsubscribe/route");
    const { unsubscribeUrl } = require("@/lib/notify-email-consent");
    const shared = { "x-forwarded-for": "198.51.100.77" }; // one provider address, many recipients
    await withEnv({ TRUST_PROXY: "1" }, async () => {
      for (let i = 0; i < 40; i++) {
        const r = await POST(req(unsubscribeUrl(`recipient${i}.f08@example.com`), { method: "POST", headers: shared }));
        assert.equal(r.status, 200, `recipient ${i}`);
      }
      // the same signed link replayed over and over is limited per token
      const link = unsubscribeUrl("replay.f08@example.com");
      const codes = [];
      for (let i = 0; i < 62; i++) codes.push((await POST(req(link, { method: "POST", headers: { "x-forwarded-for": `198.51.100.${100 + (i % 50)}` } }))).status);
      assert.ok(codes.slice(0, 60).every((c) => c === 200), codes.join(","));
      assert.equal(codes[61], 429, "per-token limit");
      // guessing tokens is limited per client address
      const bad = [];
      for (let i = 0; i < 32; i++) bad.push((await POST(req("/api/unsubscribe?e=YQ&t=nope", { method: "POST", headers: { "x-forwarded-for": "198.51.100.200" } }))).status);
      assert.equal(bad[0], 400);
      assert.equal(bad[31], 429);
    });
  } finally {
    restore();
  }
});

/* ================================================================== F-09 next/image hosts */

test("F-09 next/image remote hosts: none by default, only an explicit IMAGE_HOSTS list, never a wildcard", async () => {
  const cfg = await import(path.join(ROOT, "next.config.mjs"));
  assert.deepEqual(cfg.imageRemotePatterns(""), []);
  assert.deepEqual(cfg.imageRemotePatterns("abc.supabase.co, CDN.example.com ,*.img.example.com"), [
    { protocol: "https", hostname: "abc.supabase.co" },
    { protocol: "https", hostname: "cdn.example.com" },
    { protocol: "https", hostname: "*.img.example.com" },
  ]);
  assert.deepEqual(cfg.imageRemotePatterns("**,*,https://evil.com,evil.com/path,a..b"), [], "wildcards and URLs are refused");
  const conf = cfg.default("phase-development-server");
  assert.ok(!JSON.stringify(conf.images.remotePatterns).includes("**"));
  const { isRemoteImage } = require("@/lib/image-src");
  assert.equal(isRemoteImage("https://x.example/a.jpg"), true);
  assert.equal(isRemoteImage("/uploads/a.jpg"), false);
});

/* ================================================================== F-10 claims */

test("F-10 no purity / health / farm claims in customer-facing copy (none are confirmed by the client)", () => {
  const layout = fs.readFileSync(path.join(ROOT, "src", "app", "layout.tsx"), "utf8");
  assert.doesNotMatch(layout.match(/const description = `[^`]*`/)[0], /pure|100%|organic|natural|health/i);
  const banned = /\b(pure|purity|purest|100\s?%|organic|natural|immunity|immune|healthy|farm|farms|farmer)\b/i;
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (["admin", "api", "fonts"].includes(e.name) || p.includes(path.join("components", "admin"))) continue;
        walk(p);
      } else if (/\.(tsx?|json)$/.test(e.name)) files.push(p);
    }
  };
  walk(path.join(ROOT, "src", "app"));
  walk(path.join(ROOT, "src", "components"));
  walk(path.join(ROOT, "src", "data"));
  files.push(path.join(ROOT, "src", "lib", "site-content.ts"));
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, "utf8").split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\/\*|\*)/.test(line)) return; // comments are not customer-facing
      if (banned.test(line)) hits.push(`${path.relative(ROOT, f)}:${i + 1}: ${line.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(hits, []);
  const { BLOG_CATEGORIES } = require("@/lib/site-content");
  assert.ok(!BLOG_CATEGORIES.some((c) => /farm/i.test(c)), "no 'From the Farm' category: LK has not claimed a farm");
  const adminBlog = fs.readFileSync(path.join(ROOT, "src", "app", "admin", "blog", "page.tsx"), "utf8");
  assert.doesNotMatch(adminBlog, /From the Farm/);
});

/* ================================================================== F-11 bestsellers */

test("F-11 bestsellers count only Paid or Delivered orders, need 5 units, and are cached for 10 minutes", async () => {
  const restore = quiet();
  try {
    const best = require("@/lib/bestsellers");
    const { GET } = require("@/app/api/bestsellers/route");
    const line = (id, quantity) => [{ id, name: id, weight: "500 g", price: 100, image: "", quantity, lineTotal: 100 * quantity }];
    const add = (id, quantity, over) => insertOrderOnce(guestOrder(`b${Math.random()}@example.com`, "9100000100", { items: line(id, quantity), ...over }));
    const ids = async () => (await call(GET, req("/api/bestsellers", { method: "GET" }))).json.productIds;
    best.resetBestsellerCache();
    // a visitor manufactures the label with unpaid COD orders, a failed payment and a cancelled order
    await add("p-fake", 10, { paymentStatus: "Pending" });
    await add("p-fake", 10, { paymentMethod: "Online (Razorpay)", paymentStatus: "Failed" });
    await add("p-fake", 10, { paymentStatus: "Paid", status: "Cancelled" });
    assert.deepEqual(await ids(), [], "nothing counts yet");
    // real sales: Paid online, Delivered COD
    await add("p-paid", 3, { paymentMethod: "Online (Razorpay)", paymentStatus: "Paid" });
    await add("p-paid", 2, { paymentMethod: "Online (Razorpay)", paymentStatus: "Paid" });
    await add("p-cod", 5, { paymentStatus: "Pending", status: "Delivered" });
    await add("p-few", 4, { paymentStatus: "Paid" });
    best.resetBestsellerCache();
    const listed = await ids();
    assert.deepEqual([...listed].sort(), ["p-cod", "p-paid"], "5 units each; 4 units is below the floor; unpaid / failed / cancelled never count");
    // cached server-side: new sales do not show for 10 minutes
    await add("p-late", 9, { paymentStatus: "Paid" });
    assert.ok(!(await ids()).includes("p-late"), "served from the 10 minute cache");
    assert.ok(!(await best.getBestsellerIds(Date.now() + 9 * 60_000)).includes("p-late"));
    assert.ok((await best.getBestsellerIds(Date.now() + 11 * 60_000)).includes("p-late"), "refreshed after the TTL");
    assert.equal(best.BESTSELLER_MIN_UNITS, 5);
    assert.equal(best.BESTSELLER_TTL_MS, 600_000);
    best.resetBestsellerCache();
  } finally {
    restore();
  }
});

/* ================================================================== F-12 site URL */

test("F-12 siteUrlProblem: production needs NEXT_PUBLIC_APP_URL unless ALLOW_LOCALHOST_SITE_URL=1", () => {
  const { siteUrlProblem } = require("@/config/site-url-check");
  assert.equal(siteUrlProblem({ NODE_ENV: "development" }), null);
  assert.equal(siteUrlProblem({ NODE_ENV: "production", NEXT_PUBLIC_APP_URL: "https://lk.example.in" }), null);
  assert.equal(siteUrlProblem({ NODE_ENV: "production", NEXT_PUBLIC_APP_URL: "  " }) !== null, true);
  assert.match(siteUrlProblem({ NODE_ENV: "production" }), /NEXT_PUBLIC_APP_URL/);
  assert.equal(siteUrlProblem({ NODE_ENV: "production", ALLOW_LOCALHOST_SITE_URL: "1" }), null);
  assert.notEqual(siteUrlProblem({ NODE_ENV: "production", ALLOW_LOCALHOST_SITE_URL: "true" }), null, "only the exact value 1 opts out");
});

test("F-12 the production BUILD fails without NEXT_PUBLIC_APP_URL (and passes with the variable or the opt-out)", async () => {
  const cfg = await import(path.join(ROOT, "next.config.mjs"));
  await withEnv({ NEXT_PUBLIC_APP_URL: undefined, ALLOW_LOCALHOST_SITE_URL: undefined }, async () => {
    assert.throws(() => cfg.default("phase-production-build"), /NEXT_PUBLIC_APP_URL/);
    assert.doesNotThrow(() => cfg.default("phase-development-server"));
    assert.doesNotThrow(() => cfg.default("phase-production-server"), "the build check is not a start check");
  });
  await withEnv({ NEXT_PUBLIC_APP_URL: "https://lk.example.in", ALLOW_LOCALHOST_SITE_URL: undefined }, async () => assert.doesNotThrow(() => cfg.default("phase-production-build")));
  await withEnv({ NEXT_PUBLIC_APP_URL: undefined, ALLOW_LOCALHOST_SITE_URL: "1" }, async () => assert.doesNotThrow(() => cfg.default("phase-production-build")));
});

test("F-12 importing the brand config never throws (the check runs once at start, not per page / route load)", () => {
  const out = spawnSync(
    process.execPath,
    ["--require", path.join(ROOT, "tests", "setup", "register.cjs"), "-e", "console.log(require('@/config/brand').BRAND.siteUrl)"],
    { env: { ...process.env, NODE_ENV: "production", NEXT_PUBLIC_APP_URL: "", ALLOW_LOCALHOST_SITE_URL: "" }, encoding: "utf8" }
  );
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /http:\/\/localhost:3000/);
});

test("F-12 the server refuses to start in production without NEXT_PUBLIC_APP_URL (instrumentation register), once", async () => {
  const restore = quiet();
  try {
    const { register } = require("@/instrumentation");
    await withEnv({ NEXT_RUNTIME: "nodejs", NODE_ENV: "production", NEXT_PHASE: undefined, NEXT_PUBLIC_APP_URL: undefined, ALLOW_LOCALHOST_SITE_URL: undefined, TRUST_PROXY: "1" }, async () => {
      await assert.rejects(() => register(), /NEXT_PUBLIC_APP_URL/);
    });
    await withEnv({ NEXT_RUNTIME: "nodejs", NODE_ENV: "production", NEXT_PHASE: undefined, NEXT_PUBLIC_APP_URL: "https://lk.example.in", TRUST_PROXY: "1", AUTOMATION_TICKER: "off" }, async () => {
      await register();
    });
    await withEnv({ NEXT_RUNTIME: "nodejs", NODE_ENV: "production", NEXT_PHASE: "phase-production-build", NEXT_PUBLIC_APP_URL: undefined }, async () => {
      await register(); // the build has its own check (next.config.mjs)
    });
  } finally {
    restore();
  }
});

/* ================================================================== F-13 idempotency key bound to the request */

test("F-13 a COD idempotency key cannot return a different order: other phone or other cart -> 409", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(100);
    const { POST } = require("@/app/api/orders/route");
    const place = (phone, quantity, key) =>
      call(POST, req("/api/orders", { body: { paymentMethod: "Cash on Delivery", idempotencyKey: key, items: [{ id: WILD, quantity, weight: "500 g" }], customer: customer({ phone, email: `f13.${phone}@example.com` }) } }));
    const first = await place("9000130001", 1, "key-f13-aaaaaaaa");
    assert.equal(first.status, 201, JSON.stringify(first.json));
    const retry = await place("9000130001", 1, "key-f13-aaaaaaaa");
    assert.equal(retry.status, 200);
    assert.equal(retry.json.duplicate, true);
    assert.equal(retry.json.order.id, first.json.order.id);
    const otherPhone = await place("9000130002", 1, "key-f13-aaaaaaaa");
    assert.equal(otherPhone.status, 409);
    assert.equal(otherPhone.json.code, "invalid_idempotency_key");
    assert.equal(JSON.stringify(otherPhone.json).includes(first.json.order.id), false, "the other order must not be echoed");
    const otherCart = await place("9000130001", 2, "key-f13-aaaaaaaa");
    assert.equal(otherCart.status, 409);
  } finally {
    restore();
  }
});

/* ================================================================== F-14 delete vs cancel race */

test("F-14 a concurrent cancel and delete put the stock back exactly once", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(40);
    const orders = require("@/app/api/orders/route");
    const placed = await call(orders.POST, req("/api/orders", { body: { paymentMethod: "Cash on Delivery", items: [{ id: WILD, quantity: 3, weight: "500 g" }], customer: customer({ phone: "9000140001", email: "f14@example.com" }) } }));
    assert.equal(placed.status, 201, JSON.stringify(placed.json));
    const id = placed.json.order.id;
    assert.equal(await wildStock(), 37);
    // move it to Packed (stock still held) so both a cancel and a delete are legal
    await call(orders.PUT, req("/api/orders", { method: "PUT", body: { id, status: "Packed" }, cookies: owner() }));
    const [a, b] = await Promise.all([
      call(orders.PUT, req("/api/orders", { method: "PUT", body: { id, status: "Cancelled" }, cookies: owner() })),
      call(orders.DELETE, req(`/api/orders?id=${id}`, { method: "DELETE", cookies: owner() })),
    ]);
    assert.ok([a.status, b.status].some((s) => s === 200), `${a.status} ${b.status}`);
    assert.equal(await wildStock(), 40, `stock must be restored exactly once (got ${await wildStock()}; PUT ${a.status}, DELETE ${b.status})`);
  } finally {
    restore();
  }
});

test("F-14 delete restocks a held order once and keeps a delivered order's stock counted as sold", async () => {
  const restore = quiet();
  try {
    await updateStoreSettingsInDb({ codEnabled: true });
    await setWildStock(30);
    const orders = require("@/app/api/orders/route");
    const place = async (phone) => (await call(orders.POST, req("/api/orders", { body: { paymentMethod: "Cash on Delivery", items: [{ id: WILD, quantity: 2, weight: "500 g" }], customer: customer({ phone, email: `f14.${phone}@example.com` }) } }))).json.order.id;
    const held = await place("9000140011");
    assert.equal(await wildStock(), 28);
    assert.equal((await call(orders.DELETE, req(`/api/orders?id=${held}`, { method: "DELETE", cookies: owner() }))).status, 200);
    assert.equal(await wildStock(), 30);
    const sold = await place("9000140012");
    for (const status of ["Processing", "Packed", "Shipped", "Delivered"]) await call(orders.PUT, req("/api/orders", { method: "PUT", body: { id: sold, status }, cookies: owner() }));
    assert.equal(await wildStock(), 28);
    assert.equal((await call(orders.DELETE, req(`/api/orders?id=${sold}`, { method: "DELETE", cookies: owner() }))).status, 200);
    assert.equal(await wildStock(), 28, "delivered jars left the shelf for good");
  } finally {
    restore();
  }
});

/* ================================================================== F-15 cache single flight */

test("F-15 invalidate() followed by a new load keeps single-flight: the old load does not clear the new in-flight entry", async () => {
  const { cached, invalidate, cacheStats } = require("@/lib/cache");
  let calls = 0;
  const releases = [];
  const loader = () => new Promise((resolve) => { calls++; releases.push(() => resolve(`v${calls}`)); });
  const a = cached("products", "f15", { ttlSeconds: 60 }, loader); // load 1 (becomes stale)
  invalidate("products");
  const b = cached("products", "f15", { ttlSeconds: 60 }, loader); // load 2, started after the write
  assert.equal(calls, 2);
  releases[0](); // the OLD load finishes first
  await a;
  const c = cached("products", "f15", { ttlSeconds: 60 }, loader); // must join load 2, not start a third
  assert.equal(calls, 2, "a third loader call means single flight was defeated");
  assert.equal(cacheStats().inflight, 1);
  releases[1]();
  assert.equal(await b, "v2");
  assert.equal(await c, "v2");
  invalidate("products");
});

/* ================================================================== F-18 track / customer cart */

test("F-18 /api/track ignores a session revoked by a password reset; /api/customers/cart is rate limited", async () => {
  const restore = quiet();
  try {
    const c = (await store.addCustomerToDb({ name: "Track Me", email: "f18@example.com", phone: "9000180001", password: "secret123" })).customer;
    const { POST } = require("@/app/api/track/route");
    const body = { type: "wishlist", slugs: ["lk-wild-forest-honey"] };
    const ok = await call(POST, req("/api/track", { body, cookies: custCookie(c) }));
    assert.equal(ok.json.tracked, true);
    const oldCookies = custCookie(c);
    await store.bumpCustomerSessionVersion(c.id);
    const revoked = await call(POST, req("/api/track", { body, cookies: oldCookies }));
    assert.equal(revoked.json.tracked, false, "a revoked session must not track");

    const cart = require("@/app/api/customers/cart/route");
    const fresh = custCookie(await store.getCustomerByIdFromDb(c.id));
    const codes = [];
    for (let i = 0; i < 62; i++) codes.push((await call(cart.POST, req("/api/customers/cart", { body: { items: [] }, cookies: fresh, headers: { "x-forwarded-for": "198.51.100.18" } }))).status);
    assert.equal(codes[0], 200);
    assert.equal(codes[61], 429);
    const src = fs.readFileSync(path.join(ROOT, "src", "app", "api", "customers", "cart", "route.ts"), "utf8");
    assert.doesNotMatch(src, /Number\(i\.unitPrice\)/, "a browser-supplied price is not stored");
  } finally {
    restore();
  }
});

/* ================================================================== F-19 / F-20 */

test("F-19 the reorder contact field takes a mobile number OR an email: no email-only keyboard", () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "components", "shop", "Reorder.tsx"), "utf8");
  assert.doesNotMatch(src, /inputMode="email"/);
  assert.match(src, /inputMode="text"/);
  assert.match(src, /autoComplete="username"/);
});

test("F-20 a report-only Content-Security-Policy is sent and allows Razorpay", async () => {
  const cfg = await import(path.join(ROOT, "next.config.mjs"));
  const rules = await cfg.default("phase-development-server").headers();
  const all = rules[0].headers.find((h) => h.key === "Content-Security-Policy-Report-Only");
  assert.ok(all, "report-only CSP header present");
  assert.match(all.value, /checkout\.razorpay\.com/);
  assert.match(all.value, /api\.razorpay\.com/);
  assert.ok(!rules[0].headers.some((h) => h.key === "Content-Security-Policy"), "not enforced yet: it would risk breaking checkout");
});
