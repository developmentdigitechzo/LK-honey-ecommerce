import type { Product, ProductVariant } from "@/types";

/**
 * Purchasability rules, shared by the server (pricing / checkout) and the UI (buttons, badges).
 * Pure functions only: safe to import from client components.
 *
 * A product + pack size is PURCHASABLE only when ALL of these hold:
 *   1. the product is Published (missing status counts as Published for older data),
 *   2. the chosen pack exists (products with variants must match a variant size),
 *   3. its price is > 0 (no price = "enquiry only", e.g. Honey Mixed Nuts until the client confirms it),
 *   4. it is in stock: the product's manual `inStock` switch is not false AND, when stock is tracked
 *      (a number on the variant, or on the product when it has no variants), that number is > 0.
 *      stock undefined / null = not tracked → available.
 */

export type UnavailableReason = "not_published" | "no_variant" | "enquiry_only" | "out_of_stock";

export interface Availability {
  purchasable: boolean;
  reason?: UnavailableReason;
  /** True when the product (any pack) has no price yet: show "Ask on WhatsApp" instead of "Add to cart". */
  enquiryOnly: boolean;
  /** Unit price of the chosen pack (0 when not priced). */
  price: number;
  /** Remaining stock for the chosen pack, or null when not tracked. */
  stock: number | null;
  /** Max units per order for the chosen pack (null = only the global cap). */
  maxPerOrder: number | null;
  variant?: ProductVariant;
  label: string;
}

/** Global safety cap per cart line (protects against typos and abuse). */
export const MAX_QTY_PER_LINE = 50;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function isPublished(product: Pick<Product, "status">): boolean {
  const s = String(product.status ?? "Published").trim().toLowerCase();
  return s === "" || s === "published";
}

/** The variant for a pack size; the first variant when no size is given. Undefined when the product has no variants. */
export function resolveVariant(product: Pick<Product, "variants">, size?: string | null): ProductVariant | undefined {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (!variants.length) return undefined;
  if (!size) return variants[0];
  const want = String(size).trim().toLowerCase();
  return variants.find((v) => String(v.size || "").trim().toLowerCase() === want);
}

export function hasVariants(product: Pick<Product, "variants">): boolean {
  return Array.isArray(product.variants) && product.variants.length > 0;
}

/** Price of a pack: the variant price when it has variants, else the product price. 0 = not priced. */
export function unitPriceOf(product: Pick<Product, "price" | "variants">, variant?: ProductVariant): number {
  const raw = hasVariants(product) ? variant?.price : product.price;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

/** Tracked stock for a pack, or null when not tracked. */
export function stockOf(product: Pick<Product, "stock" | "variants">, variant?: ProductVariant): number | null {
  if (hasVariants(product)) return isNum(variant?.stock) ? Math.max(0, Math.floor(variant!.stock as number)) : null;
  return isNum(product.stock) ? Math.max(0, Math.floor(product.stock as number)) : null;
}

/** True when no pack of the product has a price (show it as enquiry-only). */
export function isEnquiryOnly(product: Pick<Product, "price" | "variants">): boolean {
  if (hasVariants(product)) return !product.variants!.some((v) => Number(v.price) > 0);
  return !(Number(product.price) > 0);
}

export function getAvailability(product: Product, size?: string | null): Availability {
  const variant = resolveVariant(product, size);
  const enquiryOnly = isEnquiryOnly(product);
  const price = unitPriceOf(product, variant);
  const stock = stockOf(product, variant);
  const maxRaw = variant?.maxOrderQuantity ?? product.maxOrderQuantity ?? null;
  const maxPerOrder = isNum(maxRaw) && maxRaw > 0 ? Math.floor(maxRaw) : null;
  const base = { enquiryOnly, price, stock, maxPerOrder, variant };

  if (!isPublished(product)) return { ...base, purchasable: false, reason: "not_published", label: "Not available" };
  if (hasVariants(product) && !variant) return { ...base, purchasable: false, reason: "no_variant", label: "Choose a pack size" };
  if (price <= 0) return { ...base, purchasable: false, reason: "enquiry_only", label: "Price on request" };
  if (product.inStock === false || (stock !== null && stock <= 0)) {
    return { ...base, purchasable: false, reason: "out_of_stock", label: "Out of stock" };
  }
  return { ...base, purchasable: true, label: "In stock" };
}

/** Convenience wrapper for buttons: can this product (and pack) be added to the cart? */
export function isPurchasable(product: Product, variant?: ProductVariant | string | null): boolean {
  const size = typeof variant === "string" ? variant : variant?.size;
  return getAvailability(product, size).purchasable;
}

/** Most units one order may contain for this pack (min of stock, per-pack/product limit and the global cap). */
export function maxOrderableQty(product: Product, size?: string | null): number {
  const a = getAvailability(product, size);
  if (!a.purchasable) return 0;
  let max = MAX_QTY_PER_LINE;
  if (a.maxPerOrder !== null) max = Math.min(max, a.maxPerOrder);
  if (a.stock !== null) max = Math.min(max, a.stock);
  return Math.max(0, max);
}

/** Lowest priced pack, for "from ₹750" labels. 0 when nothing is priced. */
export function fromPrice(product: Pick<Product, "price" | "variants">): number {
  if (!hasVariants(product)) return unitPriceOf(product);
  const prices = product.variants!.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : 0;
}

const searchNorm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** The one search rule, used by the search panel and the shop list, so both always show the same products. */
export function matchesSearch(p: Product, query: string): boolean {
  const q = searchNorm(query);
  if (!q) return true;
  const packs = (p.variants?.length ? p.variants.flatMap((v) => [v.size, v.sku]) : [p.weight]).filter(Boolean).join(" ");
  // "1kg" and "1 kg" mean the same pack.
  return searchNorm(`${p.name} ${p.category} ${p.description || ""} ${packs}`).includes(q) || searchNorm(packs).replace(/(\d) (?=k?g\b)/g, "$1").includes(q);
}
