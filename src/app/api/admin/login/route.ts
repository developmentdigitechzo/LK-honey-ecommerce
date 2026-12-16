import { NextRequest, NextResponse } from "next/server";
import { verifyAdminLogin } from "@/lib/admin-auth-store";
import { ADMIN_COOKIE, createToken, cookieOptions } from "@/lib/session";
import { rateLimitShared, resetRateLimitShared } from "@/lib/rate-limit";
import { verifyMemberLogin } from "@/lib/team";
import { logAudit } from "@/lib/audit";
import { getAdminTokenVersion } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * The request as the rate limiter should see it. X-Forwarded-For is client-controlled unless a proxy WE run
 * overwrites it, so it is only believed when TRUST_PROXY=1; otherwise it is hidden and every client shares the
 * "local" address (a fake header can no longer buy a fresh attempt bucket). Platform headers (Vercel, Cloudflare)
 * keep their own env guards inside clientIp().
 */
function limiterRequest(req: { headers: { get(name: string): string | null } }) {
  const trusted = process.env.TRUST_PROXY === "1";
  return { headers: { get: (n: string) => (!trusted && n.toLowerCase() === "x-forwarded-for" ? null : req.headers.get(n)) } };
}

function signInDetail(req: NextRequest, email: string, role: string): string {
  const ip = (process.env.TRUST_PROXY === "1" ? (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() : "") || "unknown IP";
  const ua = req.headers.get("user-agent") || "";
  const browser = /edg\//i.test(ua) ? "Edge" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "a browser";
  const os = /windows/i.test(ua) ? "Windows" : /android/i.test(ua) ? "Android" : /iphone|ipad|ios/i.test(ua) ? "iOS" : /mac os/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "an unknown device";
  return `${email} (${role}) signed in to the admin panel from ${ip} using ${browser} on ${os}.`;
}

export async function POST(req: NextRequest) {
  try {
    const lreq = limiterRequest(req);
    // 20 attempts per IP per 15 minutes (any account) ...
    const limited = await rateLimitShared(lreq, "admin-login", 20, 15 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const { email, password } = parsed.body;

    if (!email || !password || typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 200) {
      return NextResponse.json(
        { success: false, error: "Email and password are required." },
        { status: 400 }
      );
    }
    // ...and 5 attempts per (account + IP): guessing one password list from one address is stopped, but a stranger
    // can only lock the real user out of THEIR OWN address, never out of the real user's.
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
