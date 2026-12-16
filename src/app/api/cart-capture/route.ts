import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonObject } from "@/lib/http";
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
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const b = parsed.body;
    if (typeof b.phone !== "string" || b.phone.length > 20) return NextResponse.json({ success: false, error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    if (b.name !== undefined && (typeof b.name !== "string" || b.name.length > 100)) return NextResponse.json({ success: false, error: "Name is too long." }, { status: 400 });
    if (b.email !== undefined && b.email !== "" && (typeof b.email !== "string" || b.email.length > 254)) return NextResponse.json({ success: false, error: "Enter a valid email address." }, { status: 400 });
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
