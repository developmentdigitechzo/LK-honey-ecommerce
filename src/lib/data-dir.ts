import path from "path";

/**
 * Folder used by the JSON-file fallback (no DATABASE_URL). Defaults to src/data.
 * LK_DATA_DIR overrides it (tests point it at a temp folder so they never touch real files).
 * Runtime files written here (orders, customers, kv/…) are git-ignored: never commit customer data.
 */
export function dataDir(...parts: string[]): string {
  const base = process.env.LK_DATA_DIR || path.join(process.cwd(), "src", "data");
  return path.join(base, ...parts);
}

/** Folder holding the committed seed catalogue (always src/data, never the runtime override). */
export function seedDir(...parts: string[]): string {
  return path.join(process.cwd(), "src", "data", ...parts);
}
