import fs from "fs";
import path from "path";
import crypto from "crypto";

/** One-time password reset tokens. Only a SHA-256 hash of the token is stored. */
const FILE = path.join(process.cwd(), "src", "data", "password-resets.json");
const TTL_MS = 60 * 60 * 1000; // 1 hour

interface ResetEntry {
  tokenHash: string;
  customerId: string;
  email: string;
  expiresAt: number;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function load(): ResetEntry[] {
  try {
    if (!fs.existsSync(FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function save(entries: ResetEntry[]): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(entries, null, 2), "utf-8");
  } catch (err: any) {
    console.error("password-resets save error:", err.message);
  }
}

/** Creates a token for a customer (replacing any earlier one) and returns the raw token for the email link. */
export function createPasswordReset(customerId: string, email: string): string {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const entries = load().filter((e) => e.expiresAt > now && e.customerId !== customerId);
  entries.push({ tokenHash: hashToken(token), customerId, email, expiresAt: now + TTL_MS });
  save(entries);
  return token;
}

/** Validates a token and removes it (single use). Returns the entry, or null if invalid/expired. */
export function consumePasswordReset(token: string): { customerId: string; email: string } | null {
  if (!token || typeof token !== "string") return null;
  const hash = hashToken(token);
  const now = Date.now();
  const entries = load();
  const match = entries.find((e) => e.tokenHash === hash && e.expiresAt > now);
  if (!match) return null;
  save(entries.filter((e) => e.tokenHash !== hash && e.expiresAt > now));
  return { customerId: match.customerId, email: match.email };
}

/** Checks a token without consuming it (used to show the reset form). */
export function isPasswordResetValid(token: string): boolean {
  if (!token) return false;
  const hash = hashToken(token);
  const now = Date.now();
  return load().some((e) => e.tokenHash === hash && e.expiresAt > now);
}
