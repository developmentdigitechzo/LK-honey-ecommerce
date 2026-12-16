import { NextRequest, NextResponse } from "next/server";
import { getVerifiedCustomer } from "@/lib/customer-session";
import { updateCustomerCartInDb } from "@/lib/customers-store";
import { rateLimit } from "@/lib/rate-limit";
import type { CustomerCartItem } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "customer-cart", 60, 10 * 60_000);
    if (limited) return limited;
    const me = await getVerifiedCustomer(req);
    if (!me) {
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
        image: typeof i.image === "string" && /^(\/(?!\/)|https?:\/\/)/.test(i.image) ? i.image.slice(0, 500) : undefined,
        selectedWeight: i.selectedWeight ? String(i.selectedWeight).slice(0, 100) : undefined,
        quantity: Math.max(1, Math.min(999, Math.floor(Number(i.quantity) || 1))),
        unitPrice: 0, // never trust a browser-supplied price: the real price always comes from the catalogue at checkout
      }));

    await updateCustomerCartInDb(me.id, items);
    return NextResponse.json({ success: true, synced: true, count: items.length });
  } catch (err: any) {
    console.error("POST /api/customers/cart error:", err?.message || err);
    return NextResponse.json({ success: false, error: "Could not sync cart." }, { status: 500 });
  }
}
