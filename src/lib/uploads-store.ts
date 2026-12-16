import { getDbPool } from "./db";

/**
 * Uploaded images when the server disk is read-only (Vercel / serverless).
 * Stored in PostgreSQL (`zuhi_uploads`, created automatically) and served by /uploads/<name>.
 */
let tableReady: Promise<boolean> | null = null;

async function ensureTable(): Promise<any | null> {
  const pool = getDbPool();
  if (!pool) return null;
  if (!tableReady) {
    tableReady = pool
      .query(
        `CREATE TABLE IF NOT EXISTS zuhi_uploads (
           name VARCHAR(160) PRIMARY KEY,
           mime VARCHAR(80) NOT NULL,
           data BYTEA NOT NULL,
           created_at TIMESTAMPTZ DEFAULT NOW()
         );`
      )
      .then(() => true)
      .catch((e: any) => {
        console.error("zuhi_uploads table setup failed:", e.message);
        tableReady = null;
        return false;
      });
  }
  return (await tableReady) ? pool : null;
}

export async function saveUploadToDb(name: string, mime: string, data: Buffer): Promise<boolean> {
  const pool = await ensureTable();
  if (!pool) return false;
  await pool.query(
    `INSERT INTO zuhi_uploads (name, mime, data) VALUES ($1, $2, $3)
     ON CONFLICT (name) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data`,
    [name, mime, data]
  );
  return true;
}

export async function readUploadFromDb(name: string): Promise<{ mime: string; data: Buffer } | null> {
  const pool = await ensureTable();
  if (!pool) return null;
  const r = await pool.query("SELECT mime, data FROM zuhi_uploads WHERE name = $1", [name]);
  return r.rows[0] ? { mime: r.rows[0].mime, data: r.rows[0].data } : null;
}
