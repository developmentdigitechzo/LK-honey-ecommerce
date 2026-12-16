import { Pool, PoolConfig } from "pg";

let pool: Pool | null = null;

const intEnv = (env: Record<string, string | undefined>, name: string, fallback: number, min = 0): number => {
  const n = Number(env[name]);
  return Number.isFinite(n) && env[name] !== undefined && env[name] !== "" ? Math.max(min, Math.floor(n)) : fallback;
};

/** True for PgBouncer / Supavisor transaction-mode endpoints (Supabase pooler port 6543, or ?pgbouncer=true). */
export function isTransactionPooler(dbUrl: string | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (env.PG_POOLER === "transaction") return true;
  if (env.PG_POOLER === "session" || env.PG_POOLER === "direct") return false;
  return !!dbUrl && (/[:@][^/@]*:6543(\/|\?|$)/.test(dbUrl) || /[?&]pgbouncer=true/i.test(dbUrl));
}

/**
 * Pool sizing / timeouts, all overridable by env. Defaults:
 *  - serverless (VERCEL): max 3 per instance (many instances x few connections, behind a pooler), 10 s idle, instances may exit when idle.
 *  - long-running (VPS / PM2 / Passenger): max 10, 30 s idle.
 * PG_POOL_MAX, PG_IDLE_TIMEOUT_MS, PG_CONNECT_TIMEOUT_MS (wait for a free connection; fail fast instead of piling up),
 * PG_STATEMENT_TIMEOUT_MS (server side, 0 = off), PG_QUERY_TIMEOUT_MS (client side), PG_MAX_USES (recycle a connection).
 * With a transaction pooler the server-side statement_timeout startup parameter is NOT sent (PgBouncer rejects
 * unknown startup parameters); the client-side query timeout still applies. Set PG_STATEMENT_TIMEOUT_MS explicitly
 * to force it (e.g. when the role has its own default via ALTER ROLE ... SET statement_timeout).
 */
export function poolOptionsFor(dbUrl: string | undefined, env: Record<string, string | undefined> = process.env): PoolConfig {
  const serverless = !!env.VERCEL;
  const pooled = isTransactionPooler(dbUrl, env);
  const explicitStatement = env.PG_STATEMENT_TIMEOUT_MS !== undefined && env.PG_STATEMENT_TIMEOUT_MS !== "";
  const statementMs = intEnv(env, "PG_STATEMENT_TIMEOUT_MS", 15000);
  const opts: PoolConfig = {
    max: intEnv(env, "PG_POOL_MAX", serverless ? 3 : 10, 1),
    idleTimeoutMillis: intEnv(env, "PG_IDLE_TIMEOUT_MS", serverless ? 10000 : 30000),
    connectionTimeoutMillis: intEnv(env, "PG_CONNECT_TIMEOUT_MS", 8000, 1),
    query_timeout: intEnv(env, "PG_QUERY_TIMEOUT_MS", 20000),
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    maxUses: intEnv(env, "PG_MAX_USES", 7500, 0),
    allowExitOnIdle: serverless,
    application_name: "lk-honey-web",
  };
  if (statementMs > 0 && (!pooled || explicitStatement)) opts.statement_timeout = statementMs;
  if (!pooled) opts.idle_in_transaction_session_timeout = intEnv(env, "PG_IDLE_IN_TX_TIMEOUT_MS", 30000);
  return opts;
}

/** True when an error means "no connection available / DB overloaded" (pool exhausted, connect timeout, too many clients). */
export function isDbBusyError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  const msg = String(e?.message || "");
  return (
    /timeout exceeded when trying to connect|Connection terminated|too many clients|remaining connection slots|query read timeout|MaxClientsInSessionMode|max clients reached/i.test(msg) ||
    ["53300", "57P01", "57P03", "ECONNRESET", "ETIMEDOUT", "ECONNREFUSED"].includes(String(e?.code))
  );
}

/** Pool counters for health checks / logs. */
export function poolStats() {
  return pool ? { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount, max: (pool as any).options?.max } : null;
}

export function getDbPool(): Pool | null {
  if (pool) return pool;

  const dbUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL;
  const dbPassword = process.env.DB_PASSWORD;

  // If neither connection URL nor password is provided, skip DB
  if (!dbUrl && !dbPassword) {
    return null;
  }

  try {
    const sslConfig = sslConfigFor(dbUrl, process.env);

    if (dbUrl) {
      let normalizedUrl = dbUrl.trim();
      // Only rewrite @localhost when not using a Unix socket (?host=/...)
      if (!normalizedUrl.includes("host=/")) {
        normalizedUrl = normalizedUrl.replace(/@localhost(:|\/)/i, "@127.0.0.1$1");
      }

      const config: PoolConfig = {
        connectionString: normalizedUrl,
        ssl: sslConfig,
        ...poolOptionsFor(normalizedUrl),
      };

      pool = new Pool(config);
    } else if (dbPassword) {
      let host = (process.env.DB_HOST || "127.0.0.1").trim();
      if (host.toLowerCase() === "localhost") {
        host = "127.0.0.1";
      }
      const port = parseInt(process.env.DB_PORT || "5432", 10);
      const database = (process.env.DB_NAME || "lk_honey").trim();
      const user = (process.env.DB_USER || "lk_honey").trim();
      const cleanPassword = dbPassword.trim().replace(/^["']|["']$/g, "");

      pool = new Pool({
        host,
        port,
        database,
        user,
        password: cleanPassword,
        ssl: sslConfig,
        ...poolOptionsFor(undefined),
      });
    }

    if (pool) {
      pool.on("error", (err) => {
        console.error("Unexpected error on idle PostgreSQL client:", err);
      });
      installMigrationGate(pool);
    }

    return pool;
  } catch (err) {
    console.error("Failed to initialize PostgreSQL pool:", err);
    return null;
  }
}

/**
 * SSL for the Postgres connection. Keep in sync with scripts/db-setup.mjs (`sslFor`); a test checks both agree.
 * SSL (without CA pinning) for Supabase hosts, DB_SSL=true|require, or on Vercel.
 */
export function sslConfigFor(dbUrl: string | undefined, env: Record<string, string | undefined>): { rejectUnauthorized: false } | undefined {
  const on =
    (!!dbUrl && (dbUrl.includes("supabase.co") || dbUrl.includes("pooler.supabase.com"))) ||
    env.DB_SSL === "true" ||
    env.DB_SSL === "require" ||
    !!env.VERCEL;
  return on ? { rejectUnauthorized: false } : undefined;
}

/**
 * Additive, idempotent schema upgrades applied once per process before the first query, so a deploy of
 * newer code on a database created from an older db/schema.sql keeps working. Tables that do not exist yet
 * are skipped (npm run db:setup creates them with these columns).
 */
const RUNTIME_MIGRATIONS = `
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS customer_id VARCHAR(50) DEFAULT NULL;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN DEFAULT NULL;
ALTER TABLE IF EXISTS orders ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(120) DEFAULT NULL;
ALTER TABLE IF EXISTS coupons ADD COLUMN IF NOT EXISTS show_on_site BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS coupons ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE IF EXISTS coupon_redemptions ADD COLUMN IF NOT EXISTS phone_key VARCHAR(20) DEFAULT NULL;
ALTER TABLE IF EXISTS coupon_redemptions ADD COLUMN IF NOT EXISTS email_key VARCHAR(200) DEFAULT NULL;
ALTER TABLE IF EXISTS customers ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_idempotency_key ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(LOWER(customer_email));
    UPDATE orders SET stock_deducted = FALSE WHERE stock_deducted IS NULL AND review_reason LIKE '%Stock was NOT reduced%';
  END IF;
  IF to_regclass('public.coupon_redemptions') IS NOT NULL THEN
    UPDATE coupon_redemptions SET phone_key = SUBSTRING(customer_key FROM 3) WHERE phone_key IS NULL AND customer_key LIKE 'p:%';
    UPDATE coupon_redemptions SET email_key = SUBSTRING(customer_key FROM 3) WHERE email_key IS NULL AND customer_key LIKE 'e:%';
  END IF;
END $$;`;

/**
 * Cheap check first: when every column / index the upgrade adds already exists, skip it. The upgrade's ALTER TABLE
 * statements take an ACCESS EXCLUSIVE lock even when they change nothing, which is a problem when many serverless
 * instances cold-start together on a sale day. DB_SKIP_RUNTIME_MIGRATIONS=1 skips it outright (after `npm run db:setup`).
 */
const MIGRATION_PROBE = `
SELECT
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = current_schema() AND (
     (table_name = 'orders' AND column_name IN ('customer_id', 'stock_deducted', 'idempotency_key')) OR
     (table_name = 'coupons' AND column_name IN ('show_on_site', 'starts_at')) OR
     (table_name = 'coupon_redemptions' AND column_name IN ('phone_key', 'email_key')) OR
     (table_name = 'customers' AND column_name = 'session_version'))) AS cols,
  to_regclass('uq_orders_idempotency_key') IS NOT NULL AS idx`;

function installMigrationGate(p: Pool) {
  let ready: Promise<void> | null = null;
  let retryAfter = 0;
  const origQuery = p.query.bind(p) as any;
  const origConnect = p.connect.bind(p) as any;
  const run = async () => {
    if (process.env.DB_SKIP_RUNTIME_MIGRATIONS === "1") return;
    const probe = await origQuery(MIGRATION_PROBE);
    const row = probe.rows[0];
    if (Number(row?.cols) === 9 && row?.idx === true) return;
    await origQuery(`SET LOCAL lock_timeout = '5s'; ${RUNTIME_MIGRATIONS}`);
  };
  const gate = () => {
    if (ready) return ready;
    if (Date.now() < retryAfter) return Promise.resolve();
    const attempt: Promise<void> = run().then(
      () => undefined,
      (e: any) => {
        // Not fatal: the app keeps working on the existing schema. Retry later instead of never (e.g. the DB was
        // briefly unreachable at boot), but at most once per 30 s so a broken DB is not hammered.
        console.error("[db] runtime schema upgrade skipped:", e?.message);
        retryAfter = Date.now() + 30_000;
        if (ready === attempt) ready = null;
      }
    );
    ready = attempt;
    return attempt;
  };
  (p as any).query = (...args: any[]) => {
    if (typeof args[args.length - 1] === "function") return origQuery(...args); // callback style: not used here
    return gate().then(() => origQuery(...args));
  };
  (p as any).connect = (...args: any[]) => {
    if (typeof args[0] === "function") return origConnect(...args);
    return gate().then(() => origConnect());
  };
}

export async function queryDb<T = any>(text: string, params?: any[]): Promise<T[]> {
  const p = getDbPool();
  if (!p) return [];
  try {
    const res = await p.query(text, params);
    return res.rows;
  } catch (err) {
    console.error("Database query error:", err);
    return [];
  }
}


/** Runs `fn` inside a transaction on one pooled client (BEGIN/COMMIT, ROLLBACK on error). */
export async function withTransaction<T>(fn: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const p = getDbPool();
  if (!p) throw new Error("No database configured");
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
