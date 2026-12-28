import crypto from "crypto";
import type { Order } from "@/types";
import { getCourierTrackingUrl } from "./shipping";
import { isDeliveryPending, splitDelivery } from "./order-views";

/**
 * Public order tracking. A visitor must know BOTH the order id and the phone number or email used on the
 * order. The response never contains the address, phone, email or payment ids.
 */
export interface PublicOrderView {
  id: string;
  date: string;
  status: Order["status"];
  paymentStatus: Order["paymentStatus"];
  paymentMethod: string;
  items: { name: string; weight?: string; quantity: number; price: number }[];
  subtotal: number;
  deliveryCharge: number;
  /** Cash-on-delivery fee, shown on its own line (already included in the total, not in `deliveryCharge`). */
  codFee?: number;
  discount: number;
  totalAmount: number;
  trackingId?: string;
  trackingCourier?: string;
  trackingUrl?: string;
  city?: string;
}

const digits10 = (s: string) => String(s || "").replace(/\D/g, "").slice(-10);
const eq = (a: string, b: string) => {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
};

/** True when `contact` (phone or email) matches the order's customer. */
export function contactMatchesOrder(order: Pick<Order, "customer">, contact: string): boolean {
  const c = String(contact || "").trim();
  if (!c) return false;
  if (c.includes("@")) {
    const email = (order.customer?.email || "").trim().toLowerCase();
    return !!email && eq(email, c.toLowerCase());
  }
  const want = digits10(c);
  const have = digits10(order.customer?.phone || "");
  return want.length === 10 && have.length === 10 && eq(want, have);
}

export function toPublicOrderView(o: Order): PublicOrderView {
  return {
    id: o.id,
    date: o.date,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    items: (o.items || []).map((i) => ({ name: i.name, weight: i.weight, quantity: i.quantity, price: i.price })),
    subtotal: o.subtotal,
    ...splitDelivery(o),
    ...(isDeliveryPending(o) ? { deliveryPending: true } : {}),
    discount: o.discount,
    totalAmount: o.totalAmount,
    trackingId: o.trackingId,
    trackingCourier: o.trackingCourier,
    trackingUrl: getCourierTrackingUrl(o.trackingCourier) || undefined,
    city: o.customer?.city,
  };
}

/** Looks up an order for public tracking; null for "not found" AND "contact does not match" (same answer). */
export async function lookupOrderForTracking(
  orderId: string,
  contact: string,
  getOrder: (id: string) => Promise<Order | null>
): Promise<PublicOrderView | null> {
  const id = String(orderId || "").trim();
  if (!id || id.length > 40 || !String(contact || "").trim()) return null;
  const order = await getOrder(id);
  if (!order || !contactMatchesOrder(order, contact)) return null;
  return toPublicOrderView(order);
}
