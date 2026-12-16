/**
 * Repeat-sales signals for signed-in customers.
 *
 *  - saveWishlist     wishlist kept on the server for logged-in customers → price-drop / back-in-stock alerts
 *  - onProductChanged admin edits a product → price drop / back in stock fan-outs to wishlisters
 *
 * Everything respects WhatsApp consent, STOP, quiet hours and the weekly marketing cap (enforced by the worker).
 * Browsing is not tracked.
 */
import { kvList, kvPut } from "./kv-store";
import { fanoutEvent } from "./automations";
import { stockOf } from "./catalog";
import type { Product } from "@/types";

const WISH = "wishlists";

const istDay = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

interface Wishlist {
  id: string; // phone
  slugs: string[];
  updatedAt: string;
}

/* ------------------------------------------------------------- wishlist */
export async function saveWishlist(phone: string, slugs: string[]) {
  const clean = Array.from(new Set(slugs.map((s) => String(s).slice(0, 120)).filter(Boolean))).slice(0, 100);
  await kvPut<Wishlist>(WISH, { id: phone, slugs: clean, updatedAt: new Date().toISOString() });
  return clean.length;
}

export async function wishlistersOf(slug: string): Promise<string[]> {
  return (await kvList<Wishlist>(WISH)).filter((w) => w.slugs.includes(slug)).map((w) => w.id);
}

/* ------------------------------------------------------ catalogue changes */
const isLive = (p?: Partial<Product> | null) => !!p && p.status === "Published";

/** Total tracked stock across packs; null when any pack is untracked (unlimited). */
function totalStock(p: Product): number | null {
  if (p.variants && p.variants.length) {
    let sum = 0;
    for (const v of p.variants) {
      const s = stockOf(p, v);
      if (s === null) return null;
      sum += s;
    }
    return sum;
  }
  return stockOf(p);
}

/** Called by the admin product API after a create/update. Never throws. */
export async function onProductChanged(before: Product | null, after: Product | null): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    if (!before || !after || !isLive(after)) return out;
    const wishers = await wishlistersOf(after.slug);
    if (!wishers.length) return out;
    const ctx = { product: after.name, productSlug: after.slug, price: after.price, oldPrice: before.price };

    // 1. Cheaper than before (only real prices; enquiry-only items have price 0)
    if (Number(after.price) > 0 && Number(before.price) > 0 && Number(after.price) < Number(before.price)) {
      out.price_drop = await fanoutEvent("price_drop", wishers, ctx, `price-${after.slug}-${after.price}`);
    }
    // 2. Back in stock (wishlisters; "Notify me" requests are handled by fireBackInStock)
    const was = totalStock(before);
    const now = totalStock(after);
    if (was !== null && was <= 0 && (now === null || now > 0)) {
      out.back_in_stock = await fanoutEvent("back_in_stock", wishers, ctx, `bis-${after.slug}-${istDay()}`);
    }
  } catch (e: any) {
    console.warn("onProductChanged:", e?.message);
  }
  return out;
}
