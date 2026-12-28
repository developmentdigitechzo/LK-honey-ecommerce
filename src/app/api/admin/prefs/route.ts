import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminPrefs, saveAdminPrefs } from "@/lib/admin-prefs";
import { logAudit } from "@/lib/audit";
import { readJsonObject, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Admin preferences (low-stock threshold). Any admin who can see the catalogue may read; changing needs catalogue access. */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    return NextResponse.json({ success: true, prefs: await getAdminPrefs() });
  } catch (e) {
    return serverError("admin prefs GET", e, "Could not load preferences.");
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  const parsed = await readJsonObject(req);
  if (!parsed.ok) return parsed.res;
  try {
    const prefs = await saveAdminPrefs({ lowStockThreshold: parsed.body.lowStockThreshold });
    await logAudit(req, "Changed low-stock threshold", String(prefs.lowStockThreshold));
    return NextResponse.json({ success: true, prefs });
  } catch (e) {
    return serverError("admin prefs PUT", e, "Could not save preferences.");
  }
}
