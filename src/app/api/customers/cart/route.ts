import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/session";
import { updateCustomerCartInDb } from "@/lib/customers-store";
import type { CustomerCartItem } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = getCustomerSession(req);
    if (!session?.sub) {
      return NextResponse.json({ success: true, synced: false });
    }
    const body = await req.json().catch(() => null);
    const rawItems = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
    const items: CustomerCartItem[] = rawItems
      .filter((i: any) => i && (i.productId || i.name))
      .map((i: any) => ({
        productId: String(i.productId || ""),
        name: String(i.name || "Product").slice(0, 180),
        slug: i.slug ? String(i.slug).slice(0, 180) : undefined,
        image: i.image ? String(i.image).slice(0, 500) : undefined,
        selectedWeight: i.selectedWeight ? String(i.selectedWeight).slice(0, 100) : undefined,
        quantity: Math.max(1, Math.min(999, Math.floor(Number(i.quantity) || 1))),
        unitPrice: Math.max(0, Number(i.unitPrice) || 0),
      }));

    await updateCustomerCartInDb(session.sub, items);
    return NextResponse.json({ success: true, synced: true, count: items.length });
  } catch (err: any) {
    console.error("POST /api/customers/cart error:", err?.message || err);
    return NextResponse.json({ success: false, error: "Could not sync cart." }, { status: 500 });
  }
}
