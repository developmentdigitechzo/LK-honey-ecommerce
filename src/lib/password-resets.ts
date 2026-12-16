import crypto from "crypto";
import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";

/**
 * One-time password reset tokens, stored in the shared store (lk_kv in Postgres when configured, so they
 * work across serverless instances; JSON file under src/data/kv/ in dev). Only a SHA-256 hash is stored,
 * keyed by that hash; one active token per customer.
 */
const C = "password_resets";
const TTL_MS = 60 * 60 * 1000; // 1 hour

interface ResetEntry {
  id: string; // sha256(token)
  customerId: string;
  email: string;
  expiresAt: number;
}

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

/** Creates a token for a customer (replacing earlier ones) and returns the raw token for the email link. */
export async function createPasswordReset(customerId: string, email: string): Promise<string> {
  const now = Date.now();
  for (const e of await kvList<ResetEntry>(C)) {
    if (e.customerId === customerId || e.expiresAt <= now) await kvDelete(C, e.id);
  }
  const token = crypto.randomBytes(32).toString("hex");
  await kvPut<ResetEntry>(C, { id: hashToken(token), customerId, email, expiresAt: now + TTL_MS });
  return token;
}

/** Validates a token and removes it (single use). Returns the entry, or null if invalid/expired. */
export async function consumePasswordReset(token: string): Promise<{ customerId: string; email: string } | null> {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  const id = hashToken(token);
  const entry = await kvGet<ResetEntry>(C, id);
  if (!entry) return null;
  const removed = await kvDelete(C, id); // first caller wins
  if (!removed || entry.expiresAt <= Date.now()) return null;
  return { customerId: entry.customerId, email: entry.email };
}

/** Checks a token without consuming it (used to show the reset form). */
export async function isPasswordResetValid(token: string): Promise<boolean> {
  if (!token || typeof token !== "string" || token.length > 200) return false;
  const entry = await kvGet<ResetEntry>(C, hashToken(token));
  return !!entry && entry.expiresAt > Date.now();
}
