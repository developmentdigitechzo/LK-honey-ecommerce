#!/usr/bin/env node
/**
 * Applies db/schema.sql, then every db/migrations/*.sql file in name order, to the database in DATABASE_URL
 * (or DB_HOST/DB_NAME/DB_USER/DB_PASSWORD).
 * Idempotent: tables use IF NOT EXISTS, columns ADD COLUMN IF NOT EXISTS, the LK catalogue seed ON CONFLICT DO NOTHING.
 * Works through the Supabase transaction pooler (port 6543): each file is one simple-protocol query, no prepared
 * statements, no session state. A direct / session connection (port 5432) works too.
 *   npm run db:setup
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sql = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
const migrationsDir = path.join(root, "db", "migrations");

/** db/migrations/*.sql in name order (001_..., 002_...). */
export function migrationFiles(dir = migrationsDir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^\d+_[\w-]+\.sql$/.test(f)).sort();
}

/** Same rule as src/lib/db.ts `sslConfigFor` (a test checks both agree). */
export function sslFor(url, env) {
  const on =
    (!!url && (url.includes("supabase.co") || url.includes("pooler.supabase.com"))) ||
    env.DB_SSL === "true" ||
    env.DB_SSL === "require" ||
    !!env.VERCEL;
  return on ? { rejectUnauthorized: false } : undefined;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await main();

async function main() {
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DB_URL;
const ssl = sslFor(url, process.env);
const config = url
  ? { connectionString: url, ssl }
  : process.env.DB_PASSWORD
  ? {
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || "lk_honey",
      user: process.env.DB_USER || "lk_honey",
      password: process.env.DB_PASSWORD,
      ssl,
    }
  : null;

if (!config) {
  console.error("No database configured. Set DATABASE_URL (or DB_HOST, DB_NAME, DB_USER, DB_PASSWORD) and run again.");
  process.exit(1);
}

const client = new pg.Client(config);
try {
  await client.connect();
  await client.query(sql);
  console.log("Applied db/schema.sql");
  for (const f of migrationFiles()) {
    await client.query(fs.readFileSync(path.join(migrationsDir, f), "utf8"));
    console.log(`Applied db/migrations/${f}`);
  }
  const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM products");
  const t = await client.query("SELECT COUNT(*)::int AS n FROM information_schema.tables WHERE table_schema = current_schema()");
  console.log(`Schema ready: ${t.rows[0].n} tables. Products in database: ${rows[0].n}`);
} catch (err) {
  console.error("Schema setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
}
