import fs from "fs";

/**
 * Strict reader for the JSON-file fallback stores (no database configured).
 * A file that exists but does not parse is NOT treated as empty: that would let the next write
 * overwrite the whole history (orders, coupon redemptions, ...). Instead a copy is kept as
 * `<file>.corrupt-<timestamp>` and an error is thrown, so every write fails until someone repairs the file.
 */
export class CorruptDataFileError extends Error {
  constructor(public file: string, cause: string) {
    super(`Data file ${file} is corrupted (${cause}). A backup copy was kept; repair or restore it.`);
    this.name = "CorruptDataFileError";
  }
}

const backedUp = new Set<string>();

export function readJsonFileStrict<T>(file: string, emptyValue: T): T {
  if (!fs.existsSync(file)) return emptyValue;
  const raw = fs.readFileSync(file, "utf-8");
  if (!raw.trim()) return emptyValue;
  try {
    return JSON.parse(raw) as T;
  } catch (err: any) {
    if (!backedUp.has(file)) {
      backedUp.add(file);
      try {
        fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`);
      } catch {}
    }
    console.error(`[data] ${file} does not parse; refusing to read or overwrite it:`, err?.message);
    throw new CorruptDataFileError(file, "invalid JSON");
  }
}
