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

/**
 * Serverless hosts (Vercel, Netlify, AWS Lambda) run the app from a read-only folder, and every instance has its own
 * disk anyway, so the JSON-file fallback cannot work there: a database is required. Every JSON write goes through
 * assertFileStoreWritable(), which fails with this clear message instead of a raw EROFS error or, worse, a write
 * that lands in one instance's temporary disk and silently disappears.
 * LK_DATA_DIR (tests, or a writable mounted volume) opts back in.
 */
export const NO_DATABASE_ON_SERVERLESS =
  "No database is configured, so this store cannot save anything on this host (Vercel and other serverless hosts have a read-only disk). " +
  "Set DATABASE_URL (Supabase pooled connection string) in the project environment, run `npm run db:setup`, and redeploy.";

export class StorageNotConfiguredError extends Error {
  readonly status = 503;
  constructor() {
    super(NO_DATABASE_ON_SERVERLESS);
    this.name = "StorageNotConfiguredError";
  }
}

export function isServerlessHost(env: Record<string, string | undefined> = process.env): boolean {
  return !!(env.VERCEL || env.NETLIFY || env.AWS_LAMBDA_FUNCTION_NAME);
}

/** Throws StorageNotConfiguredError when a JSON-file write would happen on a serverless host (see above). */
export function assertFileStoreWritable(env: Record<string, string | undefined> = process.env): void {
  if (isServerlessHost(env) && !env.LK_DATA_DIR) {
    console.error(`[data] ${NO_DATABASE_ON_SERVERLESS}`);
    throw new StorageNotConfiguredError();
  }
}
