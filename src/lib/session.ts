import fs from "fs";
import path from "path";
import crypto from "crypto";

/**
 * Signed, httpOnly cookie sessions for the admin panel and for customers.
 * Token format: base64url(JSON payload) + "." + base64url(HMAC-SHA256).
 */

export const ADMIN_COOKIE = "zuhi_admin_session";
export const CUSTOMER_COOKIE = "zuhi_customer_session";

const ADMIN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const CUSTOMER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const SECRET_FILE = path.join(process.cwd(), "src", "data", "session-secret.txt");
let cachedSecret: string | null = null;
const STATIC_SECRET_FALLBACK = "zuhi-hijabs-prod-session-key-fallback-9a8b7c6d5e4f3a2b1c";

/** SESSION_SECRET from the environment, otherwise a persisted or deterministic secret for serverless. */
function getSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) {
    cachedSecret = fromEnv;
    return cachedSecret;
  }
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, "utf-8").trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    const generated = crypto.randomBytes(48).toString("hex");
    fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
    fs.writeFileSync(SECRET_FILE, generated, "utf-8");
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    // Read-only filesystem (e.g. Vercel Serverless instances):
    // Use a deterministic secret so all serverless lambdas share the exact same verification key!
    cachedSecret = process.env.DATABASE_URL
      ? crypto.createHash("sha256").update(process.env.DATABASE_URL).digest("hex")
      : STATIC_SECRET_FALLBACK;
    return cachedSecret;
  }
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
  exp: number; // unix seconds
}

export type AdminRole = "super_admin" | "manager" | "staff";

export function createToken(
  role: SessionPayload["role"],
  sub: string,
  email?: string,
  extra?: { adminRole?: AdminRole; name?: string }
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

  const expected = sign(body);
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
