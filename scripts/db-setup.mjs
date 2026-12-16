#!/usr/bin/env node
/**
 * Applies db/schema.sql to the database in DATABASE_URL (or DB_HOST/DB_NAME/DB_USER/DB_PASSWORD).
 * Idempotent: tables use IF NOT EXISTS and the LK catalogue seed uses ON CONFLICT DO NOTHING.
 *   npm run db:setup
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sql = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");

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
  const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM products");
  console.log(`Schema applied. Products in database: ${rows[0].n}`);
} catch (err) {
  console.error("Schema setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
}
