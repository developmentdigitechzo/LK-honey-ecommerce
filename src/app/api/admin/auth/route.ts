import { NextRequest, NextResponse } from "next/server";
import { getOwnerEmail, updateAdminCredentialsInDb, MIN_ADMIN_PASSWORD } from "@/lib/admin-auth-store";
import { ADMIN_COOKIE, createToken, cookieOptions } from "@/lib/session";
import { ROLE_LABELS, ROLE_SECTIONS, roleOf } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { bumpAdminTokenVersion, getAdminTokenVersion, getVerifiedAdmin } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";
import { passwordProblem } from "@/lib/validation";

export const dynamic = "force-dynamic";

// GET /api/admin/auth -> current admin session (401 when not signed in)
export async function GET(req: NextRequest) {
  const session = await getVerifiedAdmin(req);
  if (!session) {
    return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
  }
  const role = roleOf(session.adminRole);
  const ownerEmail = (await getOwnerEmail().catch(() => "")).toLowerCase();
  return NextResponse.json({
    success: true,
    // true only for the store owner (a team member with the Super Admin role is not the owner)
    isOwner: !!ownerEmail && (session.sub || "").toLowerCase() === ownerEmail,
    email: session.email || session.sub,
    name: session.name || "Admin",
    role,
    roleLabel: ROLE_LABELS[role],
    sections: ROLE_SECTIONS[role],
  });
}

// POST /api/admin/auth -> update the OWNER email and/or password.
// Body: { email, currentPassword, newPassword?, confirmPassword? }. Only the owner session may do this
// (team members with the Super Admin role manage their own password in Admin → Team).
export async function POST(req: NextRequest) {
  try {
    const session = await getVerifiedAdmin(req);
    if (!session) return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
    const ownerEmail = (await getOwnerEmail()).toLowerCase();
    if (!ownerEmail || (session.sub || "").toLowerCase() !== ownerEmail) {
      return NextResponse.json({ success: false, error: "Only the store owner can change the owner login." }, { status: 403 });
    }

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const { email, newPassword, confirmPassword, currentPassword } = parsed.body;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ success: false, error: "Admin email is required." }, { status: 400 });
    }
    if (!currentPassword || typeof currentPassword !== "string") {
      return NextResponse.json({ success: false, error: "Enter your current password to confirm the change." }, { status: 400 });
    }
    if (newPassword || confirmPassword) {
      if (newPassword !== confirmPassword) {
        return NextResponse.json({ success: false, error: "Passwords do not match." }, { status: 400 });
      }
      const problem = passwordProblem(newPassword, MIN_ADMIN_PASSWORD);
      if (problem) return NextResponse.json({ success: false, error: problem }, { status: 400 });
    }

    let result;
    try {
      result = await updateAdminCredentialsInDb(email, newPassword || undefined, currentPassword);
    } catch (e: any) {
      return NextResponse.json({ success: false, error: e?.message || "Could not update the login." }, { status: 400 });
    }

    const res = NextResponse.json({
      success: true,
      message: newPassword ? "Admin email and password updated." : "Admin email updated.",
      email: result.email,
    });
    // A password change signs out every other session of the owner (this one gets a fresh token).
    const tv = newPassword ? await bumpAdminTokenVersion(result.email) : await getAdminTokenVersion(result.email);
    if (result.email.toLowerCase() !== ownerEmail) await bumpAdminTokenVersion(ownerEmail); // old login name
    res.cookies.set(ADMIN_COOKIE, createToken("admin", result.email, result.email, { adminRole: "super_admin", name: "Owner", tv }), cookieOptions("admin"));
    await logAudit(req, newPassword ? "Changed owner email/password" : "Changed owner email");
    return res;
  } catch (err: any) {
    console.error("POST /api/admin/auth error:", err);
    return NextResponse.json({ success: false, error: "Could not update the admin login." }, { status: 500 });
  }
}
