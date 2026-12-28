import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getDbPool } from "./db";
import { dataDir, assertFileStoreWritable } from "./data-dir";
import { readJsonFileStrict } from "./json-file";

/**
 * Small document store used by the retention engine (WhatsApp, popups, blog, team, audit).
 * - PostgreSQL: one table `lk_kv (collection, id, data JSONB)`, created automatically.
 * - No DB configured: one JSON file per collection under src/data/kv/.
 * Every record is a plain object with at least an `id`.
 */
export type Doc = { id: string; [k: string]: any };

const dirOf = () => dataDir("kv");
let tableReady: Promise<boolean> | null = null;

function ensureTable(pool: any): Promise<boolean> {
  if (!tableReady) {
    tableReady = pool
      .query(
        `CREATE TABLE IF NOT EXISTS lk_kv (
           collection VARCHAR(60) NOT NULL,
           id VARCHAR(120) NOT NULL,
           data JSONB NOT NULL,
           updated_at TIMESTAMPTZ DEFAULT NOW(),
           PRIMARY KEY (collection, id)
         );
         CREATE INDEX IF NOT EXISTS idx_lk_kv_collection ON lk_kv(collection);
         CREATE INDEX IF NOT EXISTS idx_lk_kv_status ON lk_kv(collection, (data->>'status'));
         CREATE INDEX IF NOT EXISTS idx_lk_kv_phone ON lk_kv(collection, (data->>'phone'));
         CREATE INDEX IF NOT EXISTS idx_lk_kv_message ON lk_kv(collection, (data->>'messageId'));`
      )
      .then(() => true)
      .catch((e: any) => {
        console.error("lk_kv table setup failed, using JSON files:", e.message);
        tableReady = null;
        return false;
      });
  }
  return tableReady as Promise<boolean>;
}

async function db(): Promise<any | null> {
  const pool = getDbPool();
  if (!pool) return null;
  return (await ensureTable(pool)) ? pool : null;
}

/* ---------- JSON fallback ---------- */
const fileOf = (c: string) => path.join(dirOf(), `${c.replace(/[^a-z0-9_-]/gi, "")}.json`);
function readFile(c: string): Record<string, Doc> {
  const f = fileOf(c);
  if (!fs.existsSync(f)) return {};
  return readJsonFileStrict(f, {}) as Record<string, Doc>;
}
function writeFile(c: string, all: Record<string, Doc>) {
  assertFileStoreWritable();
  fs.mkdirSync(dirOf(), { recursive: true });
  const f = fileOf(c);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 1), "utf-8");
  fs.renameSync(tmp, f);
}

/* ---------- API ---------- */
/** Collision-free id (random UUID, optional prefix). */
export function newId(prefix = ""): string {
  return `${prefix}${crypto.randomUUID()}`;
}

export async function kvList<T extends Doc = Doc>(collection: string): Promise<T[]> {
  const pool = await db();
  if (pool) {
    const r = await pool.query("SELECT data FROM lk_kv WHERE collection = $1", [collection]);
    return r.rows.map((x: any) => x.data as T);
  }
  return Object.values(readFile(collection)) as T[];
}

export async function kvGet<T extends Doc = Doc>(collection: string, id: string): Promise<T | null> {
  const pool = await db();
  if (pool) {
    const r = await pool.query("SELECT data FROM lk_kv WHERE collection = $1 AND id = $2", [collection, id]);
    return (r.rows[0]?.data as T) || null;
  }
  return (readFile(collection)[id] as T) || null;
}

export async function kvPut<T extends Doc>(collection: string, doc: T): Promise<T> {
  const pool = await db();
  if (pool) {
    await pool.query(
      `INSERT INTO lk_kv (collection, id, data, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [collection, doc.id, JSON.stringify(doc)]
    );
    return doc;
  }
  const all = readFile(collection);
  all[doc.id] = doc;
  writeFile(collection, all);
  return doc;
}

export async function kvPutMany<T extends Doc>(collection: string, docs: T[]): Promise<void> {
  if (!docs.length) return;
  const pool = await db();
  if (pool) {
    for (const d of docs) await kvPut(collection, d);
    return;
  }
  const all = readFile(collection);
  for (const d of docs) all[d.id] = d;
  writeFile(collection, all);
}

export async function kvDelete(collection: string, id: string): Promise<boolean> {
  const pool = await db();
  if (pool) {
    const r = await pool.query("DELETE FROM lk_kv WHERE collection = $1 AND id = $2", [collection, id]);
    return r.rowCount > 0;
  }
  const all = readFile(collection);
  if (!all[id]) return false;
  delete all[id];
  writeFile(collection, all);
  return true;
}

/**
 * Atomically moves a document from one `status` to another.
 * Returns the claimed document, or null if another worker got there first.
 * (Stops two server processes from sending the same WhatsApp message.)
 */
export async function kvClaim<T extends Doc>(collection: string, id: string, from: string, to: string): Promise<T | null> {
  const pool = await db();
  if (pool) {
    const r = await pool.query(
      `UPDATE lk_kv SET data = jsonb_set(data, '{status}', to_jsonb($4::text)), updated_at = NOW()
       WHERE collection = $1 AND id = $2 AND data->>'status' = $3 RETURNING data`,
      [collection, id, from, to]
    );
    return (r.rows[0]?.data as T) || null;
  }
  const all = readFile(collection);
  const d = all[id];
  if (!d || d.status !== from) return null;
  d.status = to;
  writeFile(collection, all);
  return d as T;
}

/**
 * Inserts the document only if no document with the same id exists.
 * Returns true when this call created it (an atomic "first one wins" lock, used for payment idempotency).
 */
export async function kvInsertIfAbsent<T extends Doc>(collection: string, doc: T): Promise<boolean> {
  const pool = await db();
  if (pool) {
    const r = await pool.query(
      `INSERT INTO lk_kv (collection, id, data, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (collection, id) DO NOTHING RETURNING id`,
      [collection, doc.id, JSON.stringify(doc)]
    );
    return r.rows.length > 0;
  }
  const all = readFile(collection);
  if (all[doc.id]) return false;
  all[doc.id] = doc;
  writeFile(collection, all);
  return true;
}

const FIELD = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Atomic partial update: merges `patch` into the stored document (one statement in Postgres), so a worker that
 * only wants to change one field cannot overwrite what another process changed meanwhile. Returns the new doc.
 */
export async function kvPatch<T extends Doc>(collection: string, id: string, patch: Record<string, any>): Promise<T | null> {
  const pool = await db();
  if (pool) {
    const r = await pool.query(
      `UPDATE lk_kv SET data = data || $3::jsonb, updated_at = NOW() WHERE collection = $1 AND id = $2 RETURNING data`,
      [collection, id, JSON.stringify(patch)]
    );
    return (r.rows[0]?.data as T) || null;
  }
  const all = readFile(collection);
  if (!all[id]) return null;
  all[id] = { ...all[id], ...patch };
  writeFile(collection, all);
  return all[id] as T;
}

/**
 * Indexed lookup by text fields (`eq`), optionally "field <= value" (ISO dates compare as text), oldest first by that
 * field. Keeps hot paths from reading a whole collection.
 */
export async function kvFind<T extends Doc = Doc>(
  collection: string,
  opts: { eq?: Record<string, string>; lte?: { field: string; value: string }; limit?: number } = {}
): Promise<T[]> {
  const eq = Object.entries(opts.eq || {});
  for (const [k] of eq) if (!FIELD.test(k)) throw new Error("Bad field");
  if (opts.lte && !FIELD.test(opts.lte.field)) throw new Error("Bad field");
  const limit = Math.max(1, Math.min(10_000, opts.limit || 10_000));
  const pool = await db();
  if (pool) {
    const params: any[] = [collection];
    const where = ["collection = $1"];
    for (const [k, v] of eq) {
      params.push(v);
      where.push(`data->>'${k}' = $${params.length}`);
    }
    let order = "";
    if (opts.lte) {
      params.push(opts.lte.value);
      where.push(`data->>'${opts.lte.field}' <= $${params.length}`);
      order = ` ORDER BY data->>'${opts.lte.field}' ASC`;
    }
    params.push(limit);
    const r = await pool.query(`SELECT data FROM lk_kv WHERE ${where.join(" AND ")}${order} LIMIT $${params.length}`, params);
    return r.rows.map((x: any) => x.data as T);
  }
  let rows = Object.values(readFile(collection)) as Doc[];
  for (const [k, v] of eq) rows = rows.filter((d) => String(d[k]) === v);
  if (opts.lte) {
    const { field, value } = opts.lte;
    rows = rows.filter((d) => typeof d[field] === "string" && d[field] <= value).sort((a, b) => String(a[field]).localeCompare(String(b[field])));
  }
  return rows.slice(0, limit) as T[];
}
