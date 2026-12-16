import { Product, ProductPriceTier } from "@/types";

/**
 * Returns sorted, valid quantity price tiers (ascending by minQty).
 */
export function normalizePriceTiers(tiers?: ProductPriceTier[] | null): ProductPriceTier[] {
  if (!Array.isArray(tiers)) return [];
  return tiers
    .map((t) => ({
      minQty: Math.floor(Number(t?.minQty) || 0),
      price: Number(t?.price) || 0,
    }))
    .filter((t) => t.minQty >= 2 && t.price > 0)
    .sort((a, b) => a.minQty - b.minQty);
}

/**
 * Computes the effective unit price for a product given the total quantity
 * of that product across all variants/colours in the cart/order.
 */
export function getTieredUnitPrice(
  basePrice: number,
  totalProductQty: number,
  priceTiers?: ProductPriceTier[] | null
): number {
  const tiers = normalizePriceTiers(priceTiers);
  if (tiers.length === 0 || totalProductQty <= 0) return basePrice;

  let effective = basePrice;
  for (const tier of tiers) {
    if (totalProductQty >= tier.minQty) {
      effective = tier.price;
    }
  }
  return effective;
}

/**
 * Returns the next tier nudge if the shopper can save more by adding units.
 */
export function getNextPriceTierNudge(
  totalProductQty: number,
  priceTiers?: ProductPriceTier[] | null
): { needed: number; nextMinQty: number; nextPrice: number } | null {
  const tiers = normalizePriceTiers(priceTiers);
  for (const tier of tiers) {
    if (totalProductQty < tier.minQty) {
      return {
        needed: tier.minQty - totalProductQty,
        nextMinQty: tier.minQty,
        nextPrice: tier.price,
      };
    }
  }
  return null;
}

export function getProductEffectiveUnitPrice(
  product: Pick<Product, "price" | "priceTiers">,
  totalProductQty: number,
  variantPrice?: number
): number {
  const base = variantPrice !== undefined && variantPrice > 0 ? variantPrice : Number(product.price) || 0;
  return getTieredUnitPrice(base, totalProductQty, product.priceTiers);
}
