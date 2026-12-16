import { Pool, PoolConfig } from "pg";

let pool: Pool | null = null;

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
        max: process.env.VERCEL ? 3 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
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
        max: process.env.VERCEL ? 3 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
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

function installMigrationGate(p: Pool) {
  let ready: Promise<void> | null = null;
  const origQuery = p.query.bind(p) as any;
  const origConnect = p.connect.bind(p) as any;
  const gate = () =>
    (ready ||= origQuery(RUNTIME_MIGRATIONS).then(
      () => undefined,
      (e: any) => console.error("[db] runtime schema upgrade skipped:", e?.message)
    ));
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
