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
    const isSupabase = !!(
      (dbUrl && (dbUrl.includes("supabase.co") || dbUrl.includes("pooler.supabase.com"))) ||
      process.env.DB_SSL === "true" ||
      process.env.DB_SSL === "require" ||
      process.env.VERCEL
    );

    const sslConfig = isSupabase ? { rejectUnauthorized: false } : undefined;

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
    }

    return pool;
  } catch (err) {
    console.error("Failed to initialize PostgreSQL pool:", err);
    return null;
  }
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
