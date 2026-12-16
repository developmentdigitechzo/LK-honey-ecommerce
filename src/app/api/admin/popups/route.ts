import { NextRequest, NextResponse } from "next/server";
import { deletePopup, listPopups, savePopup, POPUP_DEFAULTS } from "@/lib/site-content";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  return NextResponse.json({ success: true, popups: await listPopups(), defaults: POPUP_DEFAULTS });
}
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const p = await savePopup(await req.json());
    await logAudit(req, "Saved popup", `${p.name} (${p.active ? "live" : "off"})`);
    return NextResponse.json({ success: true, popup: p });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id") || "";
  const done = await deletePopup(id);
  if (done) await logAudit(req, "Deleted popup", id);
  return NextResponse.json({ success: done });
}
