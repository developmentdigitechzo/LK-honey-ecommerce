import crypto from "crypto";

/** scrypt password hashing. Stored format: "scrypt$<salt hex>$<hash hex>". */
const PREFIX = "scrypt$";

export function isHashed(stored: string | undefined | null): boolean {
  return typeof stored === "string" && stored.startsWith(PREFIX);
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(plain, salt, 64);
  return `${PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`;
}

/**
 * Compares a login attempt with the stored scrypt hash in constant time.
 * Plain-text or empty stored values NEVER match (this store starts fresh; nothing legacy to migrate).
 */
export function verifyPassword(attempt: string, stored: string | undefined | null): boolean {
  if (!attempt || !stored || !isHashed(stored)) return false;
  const [, saltHex, hashHex] = stored.split("$");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length < 32) return false;
  const actual = crypto.scryptSync(attempt, Buffer.from(saltHex, "hex"), expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/** Always false now that plain-text passwords are rejected; kept for older callers. */
export function needsRehash(_stored: string | undefined | null): boolean {
  return false;
}
