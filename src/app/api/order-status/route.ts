import { NextRequest, NextResponse } from "next/server";
import { getOrderByIdFromDb } from "@/lib/orders-store";
import { lookupOrderForTracking } from "@/lib/order-tracking";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const NOT_FOUND = "We could not find an order with these details. Check the order number and the phone number or email used at checkout.";

async function handle(req: NextRequest, orderId: unknown, contact: unknown) {
  const limited = rateLimit(req, "order-status", 20, 15 * 60_000);
  if (limited) return limited;
  if (typeof orderId !== "string" || typeof contact !== "string" || !orderId.trim() || !contact.trim()) {
    return NextResponse.json({ success: false, error: "Enter your order number and the phone number or email used at checkout." }, { status: 400 });
  }
  const order = await lookupOrderForTracking(orderId, contact, getOrderByIdFromDb);
  if (!order) return NextResponse.json({ success: false, error: NOT_FOUND }, { status: 404 });
  return NextResponse.json({ success: true, order }, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/order-status { orderId, contact }  (preferred: keeps phone/email out of URLs and logs)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    return await handle(req, body?.orderId, body?.contact);
  } catch (e: any) {
    console.error("POST /api/order-status error:", e?.message);
    return NextResponse.json({ success: false, error: "Could not look up the order." }, { status: 500 });
  }
}

// GET /api/order-status?order=LK-…&contact=…
export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    return await handle(req, sp.get("order"), sp.get("contact"));
  } catch (e: any) {
    console.error("GET /api/order-status error:", e?.message);
    return NextResponse.json({ success: false, error: "Could not look up the order." }, { status: 500 });
  }
}
