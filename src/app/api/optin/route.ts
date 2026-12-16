import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { upsertContact } from "@/lib/contacts";
import { normalizeIndianNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// POST /api/optin { phone, name?, email?, consent: true, source? } — WhatsApp consent from popups / forms
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "optin", 10, 60 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json();
    if (b?.consent !== true) return NextResponse.json({ success: false, error: "Please tick the WhatsApp consent box." }, { status: 400 });
    if (!normalizeIndianNumber(String(b?.phone || ""))) return NextResponse.json({ success: false, error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    const c = await upsertContact({ phone: b.phone, name: b.name, email: b.email, optIn: true, source: String(b.source || "popup").slice(0, 40) });
    return NextResponse.json({ success: true, optedOut: !!c?.optedOut });
  } catch {
    return NextResponse.json({ success: false, error: "Could not save. Please try again." }, { status: 500 });
  }
}
