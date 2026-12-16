import fs from "fs";
import crypto from "crypto";
import path from "path";
import { getDbPool } from "./db";
import { hashPassword, verifyPassword, needsRehash } from "./password";

export interface AdminCredentials {
  email: string;
  password: string;
  updatedAt: string;
}

const CREDENTIALS_FILE = path.join(process.cwd(), "src", "data", "admin-credentials.json");

// Default password hash for "admin123"
const DEFAULT_ADMIN_EMAIL = "admin@zuhihijabs.in";
const DEFAULT_ADMIN_HASH = "scrypt$e5dd42b337cf30f8019a25c84fbc932c$af6eb80c924b42e04091ac0965831177bc4bd7822143deeaaf42c42fef5ceb975f24fa58dc374890cdd87ea6182560f541d089a6b6ccad9d0b3e977ef48c7f35";

function buildDefaultCredentials(): AdminCredentials {
  return {
    email: process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD ? hashPassword(process.env.ADMIN_PASSWORD) : DEFAULT_ADMIN_HASH,
    updatedAt: new Date().toISOString(),
  };
}

function ensureDirExists(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getCredentialsFromFile(): AdminCredentials {
  try {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      const raw = fs.readFileSync(CREDENTIALS_FILE, "utf-8");
      const data = JSON.parse(raw);
      if (data.email && data.password) {
        return {
          email: data.email,
          password: data.password,
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
      }
    }
  } catch (err) {
    console.warn("admin-auth-store read fallback:", err);
  }
  return buildDefaultCredentials();
}

function saveCredentialsToFile(creds: AdminCredentials): boolean {
  try {
    ensureDirExists(CREDENTIALS_FILE);
    fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(creds, null, 2), "utf-8");
    return true;
  } catch (err) {
    // Read-only filesystem on serverless (e.g. Vercel) is normal and DB is primary
    return false;
  }
}

export async function getAdminCredentialsFromDb(): Promise<AdminCredentials> {
  const fallback = getCredentialsFromFile();
  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS admin_credentials (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL UNIQUE,
          password VARCHAR(255) NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      const res = await pool.query("SELECT email, password, updated_at FROM admin_credentials ORDER BY id ASC LIMIT 1");
      if (res.rows.length > 0) {
        return {
          email: res.rows[0].email,
          password: res.rows[0].password,
          updatedAt: res.rows[0].updated_at ? new Date(res.rows[0].updated_at).toISOString() : new Date().toISOString(),
        };
      }

      // If empty in DB, insert default or file fallback
      await pool.query(
        "INSERT INTO admin_credentials (email, password, updated_at) VALUES ($1, $2, NOW())",
        [fallback.email, fallback.password]
      );
      return fallback;
    }
  } catch (err: any) {
    console.error("admin-auth-store getAdminCredentialsFromDb error:", err.message);
  }

  return fallback;
}

export async function updateAdminCredentialsInDb(
  newEmail: string,
  newPassword?: string
): Promise<{ success: boolean; email: string }> {
  const current = await getAdminCredentialsFromDb();
  const updatedEmail = newEmail.trim().toLowerCase();
  const updatedPassword = newPassword && newPassword.trim() ? hashPassword(newPassword.trim()) : current.password;
  const now = new Date().toISOString();

  const updatedCreds: AdminCredentials = {
    email: updatedEmail,
    password: updatedPassword,
    updatedAt: now,
  };

  // 1. Update file store (read-only on Vercel, so this may be false there)
  const fileSaved = saveCredentialsToFile(updatedCreds);
  let dbSaved = false;

  // 2. Update PostgreSQL database
  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS admin_credentials (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL UNIQUE,
          password VARCHAR(255) NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      const check = await pool.query("SELECT id FROM admin_credentials ORDER BY id ASC LIMIT 1");
      if (check.rows.length > 0) {
        await pool.query(
          "UPDATE admin_credentials SET email = $1, password = $2, updated_at = NOW() WHERE id = $3",
          [updatedEmail, updatedPassword, check.rows[0].id]
        );
      } else {
        await pool.query(
          "INSERT INTO admin_credentials (email, password, updated_at) VALUES ($1, $2, NOW())",
          [updatedEmail, updatedPassword]
        );
      }
      dbSaved = true;
    }
  } catch (err: any) {
    console.error("admin-auth-store updateAdminCredentialsInDb error:", err.message);
  }

  // Never say "updated" when nothing was actually stored (the old password would silently stay in force)
  if (!fileSaved && !dbSaved) {
    throw new Error("Could not save the new login details. Check the database connection and try again.");
  }

  return { success: true, email: updatedEmail };
}

export async function verifyAdminLoginInDb(email: string, password: string): Promise<boolean> {
  if (!email || !password) return false;
  const inputEmail = email.trim().toLowerCase();

  // Only the saved credentials count. The very first login uses the default / ADMIN_PASSWORD value
  // (that is what gets saved until the owner changes it). Once the password is changed here, the old
  // one must stop working – so there is no "always accepted" env or built-in password any more.
  const creds = await getAdminCredentialsFromDb();
  const storeEmail = creds.email.trim().toLowerCase();

  const ok = inputEmail === storeEmail && verifyPassword(password, creds.password);

  // Upgrade a legacy plain-text password to a salted hash on first successful login
  if (ok && creds && needsRehash(creds.password)) {
    try {
      await updateAdminCredentialsInDb(creds.email, password);
    } catch (err: any) {
      console.error("admin-auth-store rehash error:", err.message);
    }
  }
  return ok;
}
