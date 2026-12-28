import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getDbPool } from "./db";
import { dataDir, isServerlessHost } from "./data-dir";
import { hashPassword, verifyPassword } from "./password";
import { passwordProblem } from "./validation";

/**
 * Owner (Super Admin) login.
 *
 * There is NO built-in default account. The very first login must use ADMIN_EMAIL + ADMIN_PASSWORD from
 * the server environment; on that first successful login the credentials are saved (password hashed with
 * scrypt) to the admin_credentials table (or src/data/admin-credentials.json without a database, git-ignored).
 * From then on only the saved credentials work, so changing the password in Admin → Settings takes effect
 * even if the env values stay set. If nothing is saved and the env values are missing, every login fails
 * with ADMIN_NOT_CONFIGURED.
 */
export interface AdminCredentials {
  email: string;
  password: string; // scrypt hash
  updatedAt: string;
}

export const ADMIN_NOT_CONFIGURED =
  "Admin login is not set up yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) in the server environment, then sign in with them.";

export const MIN_ADMIN_PASSWORD = 10;

const credentialsFile = () => dataDir("admin-credentials.json");

function readFileCreds(): AdminCredentials | null {
  try {
    const f = credentialsFile();
    if (!fs.existsSync(f)) return null;
    const data = JSON.parse(fs.readFileSync(f, "utf-8"));
    if (data?.email && data?.password) {
      return { email: String(data.email), password: String(data.password), updatedAt: data.updatedAt || new Date().toISOString() };
    }
  } catch (err: any) {
    console.warn("admin credentials file unreadable:", err?.message);
  }
  return null;
}

function writeFileCreds(creds: AdminCredentials): boolean {
  if (isServerlessHost() && !process.env.LK_DATA_DIR) return false; // read-only, per-instance disk: a database is required
  try {
    const f = credentialsFile();
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(creds, null, 2), { encoding: "utf-8", mode: 0o600 });
    return true;
  } catch {
    return false; // read-only filesystem (serverless): the database is the store there
  }
}

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS admin_credentials (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );`;

/** Saved owner credentials, or null when none have been saved yet. */
export async function getSavedAdminCredentials(): Promise<AdminCredentials | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      await pool.query(CREATE_TABLE);
      const res = await pool.query("SELECT email, password, updated_at FROM admin_credentials ORDER BY id ASC LIMIT 1");
      if (res.rows.length) {
        const r = res.rows[0];
        return { email: r.email, password: r.password, updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString() };
      }
      return null;
    } catch (err: any) {
      // Fail closed: a database error must not fall back to some other credential source.
      console.error("admin credentials read failed:", err?.message);
      throw new Error("Could not read the admin login from the database. Check DATABASE_URL.");
    }
  }
  return readFileCreds();
}

/** Bootstrap credentials from the environment (never a built-in default). */
export function envAdminCredentials(): { email: string; password: string } | null {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) return null;
  const problem = passwordProblem(password, MIN_ADMIN_PASSWORD);
  if (problem) {
    console.error(`ADMIN_PASSWORD refused: ${problem}`);
    return null;
  }
  return { email, password };
}

async function saveCredentials(creds: AdminCredentials): Promise<void> {
  const pool = getDbPool();
  if (pool) {
    await pool.query(CREATE_TABLE);
    const check = await pool.query("SELECT id FROM admin_credentials ORDER BY id ASC LIMIT 1");
    if (check.rows.length) {
      await pool.query("UPDATE admin_credentials SET email = $1, password = $2, updated_at = NOW() WHERE id = $3", [
        creds.email,
        creds.password,
        check.rows[0].id,
      ]);
    } else {
      await pool.query("INSERT INTO admin_credentials (email, password, updated_at) VALUES ($1, $2, NOW())", [creds.email, creds.password]);
    }
    return;
  }
  if (!writeFileCreds(creds)) {
    throw new Error("Could not save the admin login (read-only disk and no database). Configure DATABASE_URL.");
  }
}

export type AdminLoginResult = { ok: true; email: string } | { ok: false; error: string; notConfigured?: boolean };

/**
 * Checks an owner login. With saved credentials only those count. Without saved credentials, the
 * ADMIN_EMAIL/ADMIN_PASSWORD env pair is accepted once and saved (hashed).
 */
export async function verifyAdminLogin(email: string, password: string): Promise<AdminLoginResult> {
  if (!email || !password) return { ok: false, error: "Email and password are required." };
  const inputEmail = email.trim().toLowerCase();

  const saved = await getSavedAdminCredentials();
  if (saved) {
    const ok = inputEmail === saved.email.trim().toLowerCase() && verifyPassword(password, saved.password);
    return ok ? { ok: true, email: saved.email } : { ok: false, error: "Invalid email or password." };
  }

  const env = envAdminCredentials();
  if (!env) return { ok: false, error: ADMIN_NOT_CONFIGURED, notConfigured: true };

  const ok = inputEmail === env.email && safeEqual(password, env.password);
  if (!ok) return { ok: false, error: "Invalid email or password." };
  await saveCredentials({ email: env.email, password: hashPassword(env.password), updatedAt: new Date().toISOString() });
  return { ok: true, email: env.email };
}

/** Kept for older callers: true only for a valid owner login. */
export async function verifyAdminLoginInDb(email: string, password: string): Promise<boolean> {
  return (await verifyAdminLogin(email, password)).ok;
}

/** Owner email (saved, else env, else empty). Never returns a password. */
export async function getOwnerEmail(): Promise<string> {
  const saved = await getSavedAdminCredentials().catch(() => null);
  return saved?.email || envAdminCredentials()?.email || "";
}

/**
 * Changes the owner email and/or password. The current password is required.
 * Throws with a user-facing message on failure.
 */
export async function updateAdminCredentialsInDb(
  newEmail: string,
  newPassword: string | undefined,
  currentPassword: string
): Promise<{ success: true; email: string }> {
  const saved = await getSavedAdminCredentials();
  if (!saved) throw new Error("Sign in once with the ADMIN_EMAIL / ADMIN_PASSWORD from the server environment first.");
  if (!verifyPassword(currentPassword || "", saved.password)) throw new Error("Current password is incorrect.");
  const email = newEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address.");
  if (newPassword) {
    const problem = passwordProblem(newPassword, MIN_ADMIN_PASSWORD);
    if (problem) throw new Error(problem);
  }
  // The owner login must not collide with a team member's email (tokens and lockouts are per email).
  const { findByEmail } = await import("./team");
  if (email !== saved.email.trim().toLowerCase() && (await findByEmail(email))) {
    throw new Error("A team member already uses that email. Choose a different login email.");
  }
  await saveCredentials({
    email,
    password: newPassword ? hashPassword(newPassword) : saved.password,
    updatedAt: new Date().toISOString(),
  });
  return { success: true, email };
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
