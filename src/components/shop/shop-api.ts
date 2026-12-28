/**
 * Typed browser-side adapter for the storefront APIs (cart, checkout, tracking).
 * All money values come from the server; the UI never sends prices.
 */
import type { CartItem, CustomerDetails, OrderStatus, Product } from "@/types";

export const STORAGE_KEYS = {
  cart: "lk_cart",
  wishlist: "lk_wishlist",
  checkoutContact: "lk_checkout_contact",
  /** Marker ("1") set after sign-in: only says "this browser has signed in before". No profile is stored; the session is an httpOnly cookie. */
  user: "lk_user",
} as const;

export interface ApiError {
  ok: false;
  error: string;
  code?: string;
  status: number;
  /** Extra fields the server sent with the error (e.g. the new `total` on a price change). */
  data?: Record<string, any>;
}
export type ApiResult<T> = ({ ok: true } & T) | ApiError;

async function call<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
      return {
        ok: false,
        status: res.status,
        code: data?.code,
        data: data && typeof data === "object" ? data : undefined,
        error: data?.error || (res.status === 429 ? "Too many attempts. Please wait a minute and try again." : "Something went wrong. Please try again."),
      };
    }
    return { ok: true, ...(data as T) };
  } catch {
    return { ok: false, status: 0, error: "You seem to be offline. Check your connection and try again." };
  }
}

export interface CartLinePayload {
  id: string;
  quantity: number;
  weight?: string;
}

export const toLinePayload = (cart: CartItem[]): CartLinePayload[] =>
  cart.map((i) => ({ id: i.product.id, quantity: i.quantity, weight: i.selectedWeight || i.product.weight || undefined }));

/* ------------------------------------------------------------------ catalogue */

export async function fetchCatalog(): Promise<ApiResult<{ products: Product[] }>> {
  return call<{ products: Product[] }>("/api/products");
}

/* ------------------------------------------------------------------ quote (POST /api/quote) */

export interface QuoteLine {
  id: string;
  name: string;
  weight: string;
  price: number;
  quantity: number;
  lineTotal: number;
}
export interface Quote {
  items: QuoteLine[];
  subtotal: number;
  deliveryCharge: number;
  deliveryPending?: boolean;
  deliveryNote?: string;
  codFee?: number;
  discount: number;
  couponCode?: string;
  total: number;
}
export interface QuoteInput {
  items: CartLinePayload[];
  couponCode?: string;
  state?: string;
  phone?: string;
  email?: string;
  paymentMethod?: "online" | "cod";
}

export function fetchQuote(input: QuoteInput, signal?: AbortSignal) {
  return call<Quote>("/api/quote", { method: "POST", body: JSON.stringify(input), signal });
}

/* ------------------------------------------------------------------ coupons */

export interface CouponCheck {
  valid: boolean;
  discount: number;
  coupon?: { code: string; description?: string };
  error?: string;
}

export async function validateCoupon(code: string, items: CartLinePayload[], contact?: { phone?: string; email?: string }) {
  const r = await call<CouponCheck>("/api/coupons", {
    method: "POST",
    body: JSON.stringify({ action: "validate", code, items, subtotal: 0, ...contact }),
  });
  if (!r.ok) return r;
  if (!r.valid) return { ok: false as const, status: 400, error: r.error || "This coupon cannot be applied." };
  return r;
}

/* ------------------------------------------------------------------ orders */

export interface CreateOrderResponse {
  order_id: string;
  amount: number;
  currency: string;
  total: number;
  key_id?: string;
}

export function createRazorpayOrder(body: { customer: CustomerDetails; items: CartLinePayload[]; couponCode?: string; expectedTotal?: number; giftNote?: string }) {
  return call<CreateOrderResponse>("/api/create-order", { method: "POST", body: JSON.stringify(body) });
}

export function verifyPayment(body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  return call<{ order: { id: string; totalAmount: number; status: OrderStatus } }>("/api/verify-payment", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * One id per checkout ATTEMPT. The server uses it to return the same order for a retry or double submit instead of
 * creating a second one. Matches the server's /^[A-Za-z0-9_-]{8,100}$/ rule. crypto.randomUUID only exists on secure
 * origins, so fall back to random bytes.
 */
export function newAttemptKey(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function placeCodOrder(body: { customer: CustomerDetails; items: CartLinePayload[]; couponCode?: string; expectedTotal: number; giftNote?: string; idempotencyKey: string }) {
  return call<{ order: { id: string; totalAmount: number; status: OrderStatus } }>("/api/orders", {
    method: "POST",
    body: JSON.stringify({ ...body, paymentMethod: "Cash on Delivery" }),
  });
}

/* ------------------------------------------------------------------ tracking (POST /api/order-status) */

export interface PublicOrder {
  id: string;
  date: string;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  items: { name: string; weight?: string; quantity: number; price: number }[];
  subtotal: number;
  deliveryCharge: number;
  /** Delivery was not priced at checkout: the shop confirms it. */
  deliveryPending?: boolean;
  codFee?: number;
  discount: number;
  totalAmount: number;
  trackingId?: string;
  trackingCourier?: string;
  trackingUrl?: string;
  city?: string;
}

export function trackOrder(orderId: string, contact: string) {
  return call<{ order: PublicOrder }>("/api/order-status", { method: "POST", body: JSON.stringify({ orderId, contact }) });
}

/* ------------------------------------------------------------------ validation helpers (mirror src/lib/validation.ts) */

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim()) && s.trim().length <= 191;
export const phoneDigits = (s: string) => s.replace(/\D/g, "").slice(-10);
export const isIndianMobile = (s: string) => /^[6-9]\d{9}$/.test(phoneDigits(s));
export const isPincode = (s: string) => /^[1-9][0-9]{5}$/.test(s.replace(/\D/g, ""));

/* ------------------------------------------------------------------ reorder, bestsellers, on-site coupons, opt-in */

export interface ReorderLine {
  id: string;
  name: string;
  weight?: string;
  quantity: number;
}

/** Pack lines of an earlier order. Allowed for the signed-in owner, or with the phone/email used on the order. */
export function fetchReorderLines(orderId: string, contact?: string) {
  return call<{ orderId: string; lines: ReorderLine[] }>("/api/reorder", {
    method: "POST",
    body: JSON.stringify({ orderId, ...(contact ? { contact } : {}) }),
  });
}

/** Hand-off for "Buy again" from pages that already know the shopper's phone/email (kept out of URLs). Tab only. */
const REORDER_CTX = "lk_reorder_ctx";
export function saveReorderContext(orderId: string, contact: string) {
  try {
    sessionStorage.setItem(REORDER_CTX, JSON.stringify({ orderId, contact }));
  } catch {}
}
export function takeReorderContext(orderId: string): string {
  try {
    const d = JSON.parse(sessionStorage.getItem(REORDER_CTX) || "null");
    sessionStorage.removeItem(REORDER_CTX);
    return d && String(d.orderId).toUpperCase() === orderId.toUpperCase() && typeof d.contact === "string" ? d.contact : "";
  } catch {
    return "";
  }
}

/** Product ids ranked by real sales (empty until there is real history). */
export async function fetchBestsellerIds(): Promise<string[]> {
  const r = await call<{ productIds: string[] }>("/api/bestsellers");
  return r.ok && Array.isArray(r.productIds) ? r.productIds.filter((x) => typeof x === "string") : [];
}

export interface SiteCoupon {
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  expiresAt?: string;
}
let couponsPromise: Promise<SiteCoupon[]> | null = null;
/** Coupons the admin chose to show on the site (showOnSite = true). One request per page load. */
export function fetchSiteCoupons(): Promise<SiteCoupon[]> {
  if (!couponsPromise) {
    couponsPromise = call<{ coupons: SiteCoupon[] }>("/api/coupons").then((r) => {
      if (!r.ok) {
        couponsPromise = null;
        return [];
      }
      return Array.isArray(r.coupons) ? r.coupons : [];
    });
  }
  return couponsPromise;
}

/** WhatsApp consent (POST /api/optin). Only ever called after the shopper ticked a box. */
export function postOptIn(body: { phone: string; name?: string; email?: string; source: string }) {
  return call<{ optedOut?: boolean }>("/api/optin", { method: "POST", body: JSON.stringify({ ...body, consent: true }) });
}

/** Whether this browser has signed in before (a flag only; the server decides on every request). */
export function hasSignedInBefore(): boolean {
  try {
    return !!localStorage.getItem(STORAGE_KEYS.user);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ catalogue cache (client) */
let catalogPromise: Promise<Product[]> | null = null;
/** The published catalogue for client-side widgets (recently viewed, pairs, reorder). One request, retried after a failure. */
export function loadCatalogOnce(): Promise<Product[]> {
  if (!catalogPromise) {
    catalogPromise = fetchCatalog().then((r) => {
      if (!r.ok) {
        catalogPromise = null;
        throw new Error("catalogue unavailable");
      }
      return Array.isArray(r.products) ? r.products : [];
    });
  }
  return catalogPromise;
}
