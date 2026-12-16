import { NextRequest, NextResponse } from "next/server";
import { deleteAnnouncement, getBarSettings, listAnnouncements, saveAnnouncement, saveBarSettings } from "@/lib/site-content";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  return NextResponse.json({ success: true, messages: await listAnnouncements(), settings: await getBarSettings() });
}
// POST { message } saves one message; POST { settings } saves bar settings; POST { reorder: [ids] }
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const b = await req.json();
    if (b.settings) {
      const s = await saveBarSettings(b.settings);
      await logAudit(req, "Updated announcement bar settings", `rotate ${s.rotateSeconds}s, ${s.enabled ? "on" : "off"}`);
      return NextResponse.json({ success: true, settings: s });
    }
    if (Array.isArray(b.reorder)) {
      const all = await listAnnouncements();
      for (const a of all) {
        const i = b.reorder.indexOf(a.id);
        if (i >= 0) await saveAnnouncement({ ...a, order: i });
      }
      return NextResponse.json({ success: true });
    }
    const m = await saveAnnouncement(b.message || {});
    await logAudit(req, "Saved announcement", m.text);
    return NextResponse.json({ success: true, message: m });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id") || "";
  const done = await deleteAnnouncement(id);
  if (done) await logAudit(req, "Deleted announcement", id);
  return NextResponse.json({ success: done });
}
