import { NextRequest, NextResponse } from "next/server";
import { sendTestSmtpEmail } from "@/lib/subscribers-store";
import { getStoreSettingsFromDb } from "@/lib/store-settings";
import { isValidEmail } from "@/lib/http";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "settings");
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => ({}));
    // default recipient: the store's own email from Settings (never a hard-coded third-party address)
    const fallback = (await getStoreSettingsFromDb()).storeEmail || "";
    const targetEmail = isValidEmail(body?.email) ? String(body.email).trim() : fallback;
    if (!isValidEmail(targetEmail)) {
      return NextResponse.json({ success: false, error: "Enter an email address to send the test to (or save the store email first)." }, { status: 400 });
    }

    const result = await sendTestSmtpEmail(targetEmail);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (error: any) {
    console.error("Test email API error:", error);
    return NextResponse.json({ success: false, error: "Could not send the test email." }, { status: 500 });
  }
}
