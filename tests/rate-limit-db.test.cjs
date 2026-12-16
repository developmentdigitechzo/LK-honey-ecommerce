/**
 * Postgres fixed-window rate limiter (RATE_LIMIT_STORE=postgres).
 *  - dbWindowHit against an in-memory fake of the UPSERT (always runs)
 *  - the real table and concurrency against Postgres (needs LK_TEST_PG_URL)
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const URL = process.env.LK_TEST_PG_URL;
const opts = { skip: URL ? false : "set LK_TEST_PG_URL to run the PostgreSQL tests" };
if (URL) process.env.DATABASE_URL = URL;

test("dbWindowHit counts per window and reports seconds until the window ends (fake db)", async () => {
  const { dbWindowHit } = require("@/lib/rate-limit");
  const rows = new Map();
  const fake = {
    async query(text, params) {
      if (/CREATE TABLE/i.test(text) || /DELETE/i.test(text)) return { rows: [] };
      const k = `${params[0]}|${params[1]}`;
      rows.set(k, (rows.get(k) || 0) + 1);
      return { rows: [{ hits: rows.get(k) }] };
    },
  };
  const t0 = 1_000_000 * 60_000; // aligned to a minute
  assert.deepEqual(await dbWindowHit(fake, "login:1.1.1.1", 60_000, t0 + 1000), { hits: 1, retryAfter: 59 });
  assert.equal((await dbWindowHit(fake, "login:1.1.1.1", 60_000, t0 + 2000)).hits, 2);
  assert.equal((await dbWindowHit(fake, "login:2.2.2.2", 60_000, t0 + 2000)).hits, 1, "keys are independent");
  assert.equal((await dbWindowHit(fake, "login:1.1.1.1", 60_000, t0 + 61_000)).hits, 1, "new window starts again at 1");
});

test("rateLimitShared uses the DB window across 'instances' and blocks after max", opts, async () => {
  process.env.RATE_LIMIT_STORE = "postgres";
  const { getDbPool } = require("@/lib/db");
  const { rateLimitShared, resetRateLimitShared, RATE_LIMIT_TABLE_SQL } = require("@/lib/rate-limit");
  await getDbPool().query(RATE_LIMIT_TABLE_SQL);
  await getDbPool().query("DELETE FROM lk_rate_limits");
  const req = { headers: { get: () => null } };
  const name = "dbtest-" + Date.now();
  // 12 concurrent calls, limit 5: exactly 5 pass, 7 get 429 (atomic counter)
  const results = await Promise.all(Array.from({ length: 12 }, () => rateLimitShared(req, name, 5, 60_000, "x")));
  // the in-memory limiter in this process also counts, so the same 5 pass from both layers
  assert.equal(results.filter((r) => r === null).length, 5);
  const blocked = results.find((r) => r);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("Retry-After")) >= 1);
  await resetRateLimitShared(req, name, "x");
  assert.equal(await rateLimitShared(req, name, 5, 60_000, "x"), null, "reset clears both stores");
  delete process.env.RATE_LIMIT_STORE;
});

test("DB window is shared by a second pool (simulates another server instance)", opts, async () => {
  const { Pool } = require("pg");
  const { dbWindowHit } = require("@/lib/rate-limit");
  const other = new Pool({ connectionString: URL, max: 2 });
  const { getDbPool } = require("@/lib/db");
  try {
    const key = "shared-" + Date.now();
    const a = await dbWindowHit(getDbPool(), key, 60_000);
    const b = await dbWindowHit(other, key, 60_000);
    assert.equal(a.hits, 1);
    assert.equal(b.hits, 2);
  } finally {
    await other.end();
  }
});
