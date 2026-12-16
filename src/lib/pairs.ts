import type { Product } from "@/types";
import { getAvailability, isEnquiryOnly } from "./catalog";

/**
 * "Pairs well with": other real, buyable products.
 *  1. The owner's list (product.relatedIds), in the order they set it.
 *  2. Otherwise (or to fill up) the other products in the same category: for a honey, the other honeys.
 * Never the product itself, never something that cannot be bought (unpublished, enquiry-only, sold out).
 * Pure: safe on server and client.
 */
export function pairsFor(product: Product, all: Product[], limit = 4): Product[] {
  const buyable = (p: Product) => p.id !== product.id && !isEnquiryOnly(p) && getAvailability(p, p.variants?.[0]?.size || p.weight || null).purchasable;
  const byId = new Map(all.map((p) => [p.id, p]));
  const out: Product[] = [];
  const add = (p?: Product) => {
    if (p && buyable(p) && !out.some((x) => x.id === p.id)) out.push(p);
  };
  for (const id of product.relatedIds || []) add(byId.get(id));
  if (!(product.relatedIds || []).length) {
    for (const p of all) if (p.categorySlug === product.categorySlug) add(p);
  }
  return out.slice(0, limit);
}

/** Suggestions for a whole cart: pairs of the lines, minus what is already in the cart. */
export function pairsForCart(cartProducts: Product[], all: Product[], limit = 4): Product[] {
  const inCart = new Set(cartProducts.map((p) => p.id));
  const out: Product[] = [];
  for (const p of cartProducts) {
    for (const q of pairsFor(p, all, 8)) {
      if (!inCart.has(q.id) && !out.some((x) => x.id === q.id)) out.push(q);
    }
  }
  return out.slice(0, limit);
}
