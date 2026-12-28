import fs from "fs";
import path from "path";
import crypto from "crypto";
import { dataDir } from "./data-dir";

/**
 * Signed, httpOnly cookie sessions for the admin panel and for customers.
 * Token format: base64url(JSON payload) + "." + base64url(HMAC-SHA256).
 */

export const ADMIN_COOKIE = "lk_admin_session";
export const CUSTOMER_COOKIE = "lk_customer_session";
export const OAUTH_STATE_COOKIE = "lk_oauth_state";

/** Constant-time compare of the OAuth `state` cookie with the value Google echoed back. */
export function oauthStateMatches(cookieValue: string | undefined | null, returned: string | undefined | null): boolean {
  if (!cookieValue || !returned || cookieValue.length < 16) return false;
  const a = crypto.createHash("sha256").update(cookieValue).digest();
  const b = crypto.createHash("sha256").update(returned).digest();
  return crypto.timingSafeEqual(a, b);
}

const ADMIN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const CUSTOMER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

let cachedSecret: string | null = null;

export const SESSION_SECRET_MISSING =
  "SESSION_SECRET is not set. Add a random value of at least 32 characters to the server environment (e.g. `openssl rand -hex 32`).";

/**
 * SESSION_SECRET from the environment (required in production, at least 32 characters).
 * In development only, a random secret is generated once and kept in src/data/session-secret.txt (git-ignored).
 * There is no built-in fallback: without a secret in production, signing fails closed (nobody can sign in).
 */
function getSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.SESSION_SECRET || "";
  if (fromEnv.length >= 32) {
    cachedSecret = fromEnv;
    return cachedSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(SESSION_SECRET_MISSING);
  }
  const file = dataDir("session-secret.txt");
  try {
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, "utf-8").trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    const generated = crypto.randomBytes(48).toString("hex");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, generated, { encoding: "utf-8", mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    // Dev on a read-only disk: a per-process random secret (sessions end on restart).
    cachedSecret = crypto.randomBytes(48).toString("hex");
    return cachedSecret;
  }
}

/** For tests: forget the cached secret. */
/** Secret for signing short links (e.g. email unsubscribe). Same source as the session cookies. */
export function signingSecret(): string {
  return getSecret();
}

export function _resetSessionSecretCache() {
  cachedSecret = null;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(data: string): string {
  return crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
}

export interface SessionPayload {
  role: "admin" | "customer";
  sub: string; // admin email or customer id
  email?: string;
  adminRole?: AdminRole; // admin sessions only; missing on older tokens = super_admin
  name?: string;
  /** Admin sessions: token version of the account (see admin-guard.ts). Missing = 0. */
  tv?: number;
  /** Customer sessions: the customer's sessionVersion when the token was issued. Missing = 0. */
  sv?: number;
  exp: number; // unix seconds
}

export type AdminRole = "super_admin" | "manager" | "staff";

export function createToken(
  role: SessionPayload["role"],
  sub: string,
  email?: string,
  extra?: { adminRole?: AdminRole; name?: string; tv?: number; sv?: number }
): string {
  const ttl = role === "admin" ? ADMIN_TTL_SECONDS : CUSTOMER_TTL_SECONDS;
  const payload: SessionPayload = {
    role,
    sub,
    email,
    ...(extra || {}),
    exp: Math.floor(Date.now() / 1000) + ttl,
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  let expected: string;
  try {
    expected = sign(body);
  } catch {
    return null; // no secret configured: nobody is signed in
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.role !== "admin" && payload.role !== "customer") return null;
    return payload;
  } catch {
    return null;
  }
}

export function cookieOptions(role: SessionPayload["role"]) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: role === "admin" ? ADMIN_TTL_SECONDS : CUSTOMER_TTL_SECONDS,
  };
}

interface CookieReader {
  cookies: { get(name: string): { value: string } | undefined };
}

export function getAdminSession(req: CookieReader): SessionPayload | null {
  const s = verifyToken(req.cookies.get(ADMIN_COOKIE)?.value);
  return s && s.role === "admin" ? s : null;
}

export function getCustomerSession(req: CookieReader): SessionPayload | null {
  const s = verifyToken(req.cookies.get(CUSTOMER_COOKIE)?.value);
  return s && s.role === "customer" ? s : null;
}
