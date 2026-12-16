import { NextRequest, NextResponse } from "next/server";
import { createMember, deleteMember, listTeam, updateMember } from "@/lib/team";
import { ROLE_LABELS, ROLE_SECTIONS, SECTION_LABELS } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

// Super Admin only (enforced by middleware via the "team" section)
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "team");
  if (denied) return denied;
  return NextResponse.json({ success: true, team: await listTeam(), roles: ROLE_LABELS, roleSections: ROLE_SECTIONS, sections: SECTION_LABELS });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "super_admin");
  if (denied) return denied;
  try {
    const b = await req.json();
    const m = await createMember({ email: b.email, name: b.name, role: b.role, password: b.password });
    await logAudit(req, "Added team member", `${m.email} as ${ROLE_LABELS[m.role]}`);
    return NextResponse.json({ success: true, member: m });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req, "super_admin");
  if (denied) return denied;
  try {
    const b = await req.json();
    const m = await updateMember(String(b.id), { name: b.name, role: b.role, active: b.active, password: b.password || undefined });
    if (!m) return NextResponse.json({ success: false, error: "Member not found" }, { status: 404 });
    await logAudit(req, "Updated team member", `${m.email}: ${ROLE_LABELS[m.role]}, ${m.active ? "active" : "disabled"}${b.password ? ", password reset" : ""}`);
    return NextResponse.json({ success: true, member: m });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "super_admin");
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id") || "";
  const okDel = await deleteMember(id);
  if (okDel) await logAudit(req, "Removed team member", id);
  return NextResponse.json({ success: okDel });
}
