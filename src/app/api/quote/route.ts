import { NextRequest, NextResponse } from "next/server";
import { parseCartLines, priceCart } from "@/lib/pricing";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonObject } from "@/lib/http";
import { isDbBusyError } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/quote — the server's price for a cart, before payment (no order is created).
 * Body: { items: [{ id, weight?, quantity }], couponCode?, state?, phone?, email?, paymentMethod?: "online" | "cod" }
 * 200 { success: true, items, subtotal, deliveryCharge, deliveryPending?, deliveryNote?, codFee?, discount, couponCode?, total }
 * 400 { success: false, error, code }  code: not_found | not_published | no_variant | enquiry_only | out_of_stock |
 *     insufficient_stock | max_qty | coupon | cod_disabled | cod_limit | not_serviceable | invalid_cart | invalid_state
 * `state` is optional here (cart page): without it the delivery fee is an estimate (`deliveryEstimated: true`).
 * The UI may show its own estimate, but this (and /api/create-order) is what the customer pays.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "quote", 120, 10 * 60_000);
  if (limited) return limited;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const b = parsed.body;
    const lines = parseCartLines(b?.items);
    if (!lines) {
      return NextResponse.json({ success: false, code: "invalid_cart", error: "Your cart is empty or has an invalid quantity." }, { status: 400 });
    }
    const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : undefined);
    const state = str(b?.state, 60);
    const result = await priceCart(lines, str(b?.couponCode, 40), {
      state,
      // The cart page has no address yet: a MISSING state gives a display estimate (deliveryEstimated: true).
      // An unknown state is a 400 invalid_state. /api/create-order and /api/orders always require a real state.
      allowMissingState: !state,
      phone: str(b?.phone, 20),
      email: str(b?.email, 160),
      paymentMethod: b?.paymentMethod === "cod" ? "cod" : "online",
    });
    if (!result.ok) {
      return NextResponse.json({ success: false, code: result.code, error: result.error }, { status: 400 });
    }
    const { ok: _ok, ...quote } = result;
    return NextResponse.json({ success: true, ...quote }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    console.error("POST /api/quote:", e?.message);
    // Pool exhausted / DB overloaded: tell the client to retry shortly instead of a generic failure.
    const busy = isDbBusyError(e);
    return NextResponse.json(
      { success: false, error: busy ? "We are very busy right now. Please try again in a few seconds." : "Could not price the cart." },
      { status: busy ? 503 : 500, headers: { "Cache-Control": "no-store", ...(busy ? { "Retry-After": "3" } : {}) } }
    );
  }
}
