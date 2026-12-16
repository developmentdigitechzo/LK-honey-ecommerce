import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonObject } from "@/lib/http";
import { upsertContact } from "@/lib/contacts";
import { normalizeIndianNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// POST /api/optin { phone, name?, email?, consent: true, source? } — WhatsApp consent from popups / forms
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "optin", 10, 60 * 60_000);
  if (limited) return limited;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const b = parsed.body;
    if (typeof b.phone !== "string" || b.phone.length > 20) return NextResponse.json({ success: false, error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    if (b.name !== undefined && (typeof b.name !== "string" || b.name.length > 100)) return NextResponse.json({ success: false, error: "Name is too long." }, { status: 400 });
    if (b.email !== undefined && b.email !== "" && (typeof b.email !== "string" || b.email.length > 254)) return NextResponse.json({ success: false, error: "Enter a valid email address." }, { status: 400 });
    if (b?.consent !== true) return NextResponse.json({ success: false, error: "Please tick the WhatsApp consent box." }, { status: 400 });
    if (!normalizeIndianNumber(String(b?.phone || ""))) return NextResponse.json({ success: false, error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    // Web opt-in: stored as UNCONFIRMED (anyone can type any number); marketing waits for confirmation.
    const c = await upsertContact({ phone: b.phone, name: b.name, email: b.email, optIn: true, source: String(b.source || "popup").slice(0, 40) });
    return NextResponse.json({ success: true, optedOut: !!c?.optedOut });
  } catch {
    return NextResponse.json({ success: false, error: "Could not save. Please try again." }, { status: 500 });
  }
}
