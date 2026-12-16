/**
 * Shared Category- & State-based Shipping Calculator (Option A).
 *
 * Rules:
 * - 10+ hijabs -> FREE shipping (both Tamil Nadu & Other States)
 * - Tamil Nadu (2 to 3 days):
 *     - Up to 4 weight units (1–4 hijabs, or 1 handbag, or pins/caps only) -> ₹50
 *     - Above 4 weight units (5–9 hijabs, or 2+ handbags, or handbag + hijab) -> ₹100
 *     - Pins / Head Caps / Accessories = 0 weight units (free when paired with hijabs/handbags; ₹50 if alone)
 * - Other States (5 to 7 days via India Post):
 *     - < 10 hijabs -> ₹100
 */

export type ShippingItemCategory = "hijab" | "handbag" | "accessory";

export interface ShippingLineInput {
  quantity: number;
  categorySlug?: string;
  category?: string;
  name?: string;
}

export type ShippingZone = "tamil_nadu" | "other_states";

export interface ShippingCalculationResult {
  fee: number;
  isFree: boolean;
  promoFreeShippingApplied: boolean;
  zone: ShippingZone;
  courier: string;
  estimatedDays: string;
  hijabCount: number;
  handbagCount: number;
  accessoryCount: number;
  weightUnits: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  freeShippingProgress: number;
}

export interface ShippingRateConfig {
  tnTier1MaxHijabs?: number;
  tnTier1Fee?: number;
  tnTier2MaxHijabs?: number;
  tnTier2Fee?: number;
  tnTier3Fee?: number;
  tnUpTo4Fee?: number;
  tnAbove4Fee?: number;
  tnDeliveryDays?: string;
  otherTier1MaxHijabs?: number;
  otherTier1Fee?: number;
  otherTier2MaxHijabs?: number;
  otherTier2Fee?: number;
  otherTier3Fee?: number;
  otherStatesFee?: number;
  otherStatesCourier?: string;
  otherStatesDeliveryDays?: string;
  freeShippingMinHijabs?: number;
  handbagWeightUnits?: number;
  promoFreeShippingEnabled?: boolean;
  promoFreeShippingMinAmount?: number;
  promoFreeShippingEndDate?: string;
  promoFreeShippingBannerEnabled?: boolean;
  promoFreeShippingBannerText?: string;
}

export const DEFAULT_SHIPPING_RATES: Required<ShippingRateConfig> = {
  tnTier1MaxHijabs: 3,
  tnTier1Fee: 50,
  tnTier2MaxHijabs: 6,
  tnTier2Fee: 100,
  tnTier3Fee: 150,
  tnUpTo4Fee: 50,
  tnAbove4Fee: 100,
  tnDeliveryDays: "2 to 3 days",
  otherTier1MaxHijabs: 3,
  otherTier1Fee: 80,
  otherTier2MaxHijabs: 6,
  otherTier2Fee: 150,
  otherTier3Fee: 150,
  otherStatesFee: 80,
  otherStatesCourier: "India Post",
  otherStatesDeliveryDays: "5 to 7 days",
  freeShippingMinHijabs: 10,
  handbagWeightUnits: 3,
  promoFreeShippingEnabled: false,
  promoFreeShippingMinAmount: 400,
  promoFreeShippingEndDate: "",
  promoFreeShippingBannerEnabled: true,
  promoFreeShippingBannerText: "Limited-Time Offer: FREE Shipping on all orders ₹400 & above!",
};

/**
 * Returns today's date in YYYY-MM-DD (Asia/Kolkata) so end-date checks match store local time.
 */
export function getTodayIstDateString(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function isPromoFreeShippingActive(config?: ShippingRateConfig): boolean {
  if (!config?.promoFreeShippingEnabled) return false;
  const endDate = (config.promoFreeShippingEndDate || "").trim();
  if (!endDate) return true;
  return getTodayIstDateString() <= endDate;
}

export const FREE_SHIPPING_HIJAB_THRESHOLD = 10;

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

const HANDBAG_SLUGS = new Set(["handbags-collection"]);
const ACCESSORY_SLUGS = new Set(["hijab-essentials", "head-caps"]);

/**
 * Classifies a cart item into hijab (1 unit), handbag (4 units), or accessory (0 units).
 */
export function classifyShippingItem(item: {
  categorySlug?: string;
  category?: string;
  name?: string;
}): ShippingItemCategory {
  const slug = (item.categorySlug || "").trim().toLowerCase();
  const cat = (item.category || "").trim().toLowerCase();
  const name = (item.name || "").trim().toLowerCase();

  if (HANDBAG_SLUGS.has(slug) || /\bhandbag|bag\b/.test(cat) || /\bhandbag\b/.test(name)) {
    return "handbag";
  }

  if (
    ACCESSORY_SLUGS.has(slug) ||
    /\b(pin|pins|magnet|magnets|essential|essentials|cap|caps|underscarf|accessory|accessories)\b/.test(cat) ||
    (!slug && !cat && /\b(pin|magnet|cap|underscarf)\b/.test(name))
  ) {
    return "accessory";
  }

  return "hijab";
}

/**
 * Checks whether the given state string refers to Tamil Nadu.
 * Defaults to true when state is omitted (for cart previews before checkout).
 */
export function isTamilNaduState(state?: string): boolean {
  if (!state || !state.trim()) return true;
  const normalized = state.trim().toLowerCase().replace(/\s+/g, " ");
  return normalized === "tamil nadu" || normalized === "tamilnadu" || normalized === "tn";
}

/**
 * Resolves the courier name for an order using state first, falling back to
 * Indian pincode (60xxxx–64xxxx = Tamil Nadu) when state is omitted.
 */
export function resolveOrderCourier(
  customer?: { state?: string; pincode?: string; city?: string; address?: string },
  otherStatesCourier = "India Post"
): string {
  const fallback = otherStatesCourier || "India Post";
  const stateStr = (customer?.state || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (stateStr) {
    const isTN = stateStr === "tamil nadu" || stateStr === "tamilnadu" || stateStr === "tn";
    return isTN ? "ST Courier" : fallback;
  }

  const rawPin = (customer?.pincode || "").replace(/\D/g, "");
  const addrPinMatch = `${customer?.city || ""} ${customer?.address || ""}`.match(/\b([1-9]\d{5})\b/);
  const pin = rawPin.length === 6 ? rawPin : addrPinMatch ? addrPinMatch[1] : "";
  if (pin.length === 6) {
    const prefix2 = Number(pin.slice(0, 2));
    const isTNPin = prefix2 >= 60 && prefix2 <= 64;
    return isTNPin ? "ST Courier" : fallback;
  }

  const combined = `${customer?.city || ""} ${customer?.address || ""}`.toLowerCase();
  if (combined.includes("tamil nadu") || combined.includes("tamilnadu")) {
    return "ST Courier";
  }

  return "ST Courier";
}

/**
 * Returns the official tracking page URL for the given courier name.
 */
export function getCourierTrackingUrl(courierName?: string): string {
  const c = (courierName || "").toLowerCase();
  if (c.includes("india post") || c.includes("indiapost")) {
    return "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx";
  }
  return "https://stcourier.com/track/shipment";
}

function pickTierFee(
  weightUnits: number,
  tier1Max: number,
  tier1Fee: number,
  tier2Max: number,
  tier2Fee: number,
  tier3Fee: number
): number {
  if (weightUnits <= tier1Max) return tier1Fee;
  if (weightUnits <= tier2Max) return tier2Fee;
  return tier3Fee;
}

/**
 * Computes shipping fee, delivery estimate, courier, and free-shipping progress.
 */
export function calculateShipping(
  items: ShippingLineInput[],
  state?: string,
  config?: ShippingRateConfig,
  subtotal?: number
): ShippingCalculationResult {
  const tnTier1Max = Math.max(1, Math.floor(Number(config?.tnTier1MaxHijabs ?? DEFAULT_SHIPPING_RATES.tnTier1MaxHijabs)));
  const tnTier1Fee = Math.max(0, Number(config?.tnTier1Fee ?? config?.tnUpTo4Fee ?? DEFAULT_SHIPPING_RATES.tnTier1Fee));
  const tnTier2Max = Math.max(tnTier1Max + 1, Math.floor(Number(config?.tnTier2MaxHijabs ?? DEFAULT_SHIPPING_RATES.tnTier2MaxHijabs)));
  const tnTier2Fee = Math.max(0, Number(config?.tnTier2Fee ?? config?.tnAbove4Fee ?? DEFAULT_SHIPPING_RATES.tnTier2Fee));
  const tnTier3Fee = Math.max(0, Number(config?.tnTier3Fee ?? DEFAULT_SHIPPING_RATES.tnTier3Fee));
  const tnDeliveryDays = (config?.tnDeliveryDays || DEFAULT_SHIPPING_RATES.tnDeliveryDays).trim();
  const otherTier1Max = Math.max(1, Math.floor(Number(config?.otherTier1MaxHijabs ?? DEFAULT_SHIPPING_RATES.otherTier1MaxHijabs)));
  const otherTier1Fee = Math.max(0, Number(config?.otherTier1Fee ?? config?.otherStatesFee ?? DEFAULT_SHIPPING_RATES.otherTier1Fee));
  const otherTier2Max = Math.max(otherTier1Max + 1, Math.floor(Number(config?.otherTier2MaxHijabs ?? DEFAULT_SHIPPING_RATES.otherTier2MaxHijabs)));
  const otherTier2Fee = Math.max(0, Number(config?.otherTier2Fee ?? DEFAULT_SHIPPING_RATES.otherTier2Fee));
  const otherTier3Fee = Math.max(0, Number(config?.otherTier3Fee ?? DEFAULT_SHIPPING_RATES.otherTier3Fee));
  const otherStatesCourier = (config?.otherStatesCourier || DEFAULT_SHIPPING_RATES.otherStatesCourier).trim();
  const otherStatesDeliveryDays = (config?.otherStatesDeliveryDays || DEFAULT_SHIPPING_RATES.otherStatesDeliveryDays).trim();
  const freeThreshold = Math.max(1, Math.floor(Number(config?.freeShippingMinHijabs ?? DEFAULT_SHIPPING_RATES.freeShippingMinHijabs)));
  const handbagUnits = Math.max(1, Math.floor(Number(config?.handbagWeightUnits ?? DEFAULT_SHIPPING_RATES.handbagWeightUnits)));

  let hijabCount = 0;
  let handbagCount = 0;
  let accessoryCount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;

    const kind = classifyShippingItem(item);
    if (kind === "handbag") {
      handbagCount += qty;
    } else if (kind === "accessory") {
      accessoryCount += qty;
    } else {
      hijabCount += qty;
    }
  }

  const totalItems = hijabCount + handbagCount + accessoryCount;
  const weightUnits = hijabCount * 1 + handbagCount * handbagUnits;
  const isTN = isTamilNaduState(state);
  const zone: ShippingZone = isTN ? "tamil_nadu" : "other_states";
  const courier = isTN ? "ST Courier" : otherStatesCourier;
  const estimatedDays = isTN ? tnDeliveryDays : otherStatesDeliveryDays;

  const freeShippingRemaining = Math.max(0, freeThreshold - hijabCount);
  const freeShippingProgress = Math.min(100, (hijabCount / freeThreshold) * 100);

  if (totalItems === 0) {
    return {
      fee: 0,
      isFree: false,
      promoFreeShippingApplied: false,
      zone,
      courier,
      estimatedDays,
      hijabCount,
      handbagCount,
      accessoryCount,
      weightUnits,
      freeShippingThreshold: freeThreshold,
      freeShippingRemaining,
      freeShippingProgress,
    };
  }

  // Temporary Promotional Free Shipping Offer (when enabled & within End Date)
  const promoMinAmount = Math.max(0, Number(config?.promoFreeShippingMinAmount ?? DEFAULT_SHIPPING_RATES.promoFreeShippingMinAmount));
  if (
    subtotal !== undefined &&
    subtotal > 0 &&
    isPromoFreeShippingActive(config) &&
    subtotal >= promoMinAmount
  ) {
    return {
      fee: 0,
      isFree: true,
      promoFreeShippingApplied: true,
      zone,
      courier,
      estimatedDays,
      hijabCount,
      handbagCount,
      accessoryCount,
      weightUnits,
      freeShippingThreshold: freeThreshold,
      freeShippingRemaining,
      freeShippingProgress,
    };
  }

  if (hijabCount >= freeThreshold) {
    return {
      fee: 0,
      isFree: true,
      promoFreeShippingApplied: false,
      zone,
      courier,
      estimatedDays,
      hijabCount,
      handbagCount,
      accessoryCount,
      weightUnits,
      freeShippingThreshold: freeThreshold,
      freeShippingRemaining: 0,
      freeShippingProgress: 100,
    };
  }

  const fee = isTN
    ? pickTierFee(weightUnits, tnTier1Max, tnTier1Fee, tnTier2Max, tnTier2Fee, tnTier3Fee)
    : pickTierFee(weightUnits, otherTier1Max, otherTier1Fee, otherTier2Max, otherTier2Fee, otherTier3Fee);

  return {
    fee,
    isFree: false,
    promoFreeShippingApplied: false,
    zone,
    courier,
    estimatedDays,
    hijabCount,
    handbagCount,
    accessoryCount,
    weightUnits,
    freeShippingThreshold: freeThreshold,
    freeShippingRemaining,
    freeShippingProgress,
  };
}
