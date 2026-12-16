/**
 * Typed browser-side adapter for the storefront APIs (cart, checkout, tracking).
 * All money values come from the server; the UI never sends prices.
 */
import type { CartItem, CustomerDetails, OrderStatus, Product } from "@/types";

export const STORAGE_KEYS = {
  cart: "lk_cart",
  wishlist: "lk_wishlist",
  checkoutContact: "lk_checkout_contact",
  /** Set by LoginClient after sign-in (public profile only; the session itself is an httpOnly cookie). */
  user: "lk_user",
} as const;

/** Fired on window whenever the wishlist changes (Header listens for the count). */
export const WISHLIST_EVENT = "wishlistUpdated";

export interface ApiError {
  ok: false;
  error: string;
  code?: string;
  status: number;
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

export function createRazorpayOrder(body: { customer: CustomerDetails; items: CartLinePayload[]; couponCode?: string; expectedTotal?: number }) {
  return call<CreateOrderResponse>("/api/create-order", { method: "POST", body: JSON.stringify(body) });
}

export function verifyPayment(body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  return call<{ order: { id: string; totalAmount: number; status: OrderStatus } }>("/api/verify-payment", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function placeCodOrder(body: { customer: CustomerDetails; items: CartLinePayload[]; couponCode?: string }) {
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
