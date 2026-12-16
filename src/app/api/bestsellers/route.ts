import { NextResponse } from "next/server";
import { getProductSalesCountMap } from "@/lib/orders-store";

export const dynamic = "force-dynamic";

/** Real sales only: nothing is returned until the shop has actually sold at least this many units in the window. */
const MIN_UNITS = 3;
const WINDOW_DAYS = 180;
const MAX_IDS = 4;

/**
 * GET /api/bestsellers -> { productIds: string[] }  (most ordered first, from real orders, cancelled excluded)
 * Only product ids are returned, never counts, customers or order data. Empty until there is enough real history,
 * and the storefront shows no "bestseller" label unless this list has the product in it.
 */
export async function GET() {
  try {
    const map = await getProductSalesCountMap(WINDOW_DAYS);
    const ranked = Object.entries(map)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]);
    const total = ranked.reduce((s, [, n]) => s + n, 0);
    const productIds = total >= MIN_UNITS ? ranked.slice(0, MAX_IDS).map(([id]) => id) : [];
    return NextResponse.json({ success: true, productIds }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ success: true, productIds: [] });
  }
}
