import { NextRequest, NextResponse } from "next/server";
import { verifyAdminLogin } from "@/lib/admin-auth-store";
import { ADMIN_COOKIE, createToken, cookieOptions } from "@/lib/session";
import { rateLimitShared, resetRateLimitShared } from "@/lib/rate-limit";
import { verifyMemberLogin } from "@/lib/team";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

function signInDetail(req: NextRequest, email: string, role: string): string {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown IP";
  const ua = req.headers.get("user-agent") || "";
  const browser = /edg\//i.test(ua) ? "Edge" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "a browser";
  const os = /windows/i.test(ua) ? "Windows" : /android/i.test(ua) ? "Android" : /iphone|ipad|ios/i.test(ua) ? "iOS" : /mac os/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "an unknown device";
  return `${email} (${role}) signed in to the admin panel from ${ip} using ${browser} on ${os}.`;
}

export async function POST(req: NextRequest) {
  try {
    // 5 attempts per IP per 15 minutes
    const limited = await rateLimitShared(req, "admin-login", 5, 15 * 60_000);
    if (limited) return limited;

    const body = await req.json();
    const { email, password } = body;

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json(
        { success: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const owner = await verifyAdminLogin(email, password);

    if (owner.ok) {
      await resetRateLimitShared(req, "admin-login");
      const res = NextResponse.json({ success: true, user: { email: owner.email, name: "Owner" } });
      res.cookies.set(
        ADMIN_COOKIE,
        createToken("admin", owner.email, owner.email, { adminRole: "super_admin", name: "Owner" }),
        cookieOptions("admin")
      );
      await logAudit({ actor: owner.email, role: "super_admin" }, "Signed in", signInDetail(req, owner.email, "Super Admin"));
      return res;
    }

    // Team members (Admin → Team) sign in with their own email and password
    const member = await verifyMemberLogin(email, password);
    if (member) {
      await resetRateLimitShared(req, "admin-login");
      const res = NextResponse.json({ success: true, user: { email: member.email, name: member.name, role: member.role } });
      res.cookies.set(
        ADMIN_COOKIE,
        createToken("admin", member.email, member.email, { adminRole: member.role, name: member.name }),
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
