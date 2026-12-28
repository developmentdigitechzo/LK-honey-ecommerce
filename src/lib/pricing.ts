import type { Product } from "@/types";
import { getProductsFromDb } from "./products-store";
import { getStoreSettingsFromDb, type StoreSettings } from "./store-settings";
import { calculateShipping, canonicalState } from "./shipping";
import { tieredLineUnitPrice } from "./bulk-pricing";
import { validateCouponInDb, type CouponCheck } from "./coupons-store";
import { getAvailability, MAX_QTY_PER_LINE } from "./catalog";

/**
 * Server-side pricing. The browser only sends WHAT is in the cart (id, quantity, pack size);
 * every price, delivery fee and discount is recomputed here from the catalogue. Client prices are ignored.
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
  sku?: string;
  categorySlug?: string;
  category?: string;
}

export type PriceResult =
  | {
      ok: true;
      items: PricedLine[];
      subtotal: number;
      deliveryCharge: number;
      /** true when delivery charges are not configured yet (fee 0, show the note). */
      deliveryPending?: boolean;
      deliveryNote?: string;
      /** true when no state was given (display estimate from /api/quote only; never for orders). */
      deliveryEstimated?: boolean;
      codFee?: number;
      discount: number;
      couponCode?: string;
      total: number;
    }
  | { ok: false; error: string; code?: string };

const MAX_LINES = 30;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Validates the raw cart from the browser. Returns null when malformed. */
export function parseCartLines(raw: unknown): CartLineInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LINES) return null;
  const lines: CartLineInput[] = [];
  for (const r of raw as any[]) {
    const id = typeof r?.id === "string" ? r.id.trim().slice(0, 120) : "";
    const q = r?.quantity;
    // Must be a real JS integer: booleans, arrays and numeric strings are rejected (no coercion).
    if (!id || typeof q !== "number" || !Number.isInteger(q) || q < 1 || q > MAX_QTY_PER_LINE) return null;
    lines.push({ id, quantity: q, weight: typeof r?.weight === "string" ? r.weight.trim().slice(0, 60) : undefined });
  }
  return lines;
}

/**
 * Resolves cart lines against a product list: purchasability, stock, per-order limits and real prices.
 * Pure (no I/O) so it can be unit-tested; `resolveLines` loads the catalogue and calls it.
 */
export function resolveLinesAgainst(
  products: Product[],
  lines: CartLineInput[]
): { ok: true; items: PricedLine[] } | { ok: false; error: string; code?: string } {
  const items: PricedLine[] = [];
  const productQty: Record<string, number> = {};
  const packQty: Record<string, number> = {};

  for (const line of lines) {
    const product = products.find((p) => p.id === line.id || p.slug === line.id);
    if (!product) {
      return { ok: false, code: "not_found", error: "One of the items in your cart is no longer available. Please refresh your cart." };
    }
    const a = getAvailability(product, line.weight || null);
    const label = a.variant ? `${product.name} (${a.variant.size})` : product.name;
    if (!a.purchasable) {
      const error =
        a.reason === "enquiry_only"
          ? `${product.name} is not sold online yet. Please ask us on WhatsApp.`
          : a.reason === "out_of_stock"
          ? `${label} is out of stock.`
          : a.reason === "no_variant"
          ? `Please choose a valid pack size for ${product.name}.`
          : `${product.name} is not available right now.`;
      return { ok: false, code: a.reason, error };
    }
    const size = a.variant?.size || product.weight || "";
    const key = `${product.id}::${size}`;
    packQty[key] = (packQty[key] || 0) + line.quantity;
    productQty[product.id] = (productQty[product.id] || 0) + line.quantity;

    if (a.stock !== null && packQty[key] > a.stock) {
      return { ok: false, code: "insufficient_stock", error: `Only ${a.stock} of ${label} left in stock.` };
    }
    const packMax = a.variant?.maxOrderQuantity && a.variant.maxOrderQuantity > 0 ? a.variant.maxOrderQuantity : null;
    if (packMax !== null && packQty[key] > packMax) {
      return { ok: false, code: "max_qty", error: `Maximum ${packMax} of ${label} per order.` };
    }
    if (packMax === null && product.maxOrderQuantity && productQty[product.id] > product.maxOrderQuantity) {
      return { ok: false, code: "max_qty", error: `Maximum ${product.maxOrderQuantity} of ${product.name} per order.` };
    }
    if (packQty[key] > MAX_QTY_PER_LINE) {
      return { ok: false, code: "max_qty", error: `Maximum ${MAX_QTY_PER_LINE} of ${label} per order.` };
    }

    items.push({
      id: product.id,
      name: product.name,
      weight: size,
      price: a.price,
      image: product.image,
      quantity: line.quantity,
      lineTotal: round2(a.price * line.quantity),
      sku: a.variant?.sku,
      categorySlug: product.categorySlug,
      category: product.category,
    });
  }

  // Optional quantity pricing. Products without packs: tiers by total units of the product.
  // Products with packs: only tiers naming that pack, by units of that pack (never across pack sizes).
  for (const item of items) {
    const prod = products.find((p) => p.id === item.id);
    if (!prod) continue;
    const unit = tieredLineUnitPrice(
      prod,
      item.weight,
      item.price,
      packQty[`${prod.id}::${item.weight}`] || item.quantity,
      productQty[prod.id] || item.quantity
    );
    if (unit < item.price) {
      item.price = unit;
      item.lineTotal = round2(unit * item.quantity);
    }
  }
  return { ok: true, items };
}

export async function resolveLines(lines: CartLineInput[]) {
  return resolveLinesAgainst(await getProductsFromDb("published", { fresh: true }), lines);
}

export interface PriceContext {
  phone?: string;
  email?: string;
  state?: string;
  paymentMethod?: "online" | "cod";
  /**
   * Display-only estimate (cart page before an address exists): a MISSING state is allowed and priced as
   * the home state, with `deliveryEstimated: true`. Never set this on a path that takes an order or payment.
   */
  allowMissingState?: boolean;
}

/**
 * Pure total calculation from resolved items + settings + an already-checked coupon. Exported for tests.
 */
export function totalsFor(
  items: PricedLine[],
  settings: StoreSettings,
  coupon: CouponCheck | null,
  ctx: PriceContext = {}
): PriceResult {
  const subtotal = round2(items.reduce((s, l) => s + l.lineTotal, 0));
  // The delivery state decides the fee and whether we deliver at all: it must be a real Indian state.
  const rawState = typeof ctx.state === "string" ? ctx.state.trim() : "";
  const state = canonicalState(rawState);
  const estimated = !rawState && ctx.allowMissingState === true;
  if (!state && !estimated) {
    return {
      ok: false,
      code: "invalid_state",
      error: rawState ? "Please choose a valid Indian state for delivery." : "Please choose your state for delivery.",
    };
  }
  const ship = calculateShipping(items, state || undefined, settings, subtotal);
  if (!ship.serviceable) return { ok: false, code: "not_serviceable", error: ship.note };

  let codFee = 0;
  if (ctx.paymentMethod === "cod") {
    if (settings.codEnabled !== true) return { ok: false, code: "cod_disabled", error: "Cash on delivery is not available right now. Please pay online." };
    if (settings.codMaxOrderValue && subtotal > settings.codMaxOrderValue) {
      return { ok: false, code: "cod_limit", error: `Cash on delivery is available for orders up to ₹${settings.codMaxOrderValue}.` };
    }
    codFee = Math.max(0, Number(settings.codFee) || 0);
  }

  let discount = 0;
  let couponCode: string | undefined;
  if (coupon) {
    if (!coupon.valid) return { ok: false, code: "coupon", error: coupon.error || "This coupon cannot be applied." };
    discount = Math.min(subtotal, coupon.discount);
    couponCode = coupon.coupon?.code;
  }

  const total = round2(Math.max(0, subtotal - discount + ship.fee + codFee));
  return {
    ok: true,
    items,
    subtotal,
    deliveryCharge: ship.fee,
    deliveryPending: ship.pending || undefined,
    deliveryNote: estimated ? ship.note || "Delivery charge is confirmed at checkout once you choose your state." : ship.note || undefined,
    ...(estimated ? { deliveryEstimated: true } : {}),
    codFee: codFee || undefined,
    discount,
    couponCode,
    total,
  };
}

/** Full server-side price for a cart: items, delivery fee, coupon discount and total (rupees). */
export async function priceCart(lines: CartLineInput[], couponCode?: string, ctx: PriceContext = {}): Promise<PriceResult> {
  const resolved = await resolveLines(lines);
  if (!resolved.ok) return resolved;
  // Money path: settings (COD on/off, COD fee and limit, shipping rates, serviceable states) are read fresh, like products,
  // so another instance never prices with a value the owner already changed. A read error fails the quote.
  const settings = await getStoreSettingsFromDb({ fresh: true, strict: true });
  const code = (couponCode || "").trim();
  const subtotal = resolved.items.reduce((s, l) => s + l.lineTotal, 0);
  const coupon = code
    ? await validateCouponInDb(
        code,
        subtotal,
        resolved.items.map((l) => ({ categorySlug: l.categorySlug, lineTotal: l.lineTotal })),
        { phone: ctx.phone, email: ctx.email }
      )
    : null;
  return totalsFor(resolved.items, settings, coupon, ctx);
}
