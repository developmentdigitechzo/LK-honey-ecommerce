import { NextRequest, NextResponse } from "next/server";
import { getStoreSettingsFromDb, publicStoreSettings, sanitizeSettingsUpdate, updateStoreSettingsInDb, validateSettingsInput } from "@/lib/store-settings";
import { getVerifiedAdmin, requireAdmin, roleAllows } from "@/lib/admin-guard";
import { roleOf } from "@/lib/permissions";
import { readJsonObject } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { publicCacheHeaders, PRIVATE_NO_STORE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

// GET /api/settings -> public store info + delivery/COD settings. SMTP details are never sent to visitors,
// and the SMTP password is never sent to anyone (admins only learn whether one is saved).
export async function GET(req: NextRequest) {
  try {
    const s = await getVerifiedAdmin(req);
    const isAdmin = !!s && roleAllows(roleOf(s.adminRole), "settings", "GET");
    const all = await getStoreSettingsFromDb({ fresh: isAdmin });
    const settings: Record<string, any> = isAdmin
      ? { ...all, smtpPassSet: !!all.smtpPass, smtpPass: "" }
      : publicStoreSettings(all);
    // Visitors: shared-cacheable for a short time (no SMTP details are in this payload). Admin: never cached.
    return NextResponse.json({ success: true, settings }, { headers: isAdmin || s ? PRIVATE_NO_STORE : publicCacheHeaders(req, { sMaxAge: 60, swr: 300 }) });
  } catch (error: any) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch store settings" }, { status: 500 });
  }
}

// POST /api/settings (admin only; also enforced by middleware)
export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request, "settings");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(request);
    if (!parsed.ok) return parsed.res;
    const problem = validateSettingsInput(parsed.body);
    if (problem) return NextResponse.json({ success: false, error: problem }, { status: 400 });
    const updates = sanitizeSettingsUpdate(parsed.body);
    const saved: Record<string, any> = { ...(await updateStoreSettingsInDb(updates)) };
    saved.smtpPassSet = !!saved.smtpPass;
    saved.smtpPass = "";
    void logAudit(request, "Updated store settings", Object.keys(updates).filter((k) => k !== "smtpPass").join(", "));
    return NextResponse.json({ success: true, settings: saved });
  } catch (error: any) {
    console.error("POST /api/settings error:", error);
    return NextResponse.json({ success: false, error: "Failed to update store settings" }, { status: 500 });
  }
}
