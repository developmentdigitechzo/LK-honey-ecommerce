import { NextResponse } from "next/server";
import { getBestsellerIds } from "@/lib/bestsellers";

export const dynamic = "force-dynamic";

/**
 * GET /api/bestsellers -> { productIds: string[] }  (most ordered first)
 * Real sales only (Paid or Delivered orders, at least 5 units of the product in 180 days, see src/lib/bestsellers.ts),
 * cached on the server for 10 minutes. Only product ids are returned, never counts, customers or order data. Empty
 * until there is enough real history, and the storefront shows no "bestseller" label unless the product is in the list.
 */
export async function GET() {
  try {
    const productIds = await getBestsellerIds();
    return NextResponse.json({ success: true, productIds }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ success: true, productIds: [] });
  }
}
