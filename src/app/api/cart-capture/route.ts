import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { upsertContact } from "@/lib/contacts";
import { emitEvent } from "@/lib/automations";
import { normalizeIndianNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * POST /api/cart-capture { phone, name?, email?, items: [{ name, quantity }], total, optIn }
 * Called by checkout once a valid phone is typed. Records WhatsApp consent (if ticked) and schedules
 * abandoned-cart reminders, which are cancelled automatically when the order is placed.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "cart-capture", 20, 60 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json();
    if (!normalizeIndianNumber(String(b?.phone || ""))) return NextResponse.json({ success: false, error: "Invalid phone" }, { status: 400 });
    const items = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
    if (!items.length) return NextResponse.json({ success: true, scheduled: 0 });
    await upsertContact({ phone: b.phone, name: b.name, email: b.email, optIn: b.optIn === true, source: "checkout" });
    const scheduled = await emitEvent("cart_abandoned", {
      phone: b.phone,
      name: b.name,
      email: b.email,
      refId: `cart-${Date.now()}`,
      product: String(items[0]?.name || "").slice(0, 80),
      itemCount: items.reduce((n: number, i: any) => n + (Number(i?.quantity) || 1), 0),
      cartValue: Number(b.total) || 0,
    });
    return NextResponse.json({ success: true, scheduled });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
