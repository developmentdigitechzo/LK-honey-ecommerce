import { NextRequest, NextResponse } from "next/server";
import { verifyAdminLogin } from "@/lib/admin-auth-store";
import { ADMIN_COOKIE, createToken, cookieOptions } from "@/lib/session";
import { rateLimitShared, resetRateLimitShared, hasTrustedIpSource, clientIp, warnIfNoTrustedIpSource } from "@/lib/rate-limit";
import { verifyMemberLogin } from "@/lib/team";
import { logAudit } from "@/lib/audit";
import { getAdminTokenVersion } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * The request as the rate limiter should see it. Client addresses come from clientIp() (platform header, TRUST_CF,
 * TRUST_X_REAL_IP, or the TRUSTED_PROXY_HOPS-th entry from the right of X-Forwarded-For). When the deployment names no
 * trusted source (hasTrustedIpSource()), every request would look like one shared "local" client, so the per-IP bucket
 * is skipped and only the per-email lockout applies (no header is read at all: a fake one buys nothing).
 */
function limiterRequest(req: { headers: { get(name: string): string | null } }) {
  return hasTrustedIpSource() ? req : { headers: { get: () => null } };
}

function signInDetail(req: NextRequest, email: string, role: string): string {
  const ip = (hasTrustedIpSource() ? clientIp(req) : "") || "unknown IP";
  const ua = req.headers.get("user-agent") || "";
  const browser = /edg\//i.test(ua) ? "Edge" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "a browser";
  const os = /windows/i.test(ua) ? "Windows" : /android/i.test(ua) ? "Android" : /iphone|ipad|ios/i.test(ua) ? "iOS" : /mac os/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "an unknown device";
  return `${email} (${role}) signed in to the admin panel from ${ip} using ${browser} on ${os}.`;
}

export async function POST(req: NextRequest) {
  try {
    warnIfNoTrustedIpSource(); // once per process (also logged at startup by instrumentation.ts)
    const lreq = limiterRequest(req);
    // 20 attempts per IP per 15 minutes (any account), only when a trusted client address exists ...
    if (hasTrustedIpSource()) {
      const limited = await rateLimitShared(lreq, "admin-login", 20, 15 * 60_000);
      if (limited) return limited;
    }

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const { email, password } = parsed.body;

    if (!email || !password || typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 200) {
      return NextResponse.json(
        { success: false, error: "Email and password are required." },
        { status: 400 }
      );
    }
    // ...and 5 attempts per account (+ IP when a trusted client address exists). With a trusted IP a stranger can only
    // lock the real user out of THEIR OWN address. Without one the bucket is per email alone: that is the documented
    // fallback (set TRUST_PROXY / TRUSTED_PROXY_HOPS to get per-address buckets).
    const target = email.trim().toLowerCase();
    const perAccount = await rateLimitShared(lreq, "admin-login-account", 5, 15 * 60_000, target);
    if (perAccount) return perAccount;

    const owner = await verifyAdminLogin(email, password);

    if (owner.ok) {
      await resetRateLimitShared(lreq, "admin-login");
      await resetRateLimitShared(lreq, "admin-login-account", target);
      const tv = await getAdminTokenVersion(owner.email);
      const res = NextResponse.json({ success: true, user: { email: owner.email, name: "Owner" } });
      res.cookies.set(
        ADMIN_COOKIE,
        createToken("admin", owner.email, owner.email, { adminRole: "super_admin", name: "Owner", tv }),
        cookieOptions("admin")
      );
      await logAudit({ actor: owner.email, role: "super_admin" }, "Signed in", signInDetail(req, owner.email, "Super Admin"));
      return res;
    }

    // Team members (Admin → Team) sign in with their own email and password
    const member = await verifyMemberLogin(email, password);
    if (member) {
      await resetRateLimitShared(lreq, "admin-login");
      await resetRateLimitShared(lreq, "admin-login-account", target);
      const tv = await getAdminTokenVersion(member.email);
      const res = NextResponse.json({ success: true, user: { email: member.email, name: member.name, role: member.role } });
      res.cookies.set(
        ADMIN_COOKIE,
        createToken("admin", member.email, member.email, { adminRole: member.role, name: member.name, tv }),
        cookieOptions("admin")
      );
      await logAudit({ actor: member.email, role: member.role }, "Signed in", signInDetail(req, member.email, member.role));
      return res;
    }

    if (owner.notConfigured) {
      // No owner account exists yet and the env bootstrap is missing: say so clearly (no default password exists).
      return NextResponse.json({ success: false, error: owner.error }, { status: 503 });
    }
    return NextResponse.json(
      { success: false, error: "Invalid email or password. Please try again." },
      { status: 401 }
    );
  } catch (err: any) {
    console.error("POST /api/admin/login error:", err?.message || err);
    const msg = /SESSION_SECRET|admin login/i.test(String(err?.message)) ? err.message : "Login failed. Please try again.";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
