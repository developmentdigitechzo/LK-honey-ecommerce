import { NextResponse } from "next/server";
import { getProductsFromDb } from "@/lib/products-store";
import { getOrdersFromDb } from "@/lib/orders-store";

export const dynamic = "force-dynamic";

let cache: { at: number; body: any } | null = null;

/**
 * GET /api/style/catalog — light product list for the on-device AI (Shade Mirror, Stylist, cross-sell)
 * plus real "bought together" counts from orders (no customer data).
 */
export async function GET() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return NextResponse.json(cache.body);
  const products = await getProductsFromDb("published");
  const lite = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    mrp: p.mrp ?? p.originalPrice,
    image: p.image,
    weight: p.weight,
    categorySlug: p.categorySlug,
    inStock: p.inStock,
    stock: p.stock,
    badge: p.badge,
  }));
  // co-purchase pairs from the last 500 orders
  const idToSlug = Object.fromEntries(products.map((p) => [p.id, p.slug]));
  const together: Record<string, Record<string, number>> = {};
  const orders = (await getOrdersFromDb().catch(() => [])).filter((o: any) => o.status !== "Cancelled").slice(0, 500);
  for (const o of orders as any[]) {
    const slugs = Array.from(new Set((o.items || []).map((i: any) => idToSlug[i.id]).filter(Boolean))) as string[];
    for (const a of slugs) for (const b of slugs) if (a !== b) ((together[a] ||= {})[b] = (together[a][b] || 0) + 1);
  }
  const body = { success: true, products: lite, together };
  cache = { at: Date.now(), body };
  return NextResponse.json(body);
}
