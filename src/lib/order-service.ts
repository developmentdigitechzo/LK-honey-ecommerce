import type { CustomerDetails, Order } from "@/types";
import { DELIVERY_PENDING_NOTE } from "./order-views";
import {
  findConflictingOrder,
  getOrderByRazorpayId,
  insertOrderOnce,
  insertOrderRow,
  isRazorpayOrderTombstoned,
  newOrderId,
  updateOrderStatusInDb,
  type NewOrder,
} from "./orders-store";
import {
  decrementStockForItems,
  decrementStockWithClient,
  incrementStockForItems,
  type StockLine,
  type StockShortage,
} from "./products-store";
import { addCustomerToDb, getCustomerByIdentifierFromDb } from "./customers-store";
import type { PriceResult } from "./pricing";
import { getPendingCheckout, markPendingFulfilled, markPendingFailed } from "./pending-checkouts";
import { notifyOrderOnWhatsApp } from "./whatsapp";
import { emitEvent } from "./automations";
import { sendOrderBillEmail } from "./order-email";
import { purchaseEventId, sendMetaEvent } from "./meta-capi";
import { redeemCoupon, redeemCouponWithClient, releaseCouponRedemption } from "./coupons-store";
import { publicSiteUrl } from "./whatsapp";
import { getDbPool, withTransaction } from "./db";
import { confirmOptIn } from "./contacts";
import { giftNoteLine } from "./gift-note";

type Priced = Extract<PriceResult, { ok: true }>;

/** The order was refused before anything was charged (COD): `code` is the API error code. */
export class OrderRejectedError extends Error {
  constructor(public code: "insufficient_stock" | "coupon", message: string) {
    super(message);
    this.name = "OrderRejectedError";
  }
}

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
  /** Signed-in customer placing the order. */
  customerId?: string;
  /** Double-submit protection: a second call with the same key returns the first order. */
  idempotencyKey?: string;
  /**
   * What a stock shortage / coupon limit hit at save time does:
   *  - "flag" (default, the customer already PAID): the order is saved and flagged "needs review".
   *  - "reject" (nothing paid yet, COD): nothing is saved; OrderRejectedError is thrown.
   */
  onShortage?: "flag" | "reject";
}

const shortageText = (shortages: StockShortage[]) =>
  shortages.map((s) => `${s.id}${s.weight ? ` ${s.weight}` : ""}: wanted ${s.requested}, had ${s.available}`).join("; ");

const STOCK_NOT_REDUCED = (shortages: StockShortage[]) =>
  `Stock ran out before this order was recorded (${shortageText(shortages)}). Stock was NOT reduced: restock or refund.`;

function linesOf(priced: Priced): StockLine[] {
  return priced.items.map((i) => ({ id: i.id, weight: i.weight, quantity: i.quantity }));
}

function newOrderData(opts: CreateOrderOptions): NewOrder {
  const { customer, priced } = opts;
  return {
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
    customerId: opts.customerId || undefined,
    idempotencyKey: opts.idempotencyKey || undefined,
    notes:
      [
        priced.deliveryPending ? DELIVERY_PENDING_NOTE : "",
        priced.codFee ? `COD fee ₹${priced.codFee}` : "",
        opts.notes || "",
      ]
        .filter(Boolean)
        .join(" | ") || undefined,
  };
}

/**
 * Postgres: order insert + stock decrement + coupon redemption in ONE transaction. Either all of it is
 * committed, or none of it (a crash can no longer leave an order whose stock was never taken).
 */
async function createInPostgres(opts: CreateOrderOptions): Promise<{ order: Order; created: boolean }> {
  const data = newOrderData(opts);
  const reject = opts.onShortage === "reject";
  const id = newOrderId();
  const created = await withTransaction(async (client) => {
    const inserted = await insertOrderRow(client, id, { ...data, stockDeducted: false });
    if (!inserted) return null; // this payment / idempotency key already has an order
    const problems: string[] = opts.reviewReason ? [opts.reviewReason] : [];
    const stock = await decrementStockWithClient(client, linesOf(opts.priced));
    if (!stock.ok) {
      if (reject) throw new OrderRejectedError("insufficient_stock", "Sorry, an item in your cart just sold out. Please review your cart.");
      problems.push(STOCK_NOT_REDUCED(stock.shortages));
    }
    if (opts.priced.couponCode) {
      const r = await redeemCouponWithClient(client, opts.priced.couponCode, id, { phone: opts.customer.phone, email: opts.customer.email });
      if (!r.ok) {
        if (reject) throw new OrderRejectedError("coupon", r.error);
        problems.push(`${r.error} Discount was already given: decide whether to honour it.`);
      }
    }
    const reviewReason = problems.join(" ").slice(0, 1000);
    await client.query("UPDATE orders SET stock_deducted = $2, needs_review = $3, review_reason = $4 WHERE id = $1", [
      id,
      stock.ok,
      problems.length > 0,
      reviewReason || null,
    ]);
    return {
      ...inserted,
      stockDeducted: stock.ok,
      needsReview: problems.length > 0 || undefined,
      reviewReason: reviewReason || undefined,
    } as Order;
  });
  if (created) return { order: created, created: true };
  const existing = await findConflictingOrder(data);
  if (!existing) throw new Error("Order could not be saved (id conflict).");
  return { order: existing, created: false };
}

/**
 * JSON store (dev): two files cannot share a transaction, so the order carries `sideEffectsDone`:
 * a retry (same Razorpay order / idempotency key) finishes the stock and coupon steps if they did not complete.
 */
async function runJsonSideEffects(order: Order, opts: CreateOrderOptions): Promise<Order> {
  const problems: string[] = [];
  let stockDeducted = order.stockDeducted === true;
  if (!stockDeducted) {
    try {
      const stock = await decrementStockForItems(linesOf(opts.priced));
      if (stock.ok) {
        stockDeducted = true;
        await updateOrderStatusInDb(order.id, undefined, undefined, undefined, { stockDeducted: true }); // recorded at once
      } else {
        problems.push(STOCK_NOT_REDUCED(stock.shortages));
      }
    } catch (e: any) {
      problems.push(`Stock update failed (${e?.message || "error"}): check stock manually.`);
    }
  }
  if (opts.priced.couponCode) {
    try {
      const r = await redeemCoupon(opts.priced.couponCode, order.id, { phone: opts.customer.phone, email: opts.customer.email });
      if (!r.ok) problems.push(`${r.error} Discount was already given: decide whether to honour it.`);
    } catch (e: any) {
      problems.push(`Coupon usage could not be recorded (${e?.message || "error"}).`);
    }
  }
  const reasons = [order.reviewReason || "", ...problems.filter((p) => !(order.reviewReason || "").includes(p))].filter(Boolean);
  return (
    (await updateOrderStatusInDb(order.id, undefined, undefined, undefined, {
      stockDeducted,
      sideEffectsDone: true,
      ...(problems.length ? { needsReview: true, reviewReason: reasons.join(" ").slice(0, 1000) } : {}),
    }).catch(() => null)) || { ...order, stockDeducted }
  );
}

async function createInJson(opts: CreateOrderOptions): Promise<{ order: Order; created: boolean }> {
  const data = newOrderData(opts);
  const lines = linesOf(opts.priced);
  if (opts.onShortage === "reject") {
    // Nothing paid yet: take the stock and the coupon use FIRST (each atomic in this process), then save.
    const id = newOrderId();
    const stock = await decrementStockForItems(lines);
    if (!stock.ok) throw new OrderRejectedError("insufficient_stock", "Sorry, an item in your cart just sold out. Please review your cart.");
    let couponTaken = false;
    try {
      if (opts.priced.couponCode) {
        const r = await redeemCoupon(opts.priced.couponCode, id, { phone: opts.customer.phone, email: opts.customer.email });
        if (!r.ok) throw new OrderRejectedError("coupon", r.error);
        couponTaken = true;
      }
      const ins = await insertOrderOnce({ ...data, id, stockDeducted: true, sideEffectsDone: true });
      if (!ins.created) {
        // Duplicate submit: the first order already holds stock and coupon; give ours back.
        await incrementStockForItems(lines).catch(() => {});
        if (couponTaken) await releaseCouponRedemption(id).catch(() => false);
      }
      return ins;
    } catch (e) {
      await incrementStockForItems(lines).catch(() => {});
      if (couponTaken) await releaseCouponRedemption(id).catch(() => false);
      throw e;
    }
  }
  const ins = await insertOrderOnce({ ...data, stockDeducted: false, sideEffectsDone: false });
  if (!ins.created && ins.order.sideEffectsDone !== false) return ins;
  const order = await runJsonSideEffects(ins.order, opts);
  return { order, created: ins.created };
}

/**
 * Saves a server-priced order exactly once, then (only for the call that created it):
 *   1. removes stock atomically (all-or-nothing; a shortage flags a PAID order "needs review", or refuses an
 *      unpaid COD order with OrderRejectedError),
 *   2. records the coupon use against its limits,
 *   3. CRM record, WhatsApp, email (never block or fail the order).
 * Steps 1–2 are in the same Postgres transaction as the insert. Calling it again for the same Razorpay order
 * or idempotency key returns the existing order and does nothing else.
 */
export async function createOrderFromPriced(opts: CreateOrderOptions): Promise<{ order: Order; created: boolean }> {
  const { customer, priced } = opts;
  const { order, created } = getDbPool() ? await createInPostgres(opts) : await createInJson(opts);
  if (!created) return { order, created: false };

  // Guest shoppers get a CRM record WITHOUT a password (they can set one via "Forgot password")
  try {
    if (customer.email && !(await getCustomerByIdentifierFromDb(customer.email))) {
      await addCustomerToDb({ name: customer.fullName, email: customer.email, phone: customer.phone, address: customer.address });
    }
  } catch (err: any) {
    console.error("Auto customer creation error:", err?.message);
  }

  // A WhatsApp opt-in ticked at checkout is confirmed once a PAID order is placed with that number.
  if (opts.paymentStatus === "Paid" && customer.phone) {
    await confirmOptIn(customer.phone).catch(() => null);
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

/** Adds a review reason to an existing order (once). */
async function flagOrder(order: Order, reason: string): Promise<Order> {
  if ((order.reviewReason || "").includes(reason)) return order;
  return (
    (await updateOrderStatusInDb(order.id, undefined, undefined, undefined, {
      needsReview: true,
      reviewReason: [order.reviewReason || "", reason].filter(Boolean).join(" ").slice(0, 1000),
    }).catch(() => null)) || order
  );
}

/** Review reason when the captured payment does not match the server total / currency, else undefined. */
export function paymentMismatchReason(totalRupees: number, paidAmountPaise?: number, currency?: string): string | undefined {
  const reasons: string[] = [];
  if (typeof paidAmountPaise === "number" && paidAmountPaise !== Math.round(totalRupees * 100)) {
    reasons.push(`Paid amount ₹${(paidAmountPaise / 100).toFixed(2)} differs from the order total ₹${totalRupees}.`);
  }
  if (currency && currency.toUpperCase() !== "INR") reasons.push(`Payment currency ${currency} is not INR.`);
  return reasons.length ? reasons.join(" ") : undefined;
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
  paidAmountPaise?: number,
  currency?: string
): Promise<Order | null> {
  // An admin deleted this order: a late webhook / browser retry must not bring it back.
  if (await isRazorpayOrderTombstoned(razorpayOrderId)) return null;

  const pending = await getPendingCheckout(razorpayOrderId);
  if (!pending) {
    const existing = await getOrderByRazorpayId(razorpayOrderId);
    const reason = existing ? paymentMismatchReason(existing.totalAmount, paidAmountPaise, currency) : undefined;
    return existing && reason ? flagOrder(existing, reason) : existing;
  }
  const reviewReason = paymentMismatchReason(pending.total, paidAmountPaise, currency);
  if (pending.orderId) {
    const existing = await getOrderByRazorpayId(razorpayOrderId);
    // The order existed and is gone now (deleted by an admin): never re-create it.
    if (!existing) return null;
    return reviewReason ? flagOrder(existing, reviewReason) : existing;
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
    customerId: pending.customerId,
    notes: pending.giftNote ? giftNoteLine(pending.giftNote) : undefined,
  });
  await markPendingFulfilled(razorpayOrderId, order.id).catch(() => {});
  if (!created && reviewReason) return flagOrder(order, reviewReason);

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
 * An order was cancelled / deleted: put its items back in stock (only if this order actually took stock:
 * `stockDeducted` false means it never did; missing = older order, assumed taken) and give the coupon use back.
 * Call this only after an atomic status transition to Cancelled (so it runs once).
 * Fires "back in stock" alerts for products that return from 0.
 */
export async function restockCancelledOrder(order: Order): Promise<boolean> {
  let ok = true;
  if (order.stockDeducted !== false) {
    try {
      const { backInStock } = await incrementStockForItems(
        (order.items || []).map((i) => ({ id: i.id, weight: i.weight, quantity: i.quantity }))
      );
      await updateOrderStatusInDb(order.id, undefined, undefined, undefined, { stockDeducted: false }).catch(() => null);
      if (backInStock.length) {
        const { fireBackInStock } = await import("./automations");
        for (const id of backInStock) fireBackInStock(id).catch(() => {});
      }
    } catch (e: any) {
      ok = false;
      console.warn("restock failed for", order.id, e?.message);
    }
  }
  if (order.couponCode) {
    await releaseCouponRedemption(order.id).catch((e: any) => {
      ok = false;
      console.warn("coupon release failed for", order.id, e?.message);
    });
  }
  return ok;
}
