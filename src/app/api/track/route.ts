import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { getVerifiedCustomer } from "@/lib/customer-session";
import { saveWishlist } from "@/lib/engagement";
import { emitEvent } from "@/lib/automations";
import { resolveCart } from "@/lib/notify-cart";

export const dynamic = "force-dynamic";

/**
 * POST /api/track — behaviour signals from SIGNED-IN customers only (guests are never tracked server-side).
 *   { type: "wishlist", slugs: [] }        → server copy of the wishlist (price-drop / back-in-stock alerts)
 *   { type: "cart", items: [{name,quantity}], total } → cart reminder (same as checkout capture)
 *   { type: "view", slug }                 → "looked at a product" (one message a day at most; opted-in contacts only)
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "track", 120, 10 * 60_000);
  if (limited) return limited;
  // getVerifiedCustomer also checks the session version, so a session revoked by a password reset no longer tracks anything
  const me = await getVerifiedCustomer(req).catch(() => null);
  if (!me?.phone) return NextResponse.json({ success: true, tracked: false });
  try {
    const b = await req.json();
    if (b.type === "wishlist" && Array.isArray(b.slugs)) {
      // the storefront keeps product IDs in the wishlist; store slugs (what the alerts match on)
      const { getProductsFromDb } = await import("@/lib/products-store");
      const all = await getProductsFromDb();
      const toSlug = new Map<string, string>();
      for (const p of all) {
        toSlug.set(p.id, p.slug);
        toSlug.set(p.slug, p.slug);
      }
      const slugs = b.slugs.slice(0, 100).map((x: any) => toSlug.get(String(x))).filter(Boolean) as string[];
      const n = await saveWishlist(me.phone, slugs);
      return NextResponse.json({ success: true, tracked: true, count: n });
    }
    // A signed-in customer looked at a product page: feeds the "looked but did not buy" flow (opted-in contacts only)
    if (b.type === "view" && typeof b.slug === "string") {
      const { getProductBySlugFromDb } = await import("@/lib/products-store");
      const product = await getProductBySlugFromDb(b.slug.slice(0, 120));
      if (!product || product.status !== "Published") return NextResponse.json({ success: true, tracked: false });
      const scheduled = await emitEvent("product_viewed", {
        phone: me.phone,
        name: me.name,
        email: me.email,
        product: product.name,
        productSlug: product.slug,
      });
      return NextResponse.json({ success: true, tracked: true, scheduled });
    }
    if (b.type === "cart" && Array.isArray(b.items)) {
      const cart = await resolveCart(b.items); // names and prices from the catalogue, not from the browser
      if (!cart.itemCount) return NextResponse.json({ success: true, tracked: false });
      const scheduled = await emitEvent("cart_abandoned", {
        phone: me.phone,
        name: me.name,
        email: me.email,
        refId: `cart-${Date.now()}`,
        product: cart.product,
        productSlug: cart.productSlug,
        itemCount: cart.itemCount,
        cartValue: cart.cartValue,
      });
      return NextResponse.json({ success: true, tracked: true, scheduled });
    }
    return NextResponse.json({ success: false, error: "Unknown type" }, { status: 400 });
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }
}
