import { NextRequest, NextResponse } from "next/server";
import { getOrderByIdFromDb } from "@/lib/orders-store";
import { contactMatchesOrder } from "@/lib/order-tracking";
import { getVerifiedCustomer } from "@/lib/customer-session";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonObject } from "@/lib/http";
import type { Order } from "@/types";

export const dynamic = "force-dynamic";

const NOT_FOUND = "We could not find that order. Check the order number and the phone number or email used at checkout.";

/** The signed-in customer owns the order: linked by customer id, or placed with the account's email (never by phone). */
function ownedBy(order: Order, me: { id: string; email: string }): boolean {
  if (order.customerId && order.customerId === me.id) return true;
  const a = (order.customer?.email || "").trim().toLowerCase();
  const b = (me.email || "").trim().toLowerCase();
  return !!a && a === b;
}

/**
 * POST /api/reorder { orderId, contact? }
 * Returns ONLY the pack lines of an earlier order ({ id, name, weight, quantity }) so the storefront can put the
 * still-purchasable ones back in the cart at CURRENT prices. No prices, address, phone or payment data.
 * Allowed for the signed-in customer who owns the order, or for anyone who knows the order id AND the phone/email
 * on it (the same rule as order tracking). Anything else is the same 404 as "no such order".
 */
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "reorder", 30, 15 * 60_000);
    if (limited) return limited;
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const { orderId, contact } = parsed.body;
    if (typeof orderId !== "string" || !orderId.trim() || orderId.length > 40) {
      return NextResponse.json({ success: false, error: "Enter a valid order number." }, { status: 400 });
    }
    if (contact !== undefined && (typeof contact !== "string" || contact.length > 191)) {
      return NextResponse.json({ success: false, error: NOT_FOUND }, { status: 404 });
    }

    const order = await getOrderByIdFromDb(orderId);
    let allowed = false;
    if (order) {
      const me = await getVerifiedCustomer(req).catch(() => null);
      allowed = (!!me && ownedBy(order, me)) || (!!contact && contactMatchesOrder(order, contact));
    }
    if (!order || !allowed) return NextResponse.json({ success: false, error: NOT_FOUND }, { status: 404, headers: { "Cache-Control": "no-store" } });

    const lines = (order.items || [])
      .filter((i) => i.id && Number(i.quantity) > 0)
      .map((i) => ({ id: i.id, name: i.name, weight: i.weight || undefined, quantity: Math.floor(Number(i.quantity)) }));
    return NextResponse.json({ success: true, orderId: order.id, lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    console.error("POST /api/reorder error:", e?.message);
    return NextResponse.json({ success: false, error: "Could not load that order. Please try again." }, { status: 500 });
  }
}
