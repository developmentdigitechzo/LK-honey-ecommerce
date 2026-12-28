import type { CustomerOrderView, Order, OrderStatus } from "@/types";

/**
 * Orders store delivery + cash-on-delivery fee in one `deliveryCharge` (the fee is also written in the notes as
 * "COD fee ₹40"). Customers see them as two lines; the sum, and so the order total, is unchanged.
 */
export function splitDelivery(o: Pick<Order, "deliveryCharge" | "notes">): { deliveryCharge: number; codFee?: number } {
  const m = /COD fee ₹(\d+(?:\.\d+)?)/.exec(o.notes || "");
  const fee = m ? Math.min(Number(m[1]), Math.max(0, o.deliveryCharge)) : 0;
  return fee > 0 ? { deliveryCharge: Math.round((o.deliveryCharge - fee) * 100) / 100, codFee: fee } : { deliveryCharge: o.deliveryCharge };
}

/** What a customer may see about their own order: no payment-gateway ids, internal notes or review flags. */
/** Note written on the order when checkout could not price delivery (settings mode "pending"). */
export const DELIVERY_PENDING_NOTE = "Delivery charge not configured at checkout: confirm with the customer.";
export const isDeliveryPending = (o: Order) => !(o.deliveryCharge > 0) && (o.notes || "").includes(DELIVERY_PENDING_NOTE);

export function toCustomerOrderView(o: Order): CustomerOrderView {
  return {
    id: o.id,
    date: o.date,
    createdAt: o.createdAt,
    customer: o.customer,
    items: o.items,
    subtotal: o.subtotal,
    ...splitDelivery(o),
    ...(isDeliveryPending(o) ? { deliveryPending: true } : {}),
    discount: o.discount,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    ...(o.trackingId ? { trackingId: o.trackingId } : {}),
    ...(o.trackingCourier ? { trackingCourier: o.trackingCourier } : {}),
    ...(o.couponCode ? { couponCode: o.couponCode } : {}),
  };
}

const FLOW: OrderStatus[] = ["Placed", "Processing", "Packed", "Shipped", "Delivered"];
export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  if (from === "Delivered" || from === "Cancelled") return false;
  if (to === "Cancelled") return true;
  const a = FLOW.indexOf(from);
  const b = FLOW.indexOf(to);
  return a >= 0 && b > a;
}

