import type { CustomerOrderView, Order, OrderStatus } from "@/types";

/** What a customer may see about their own order: no payment-gateway ids, internal notes or review flags. */
export function toCustomerOrderView(o: Order): CustomerOrderView {
  return {
    id: o.id,
    date: o.date,
    createdAt: o.createdAt,
    customer: o.customer,
    items: o.items,
    subtotal: o.subtotal,
    deliveryCharge: o.deliveryCharge,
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

