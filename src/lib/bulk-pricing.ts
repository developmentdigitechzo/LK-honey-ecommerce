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

/**
 * Tiers that apply to one pack of a product: for a product without packs (variants) every tier;
 * for a product with packs only the tiers naming that pack size (`size`). Tiers without a size on a
 * product with packs are ignored (they were ambiguous: a 500 g tier price must never apply to the 1 kg pack).
 */
export function tiersForPack(
  product: Pick<Product, "priceTiers" | "variants">,
  size?: string | null
): ProductPriceTier[] {
  const tiers = Array.isArray(product.priceTiers) ? product.priceTiers : [];
  if (!product.variants?.length) return tiers;
  const want = String(size || "").trim().toLowerCase();
  if (!want) return [];
  return tiers.filter((t) => typeof t?.size === "string" && t.size.trim().toLowerCase() === want);
}

/**
 * The unit price one cart line pays, using the SAME rules as the server (resolveLinesAgainst):
 * products without packs: tiers by total units of the product; products with packs: only tiers naming
 * that pack, by units of that pack. A tier never raises the price above the base price.
 * `qtyOfPack` / `qtyOfProduct` are the units in the cart for this pack / this whole product.
 */
export function tieredLineUnitPrice(
  product: Pick<Product, "priceTiers" | "variants">,
  size: string | null | undefined,
  basePrice: number,
  qtyOfPack: number,
  qtyOfProduct: number
): number {
  const tiers = tiersForPack(product, size);
  if (!tiers.length) return basePrice;
  const qty = product.variants?.length ? qtyOfPack : qtyOfProduct;
  const unit = getTieredUnitPrice(basePrice, qty, tiers);
  return unit > 0 && unit < basePrice ? unit : basePrice;
}
