import type { CustomerDetails, Order } from "@/types";
import { getOrderByRazorpayId, insertOrderOnce, updateOrderStatusInDb } from "./orders-store";
import { decrementStockForItems, incrementStockForItems } from "./products-store";
import { addCustomerToDb, getCustomerByIdentifierFromDb } from "./customers-store";
import type { PriceResult } from "./pricing";
import { getPendingCheckout, markPendingFulfilled, markPendingFailed } from "./pending-checkouts";
import { notifyOrderOnWhatsApp } from "./whatsapp";
import { emitEvent } from "./automations";
import { sendOrderBillEmail } from "./order-email";
import { purchaseEventId, sendMetaEvent } from "./meta-capi";
import { redeemCoupon } from "./coupons-store";
import { publicSiteUrl } from "./whatsapp";

type Priced = Extract<PriceResult, { ok: true }>;

export interface CreateOrderOptions {
  customer: CustomerDetails;
  priced: Priced;
  paymentMethod: string;
  paymentStatus: "Pending" | "Paid";
  notes?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  /** Extra review reason (e.g. amount mismatch from the webhook). */
  reviewReason?: string;
}

/**
 * Saves a server-priced order exactly once, then (only for the call that created it):
 *   1. removes stock atomically (all-or-nothing; a shortage flags the order "needs review" instead of overselling),
 *   2. records the coupon use against its limits (a limit hit after payment also flags the order),
 *   3. CRM record, WhatsApp, email, Meta CAPI (never block or fail the order).
 * Calling it again for the same Razorpay order returns the existing order and does nothing else.
 */
export async function createOrderFromPriced(opts: CreateOrderOptions): Promise<{ order: Order; created: boolean }> {
  const { customer, priced } = opts;
  const { created, order: inserted } = await insertOrderOnce({
    customer,
    items: priced.items.map((i) => ({ id: i.id, name: i.name, weight: i.weight, sku: i.sku, price: i.price, image: i.image, quantity: i.quantity })),
    subtotal: priced.subtotal,
    deliveryCharge: priced.deliveryCharge + (priced.codFee || 0),
    discount: priced.discount,
    totalAmount: priced.total,
    paymentMethod: opts.paymentMethod,
    paymentStatus: opts.paymentStatus,
    status: "Placed",
    couponCode: priced.couponCode,
    razorpayOrderId: opts.razorpayOrderId,
    razorpayPaymentId: opts.razorpayPaymentId,
    needsReview: Boolean(opts.reviewReason) || undefined,
    reviewReason: opts.reviewReason,
    notes:
      [
        priced.deliveryPending ? "Delivery charge not configured at checkout: confirm with the customer." : "",
        priced.codFee ? `COD fee ₹${priced.codFee}` : "",
        opts.notes || "",
      ]
        .filter(Boolean)
        .join(" | ") || undefined,
  });
  if (!created) return { order: inserted, created: false };

  let order = inserted;
  const problems: string[] = opts.reviewReason ? [opts.reviewReason] : [];

  try {
    const stock = await decrementStockForItems(priced.items.map((i) => ({ id: i.id, weight: i.weight, quantity: i.quantity })));
    if (!stock.ok) {
      problems.push(
        `Stock ran out before this order was recorded (${stock.shortages
          .map((s) => `${s.id}${s.weight ? ` ${s.weight}` : ""}: wanted ${s.requested}, had ${s.available}`)
          .join("; ")}). Stock was NOT reduced: restock or refund.`
      );
    }
  } catch (e: any) {
    problems.push(`Stock update failed (${e?.message || "error"}): check stock manually.`);
  }

  if (priced.couponCode) {
    try {
      const r = await redeemCoupon(priced.couponCode, order.id, { phone: customer.phone, email: customer.email });
      if (!r.ok) problems.push(`${r.error} Discount was already given: decide whether to honour it.`);
    } catch (e: any) {
      problems.push(`Coupon usage could not be recorded (${e?.message || "error"}).`);
    }
  }

  if (problems.length) {
    order =
      (await updateOrderStatusInDb(order.id, undefined, undefined, undefined, {
        needsReview: true,
        reviewReason: problems.join(" ").slice(0, 1000),
      }).catch(() => null)) || order;
  }

  // Guest shoppers get a CRM record WITHOUT a password (they can set one via "Forgot password")
  try {
    if (customer.email && !(await getCustomerByIdentifierFromDb(customer.email))) {
      await addCustomerToDb({ name: customer.fullName, email: customer.email, phone: customer.phone, address: customer.address });
    }
  } catch (err: any) {
    console.error("Auto customer creation error:", err?.message);
  }

  try {
    notifyOrderOnWhatsApp(order);
    if (customer.phone) {
      emitEvent("order_placed", {
        phone: customer.phone,
        name: customer.fullName,
        email: customer.email,
        refId: order.id,
        amount: order.totalAmount,
        product: order.items?.[0]?.name,
        itemCount: order.items?.reduce((n, i) => n + (i.quantity || 1), 0),
        categories: Array.from(new Set(priced.items.map((i) => i.categorySlug).filter(Boolean))) as string[],
      }).catch(() => {});
    }
  } catch (err) {
    console.warn("WhatsApp automations skipped:", err);
  }

  sendOrderBillEmail(order).catch(() => {});
  return { order, created: true };
}

/**
 * Turns a paid, server-priced checkout into a real order. Safe to call any number of times and from
 * several processes at once (browser callback + webhook): the order insert is unique per Razorpay order id,
 * so exactly one call creates the order and runs the side effects; the others get the same order back.
 * `paidAmountPaise` (from the webhook payload) is compared with the server total; a mismatch flags the order.
 */
export async function finalizeOnlineOrder(
  razorpayOrderId: string,
  paymentId: string,
  method?: string,
  paidAmountPaise?: number
): Promise<Order | null> {
  const pending = await getPendingCheckout(razorpayOrderId);
  if (!pending) return getOrderByRazorpayId(razorpayOrderId);
  if (pending.orderId) {
    const existing = await getOrderByRazorpayId(razorpayOrderId);
    if (existing) return existing;
  }

  let reviewReason: string | undefined;
  const expectedPaise = Math.round(pending.total * 100);
  if (typeof paidAmountPaise === "number" && paidAmountPaise !== expectedPaise) {
    reviewReason = `Paid amount ₹${(paidAmountPaise / 100).toFixed(2)} differs from the order total ₹${pending.total}.`;
  }

  const { order, created } = await createOrderFromPriced({
    customer: pending.customer,
    priced: {
      ok: true,
      items: pending.items,
      subtotal: pending.subtotal,
      deliveryCharge: pending.deliveryCharge,
      deliveryPending: pending.deliveryPending,
      discount: pending.discount,
      couponCode: pending.couponCode,
      total: pending.total,
    },
    paymentMethod: labelForMethod(method) || pending.paymentMethod,
    paymentStatus: "Paid",
    razorpayOrderId,
    razorpayPaymentId: paymentId,
    reviewReason,
  });
  await markPendingFulfilled(razorpayOrderId, order.id).catch(() => {});

  if (created) {
    // Meta Conversions API Purchase: sent once (only by the call that created the order).
    // Same event ID as the browser Pixel Purchase so Meta de-duplicates the pair.
    sendMetaEvent({
      eventName: "Purchase",
      eventId: purchaseEventId(razorpayOrderId),
      ctx: { ...(pending.meta || {}), sourceUrl: pending.meta?.sourceUrl || `${publicSiteUrl()}/checkout` },
      user: {
        email: pending.customer.email,
        phone: pending.customer.phone,
        fullName: pending.customer.fullName,
        state: pending.customer.state,
        externalId: pending.customer.phone ? pending.customer.phone.replace(/\D/g, "").slice(-10) : undefined,
      },
      customData: {
        value: order.totalAmount,
        order_id: razorpayOrderId,
        content_type: "product",
        content_ids: order.items.map((i) => String(i.id)),
        contents: order.items.map((i) => ({ id: String(i.id), quantity: i.quantity, item_price: i.price })),
        num_items: order.items.reduce((n, i) => n + (i.quantity || 1), 0),
      },
    }).catch(() => {});
  }
  return order;
}

/** Records a failed payment attempt on the saved checkout (no order is created). */
export async function recordPaymentFailure(razorpayOrderId: string, reason?: string): Promise<void> {
  await markPendingFailed(razorpayOrderId, reason || "Payment failed").catch(() => {});
}

function labelForMethod(method?: string): string | undefined {
  switch ((method || "").toLowerCase()) {
    case "upi":
      return "UPI";
    case "card":
      return "Credit / Debit Card";
    case "netbanking":
      return "Net Banking";
    case "wallet":
      return "Wallet";
    default:
      return undefined;
  }
}

/**
 * An order was cancelled: put its items back in stock (only once: call this only after an atomic
 * status transition to Cancelled). Fires "back in stock" alerts for products that return from 0.
 */
export async function restockCancelledOrder(order: Order): Promise<void> {
  if (order.needsReview && /Stock was NOT reduced/.test(order.reviewReason || "")) return; // nothing was taken
  try {
    const { backInStock } = await incrementStockForItems(
      (order.items || []).map((i) => ({ id: i.id, weight: i.weight, quantity: i.quantity }))
    );
    if (backInStock.length) {
      const { fireBackInStock } = await import("./automations");
      for (const id of backInStock) fireBackInStock(id).catch(() => {});
    }
  } catch (e: any) {
    console.warn("restock failed for", order.id, e?.message);
  }
}
