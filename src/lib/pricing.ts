import { getProductsFromDb } from "./products-store";
import { getCombosFromDb } from "./combos-store";
import { getBundlesFromDb } from "./bundles-store";
import { getStoreSettingsFromDb } from "./store-settings";
import { calculateShipping } from "./shipping";
import { getTieredUnitPrice } from "./bulk-pricing";
import { validateCouponInDb } from "./coupons-store";
import { checkPersonalCoupon, isPersonalCoupon } from "./loyalty";

/**
 * Server-side pricing. The browser only sends WHAT is in the cart (id, quantity, pack size);
 * every price, delivery fee and discount is recomputed here from the database.
 */

export interface CartLineInput {
  id: string;
  quantity: number;
  weight?: string;
}

export interface PricedLine {
  id: string;
  name: string;
  weight: string;
  price: number;
  image: string;
  quantity: number;
  lineTotal: number;
  categorySlug?: string;
  category?: string;
}

export type PriceResult =
  | {
      ok: true;
      items: PricedLine[];
      subtotal: number;
      deliveryCharge: number;
      discount: number;
      couponCode?: string;
      total: number;
    }
  | { ok: false; error: string };

const MAX_LINES = 50;
const MAX_QTY = 50;

export function parseCartLines(raw: unknown): CartLineInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LINES) return null;
  const lines: CartLineInput[] = [];
  for (const r of raw) {
    const id = typeof r?.id === "string" ? r.id.trim().slice(0, 120) : "";
    const quantity = Math.floor(Number(r?.quantity));
    if (!id || !Number.isFinite(quantity) || quantity < 1 || quantity > MAX_QTY) return null;
    lines.push({
      id,
      quantity,
      weight: typeof r?.weight === "string" ? r.weight.trim().slice(0, 60) : undefined,
    });
  }
  return lines;
}

/** Resolves cart lines to real products/combos with real prices and stock checks. */
export async function resolveLines(
  lines: CartLineInput[]
): Promise<{ ok: true; items: PricedLine[] } | { ok: false; error: string }> {
  const [products, combos, bundles] = await Promise.all([
    getProductsFromDb("published"),
    getCombosFromDb(true),
    getBundlesFromDb(true),
  ]);
  const items: PricedLine[] = [];
  const productQtyTotals: Record<string, number> = {};
  const variantQtyTotals: Record<string, number> = {};

  for (const line of lines) {
    const product = products.find((p) => p.id === line.id || p.slug === line.id);
    if (product) {
      const weight = line.weight || product.weight || "Standard";
      const variant = product.variants?.find((v) => v.size === weight);
      const effectiveStock = typeof variant?.stock === "number" ? variant.stock : product.stock;
      const out =
        product.inStock === false || (effectiveStock !== undefined && effectiveStock !== null && effectiveStock <= 0);
      if (out) return { ok: false, error: `${product.name} (${weight}) is currently out of stock.` };
      if (effectiveStock !== undefined && effectiveStock !== null && line.quantity > effectiveStock) {
        return { ok: false, error: `Only ${effectiveStock} of ${product.name} (${weight}) are available.` };
      }

      // Always accumulate total quantity per product across all shades/variants for bulk pricing
      productQtyTotals[product.id] = (productQtyTotals[product.id] || 0) + line.quantity;

      const variantMax =
        variant?.maxOrderQuantity && variant.maxOrderQuantity > 0
          ? Math.floor(variant.maxOrderQuantity)
          : null;
      const variantKey = `${product.id}::${weight}`;
      variantQtyTotals[variantKey] = (variantQtyTotals[variantKey] || 0) + line.quantity;

      if (variantMax !== null) {
        if (variantQtyTotals[variantKey] > variantMax) {
          return {
            ok: false,
            error: `Maximum ${variantMax} ${variantMax === 1 ? "unit" : "units"} of ${product.name} (${weight}) allowed per order.`,
          };
        }
      } else {
        if (
          product.maxOrderQuantity &&
          product.maxOrderQuantity > 0 &&
          productQtyTotals[product.id] > product.maxOrderQuantity
        ) {
          return {
            ok: false,
            error: `Maximum ${product.maxOrderQuantity} ${product.maxOrderQuantity === 1 ? "unit" : "units"} of ${product.name} allowed per order.`,
          };
        }
      }

      const price = Number(variant?.price ?? product.price);
      if (!Number.isFinite(price) || price <= 0) {
        return { ok: false, error: `${product.name} is not available right now.` };
      }

      items.push({
        id: product.id,
        name: product.name,
        weight,
        price,
        image: product.image,
        quantity: line.quantity,
        lineTotal: price * line.quantity,
        categorySlug: product.categorySlug,
        category: product.category,
      });
      continue;
    }

    const combo = combos.find((c) => c.id === line.id || c.slug === line.id);
    if (combo) {
      const out = combo.inStock === false || (combo.stock !== undefined && combo.stock !== null && combo.stock <= 0);
      if (out) return { ok: false, error: `${combo.title} is currently out of stock.` };
      if (combo.stock !== undefined && combo.stock !== null && line.quantity > combo.stock) {
        return { ok: false, error: `Only ${combo.stock} of ${combo.title} are available.` };
      }
      const price = Number(combo.price);
      items.push({
        id: combo.id,
        name: combo.title,
        weight: line.weight || "Combo",
        price,
        image: combo.image,
        quantity: line.quantity,
        lineTotal: price * line.quantity,
      });
      continue;
    }

    const bundle = bundles.find((b) => b.id === line.id || b.slug === line.id);
    if (bundle) {
      const out = bundle.inStock === false || (bundle.stock !== undefined && bundle.stock !== null && bundle.stock <= 0);
      if (out) return { ok: false, error: `${bundle.title} is currently out of stock.` };
      if (bundle.stock !== undefined && bundle.stock !== null && line.quantity > bundle.stock) {
        return { ok: false, error: `Only ${bundle.stock} of ${bundle.title} are available.` };
      }
      const price = Number(bundle.price);
      items.push({
        id: bundle.id,
        name: bundle.title,
        weight: line.weight || bundle.packCount || "Hijab Bundle",
        price,
        image: bundle.image,
        quantity: line.quantity,
        lineTotal: price * line.quantity,
      });
      continue;
    }

    return { ok: false, error: "One of the items in your cart is no longer available. Please refresh your cart." };
  }

  // Apply bulk/tiered quantity pricing across all variants of the same product
  for (const item of items) {
    const prod = products.find((p) => p.id === item.id);
    if (prod && Array.isArray(prod.priceTiers) && prod.priceTiers.length > 0) {
      const totalProductQty = productQtyTotals[prod.id] || item.quantity;
      const effectivePrice = getTieredUnitPrice(item.price, totalProductQty, prod.priceTiers);
      item.price = effectivePrice;
      item.lineTotal = effectivePrice * item.quantity;
    }
  }

  return { ok: true, items };
}

/** Full server-side price for a cart: items, delivery fee, coupon discount and total (all in rupees). */
export async function priceCart(
  lines: CartLineInput[],
  couponCode?: string,
  ctx: { phone?: string; state?: string } = {}
): Promise<PriceResult> {
  const resolved = await resolveLines(lines);
  if (!resolved.ok) return resolved;

  const items = resolved.items;
  const subtotal = items.reduce((sum, l) => sum + l.lineTotal, 0);
  const settings = await getStoreSettingsFromDb();
  const deliveryCharge = subtotal <= 0 ? 0 : calculateShipping(items, ctx.state, settings, subtotal).fee;

  let discount = 0;
  let appliedCode: string | undefined;
  const code = (couponCode || "").trim();
  if (code && isPersonalCoupon(code)) {
    const personalError = await checkPersonalCoupon(code, ctx.phone);
    if (personalError) return { ok: false, error: personalError };
  }
  if (code) {
    const result = await validateCouponInDb(
      code,
      subtotal,
      items.map((l) => ({ categorySlug: l.categorySlug, lineTotal: l.lineTotal }))
    );
    if (!result.valid) {
      return { ok: false, error: result.error || "This coupon cannot be applied." };
    }
    discount = result.discount;
    appliedCode = result.coupon?.code || code.toUpperCase();
  }

  const total = Math.max(0, subtotal + deliveryCharge - discount);
  return { ok: true, items, subtotal, deliveryCharge, discount, couponCode: appliedCode, total };
}
