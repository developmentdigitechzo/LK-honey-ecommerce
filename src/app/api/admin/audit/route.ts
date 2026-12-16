import { NextRequest, NextResponse } from "next/server";
import { clearAudit, describeAudit, listAudit, logAudit, moduleOf } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const entries = (await listAudit(1000)).map((e) => ({ ...e, module: moduleOf(e.action, e.role), description: describeAudit(e) }));
  return NextResponse.json({ success: true, entries });
}

// Super Admin only (middleware "team" section). The wipe itself is recorded afterwards, so it leaves a trace.
export async function DELETE(req: NextRequest) {
  try {
    const n = await clearAudit();
    await logAudit(req, "Cleared audit log", `${n} entries removed`);
    return NextResponse.json({ success: true, removed: n });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Could not clear the audit log" }, { status: 500 });
  }
}
