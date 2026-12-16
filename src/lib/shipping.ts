/**
 * Delivery charge calculator (shared by the server price check and the cart/checkout UI).
 *
 * The client has NOT confirmed delivery areas or charges yet, so the default is mode "pending":
 * no delivery fee is added and the UI shows `note` ("Delivery charges will be confirmed …").
 * Admin → Settings can switch to:
 *   - "free"  : always free delivery
 *   - "flat"  : one flat fee (optionally a different fee outside the home state)
 *   - "tiers" : fee by order value (e.g. ₹0–₹999 → ₹60, ₹1,000+ → ₹40)
 * plus an optional "free delivery above ₹X" threshold and an optional list of serviceable states.
 * Pure functions only: safe to import from client components.
 */

export type ShippingMode = "pending" | "free" | "flat" | "tiers";

export interface ShippingTier {
  /** Tier applies when the subtotal is at least this amount (₹). */
  minSubtotal: number;
  fee: number;
}

export interface ShippingConfig {
  shippingMode?: ShippingMode;
  /** Flat fee (mode "flat"). */
  flatFee?: number;
  /** Home state for the optional out-of-state fee. */
  homeState?: string;
  /** Flat fee outside the home state (mode "flat"); null/undefined = same as flatFee. */
  otherStatesFee?: number | null;
  /** Fee tiers by subtotal (mode "tiers"). */
  shippingTiers?: ShippingTier[];
  /** Free delivery when the subtotal reaches this amount. 0 / undefined = off. */
  freeShippingAbove?: number;
  /** States we deliver to. Empty = all of India. */
  serviceableStates?: string[];
  courierName?: string;
  /** Free text such as "3–5 working days". Empty = not shown. */
  deliveryEstimate?: string;
  /** Shown when mode is "pending". */
  pendingNote?: string;
}

export interface ShippingLineInput {
  quantity: number;
  categorySlug?: string;
  category?: string;
  name?: string;
  weightGrams?: number;
}

export interface ShippingCalculationResult {
  fee: number;
  isFree: boolean;
  /** true while the store has not configured delivery charges (fee is 0, show `note`). */
  pending: boolean;
  /** false when the delivery state is outside `serviceableStates`. */
  serviceable: boolean;
  note: string;
  zone: "home" | "other";
  courier: string;
  estimatedDays: string;
  /** Free-delivery threshold (₹), 0 when there is none. */
  freeShippingThreshold: number;
  /** ₹ still needed for free delivery (0 when free or no threshold). */
  freeShippingRemaining: number;
  /** 0–100 progress towards free delivery. */
  freeShippingProgress: number;
  /** Kept for older UI code; always false (no time-limited promo engine). */
  promoFreeShippingApplied: boolean;
}

export const DEFAULT_PENDING_NOTE = "Delivery charges are being finalised. We will confirm them with you on WhatsApp before dispatch.";

export const DEFAULT_SHIPPING_CONFIG: Required<Omit<ShippingConfig, "otherStatesFee">> & { otherStatesFee: number | null } = {
  shippingMode: "pending",
  flatFee: 0,
  homeState: "Tamil Nadu",
  otherStatesFee: null,
  shippingTiers: [],
  freeShippingAbove: 0,
  serviceableStates: [],
  courierName: "",
  deliveryEstimate: "",
  pendingNote: DEFAULT_PENDING_NOTE,
};

export const INDIAN_STATES: string[] = [
  "Tamil Nadu",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Lakshadweep",
];

const norm = (s?: string) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");
const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

export function normalizeShippingTiers(tiers?: ShippingTier[] | null): ShippingTier[] {
  if (!Array.isArray(tiers)) return [];
  return tiers
    .map((t) => ({ minSubtotal: money(t?.minSubtotal), fee: money(t?.fee) }))
    .sort((a, b) => a.minSubtotal - b.minSubtotal);
}

/** Merges saved settings over the defaults, clamping every number. */
export function resolveShippingConfig(config?: ShippingConfig | null) {
  const c = config || {};
  const mode: ShippingMode = ["pending", "free", "flat", "tiers"].includes(String(c.shippingMode))
    ? (c.shippingMode as ShippingMode)
    : "pending";
  return {
    shippingMode: mode,
    flatFee: money(c.flatFee),
    homeState: (c.homeState || DEFAULT_SHIPPING_CONFIG.homeState).trim(),
    otherStatesFee: c.otherStatesFee === null || c.otherStatesFee === undefined || (c.otherStatesFee as any) === "" ? null : money(c.otherStatesFee),
    shippingTiers: normalizeShippingTiers(c.shippingTiers),
    freeShippingAbove: money(c.freeShippingAbove),
    serviceableStates: Array.isArray(c.serviceableStates) ? c.serviceableStates.map((s) => String(s).trim()).filter(Boolean) : [],
    courierName: (c.courierName || "").trim(),
    deliveryEstimate: (c.deliveryEstimate || "").trim(),
    pendingNote: (c.pendingNote || "").trim() || DEFAULT_PENDING_NOTE,
  };
}

/**
 * The official spelling of an Indian state / union territory (case-insensitive, trimmed, extra spaces ignored),
 * or null when the value is empty or not a state in INDIAN_STATES.
 */
export function canonicalState(state: unknown): string | null {
  if (typeof state !== "string") return null;
  const n = norm(state);
  if (!n) return null;
  return INDIAN_STATES.find((s) => norm(s) === n) || null;
}

/**
 * True when the state is served (empty list = everywhere; empty state = not chosen yet, treated as served
 * for display estimates only). Money-taking paths validate the state first (pricing.ts totalsFor).
 */
export function isServiceableState(state: string | undefined, config?: ShippingConfig | null): boolean {
  const list = resolveShippingConfig(config).serviceableStates;
  if (!list.length || !norm(state)) return true;
  return list.some((s) => norm(s) === norm(state));
}

/**
 * Delivery fee for a cart. `subtotal` is the item total after quantity pricing (before coupons).
 * `items` is accepted for future weight-based rules; the current rules only use the subtotal and state.
 */
export function calculateShipping(
  items: ShippingLineInput[],
  state?: string,
  config?: ShippingConfig | null,
  subtotal?: number
): ShippingCalculationResult {
  const c = resolveShippingConfig(config);
  const sub = Math.max(0, Number(subtotal) || 0);
  const hasItems = items.some((i) => Math.floor(Number(i.quantity) || 0) > 0);
  const zone: "home" | "other" = !norm(state) || norm(state) === norm(c.homeState) ? "home" : "other";
  const serviceable = isServiceableState(state, c);
  const threshold = c.freeShippingAbove;
  const base: ShippingCalculationResult = {
    fee: 0,
    isFree: false,
    pending: false,
    serviceable,
    note: "",
    zone,
    courier: c.courierName,
    estimatedDays: c.deliveryEstimate,
    freeShippingThreshold: threshold,
    freeShippingRemaining: threshold > 0 ? Math.max(0, threshold - sub) : 0,
    freeShippingProgress: threshold > 0 ? Math.min(100, (sub / threshold) * 100) : 0,
    promoFreeShippingApplied: false,
  };

  if (!serviceable) {
    return { ...base, note: `Sorry, we do not deliver to ${state} yet. Please contact us on WhatsApp.` };
  }
  if (!hasItems || sub <= 0) return base;

  if (c.shippingMode === "pending") {
    return { ...base, pending: true, note: c.pendingNote };
  }
  if (c.shippingMode === "free" || (threshold > 0 && sub >= threshold)) {
    return { ...base, isFree: true, freeShippingRemaining: 0, freeShippingProgress: threshold > 0 ? 100 : 0, note: "Free delivery" };
  }

  let fee = 0;
  if (c.shippingMode === "flat") {
    fee = zone === "other" && c.otherStatesFee !== null ? c.otherStatesFee : c.flatFee;
  } else if (c.shippingMode === "tiers") {
    const tier = [...c.shippingTiers].reverse().find((t) => sub >= t.minSubtotal);
    fee = tier ? tier.fee : 0;
  }
  return { ...base, fee, isFree: fee === 0 };
}

/** Courier name for an order: the one the admin typed on the order, else the store default. */
export function resolveOrderCourier(
  order?: { trackingCourier?: string } | { state?: string; pincode?: string } | null,
  defaultCourier = ""
): string {
  const typed = order && "trackingCourier" in order ? String(order.trackingCourier || "").trim() : "";
  return typed || defaultCourier || "";
}

/** Public tracking page for well-known Indian couriers (empty string when unknown). */
export function getCourierTrackingUrl(courierName?: string): string {
  const c = norm(courierName);
  if (!c) return "";
  if (c.includes("india post") || c.includes("speed post")) return "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx";
  if (c.includes("st courier")) return "https://stcourier.com/track/shipment";
  if (c.includes("dtdc")) return "https://www.dtdc.in/tracking.asp";
  if (c.includes("delhivery")) return "https://www.delhivery.com/tracking";
  if (c.includes("blue dart") || c.includes("bluedart")) return "https://www.bluedart.com/tracking";
  if (c.includes("professional")) return "https://www.tpcindia.com/track.aspx";
  return "";
}
