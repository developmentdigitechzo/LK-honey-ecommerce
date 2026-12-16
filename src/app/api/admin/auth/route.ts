import { NextRequest, NextResponse } from "next/server";
import { getAdminCredentialsFromDb, updateAdminCredentialsInDb } from "@/lib/admin-auth-store";
import { ADMIN_COOKIE, createToken, cookieOptions, getAdminSession } from "@/lib/session";
import { ROLE_LABELS, ROLE_SECTIONS, roleOf } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

// GET /api/admin/auth -> current admin session (401 when not signed in)
export async function GET(req: NextRequest) {
  const session = getAdminSession(req);
  if (!session) {
    return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
  }
  const role = roleOf(session.adminRole);
  return NextResponse.json({
    success: true,
    email: session.email || session.sub,
    name: session.name || "Admin",
    role,
    roleLabel: ROLE_LABELS[role],
    sections: ROLE_SECTIONS[role],
  });
}

// POST /api/admin/auth -> update admin email and/or password
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, newPassword, confirmPassword } = body;

    if (!email || !email.trim()) {
      return NextResponse.json({ success: false, error: "Admin email is required." }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json({ success: false, error: "Please enter a valid email address." }, { status: 400 });
    }

    if (newPassword || confirmPassword) {
      if (newPassword !== confirmPassword) {
        return NextResponse.json({ success: false, error: "Passwords do not match." }, { status: 400 });
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ success: false, error: "Password must be at least 6 characters long." }, { status: 400 });
      }
    }

    const result = await updateAdminCredentialsInDb(email, newPassword);

    const res = NextResponse.json({
      success: true,
      message: newPassword
        ? "Admin email and password updated successfully!"
        : "Admin email updated successfully!",
      email: result.email,
    });
    res.cookies.set(ADMIN_COOKIE, createToken("admin", result.email, result.email, { adminRole: "super_admin", name: "Owner" }), cookieOptions("admin"));
    await logAudit(req, newPassword ? "Changed owner email/password" : "Changed owner email");
    return res;
  } catch (err: any) {
    console.error("POST /api/admin/auth error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
