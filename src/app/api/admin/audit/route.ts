import { NextRequest, NextResponse } from "next/server";
import { clearAudit, describeAudit, listAudit, logAudit, moduleOf } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "team");
  if (denied) return denied;
  const entries = (await listAudit(1000)).map((e) => ({ ...e, module: moduleOf(e.action, e.role), description: describeAudit(e) }));
  return NextResponse.json({ success: true, entries });
}

// Super Admin only (middleware "team" section). The wipe itself is recorded afterwards, so it leaves a trace.
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "super_admin");
  if (denied) return denied;
  try {
    const n = await clearAudit();
    await logAudit(req, "Cleared audit log", `${n} entries removed`);
    return NextResponse.json({ success: true, removed: n });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Could not clear the audit log" }, { status: 500 });
  }
}
