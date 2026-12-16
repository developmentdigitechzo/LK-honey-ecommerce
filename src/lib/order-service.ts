import { Order, CustomerDetails } from "@/types";
import { addOrderToDb, getOrderByIdFromDb, getOrdersFromDb } from "./orders-store";
import { decrementProductStockInDb } from "./products-store";
import { decrementComboStockInDb } from "./combos-store";
import { addCustomerToDb, getCustomerByIdentifierFromDb } from "./customers-store";
import { PriceResult } from "./pricing";
import { getPendingCheckout, markPendingFulfilled } from "./pending-checkouts";
import { notifyOrderOnWhatsApp } from "./whatsapp";
import { emitEvent } from "./automations";
import { onOrderPlaced } from "./loyalty";
import { sendOrderBillEmail } from "./order-email";
import { purchaseEventId, sendMetaEvent } from "./meta-capi";

type Priced = Extract<PriceResult, { ok: true }>;

/** Saves an order that was priced on the server, reduces stock and records the shopper in the CRM. */
export async function createOrderFromPriced(opts: {
  customer: CustomerDetails;
  priced: Priced;
  paymentMethod: string;
  paymentStatus: "Pending" | "Paid";
  notes?: string;
}): Promise<Order> {
  const { customer, priced } = opts;

  // Stock is reduced exactly once per ordered line (regular products and combos)
  for (const item of priced.items) {
    await decrementProductStockInDb(item.id, item.quantity, item.weight);
    await decrementComboStockInDb(item.id, item.quantity);
  }

  // A sale can push a wishlisted hijab to "only 3 left" → urgency alert to wishlisters (async)
  import("./engagement").then((m) => m.afterSale(priced.items.map((i: any) => ({ id: i.id, quantity: i.quantity })))).catch(() => {});

  const order = await addOrderToDb({
    customer,
    items: priced.items.map((i) => ({
      id: i.id,
      name: i.name,
      weight: i.weight,
      price: i.price,
      image: i.image,
      quantity: i.quantity,
    })),
    subtotal: priced.subtotal,
    deliveryCharge: priced.deliveryCharge,
    discount: priced.discount,
    totalAmount: priced.total,
    paymentMethod: opts.paymentMethod,
    paymentStatus: opts.paymentStatus,
    status: "Processing",
    notes: [priced.couponCode ? `Coupon ${priced.couponCode}` : "", opts.notes || ""].filter(Boolean).join(" | ") || undefined,
  });

  // Guest shoppers get a CRM record WITHOUT a password (they can set one via "Forgot password")
  try {
    if (customer.email) {
      const existing = await getCustomerByIdentifierFromDb(customer.email);
      if (!existing) {
        await addCustomerToDb({
          name: customer.fullName,
          email: customer.email,
          phone: customer.phone,
          address: customer.address,
        });
      }
    }
  } catch (err) {
    console.error("Auto customer creation error:", err);
  }

  // Personal codes (ZP-/REF-) are recorded before the response, so a petals coupon can't be used twice
  await onOrderPlaced(order, priced.couponCode).catch(() => {});

  // WhatsApp: store alert + repeat-purchase automations (confirmation now, win-back later). Never blocks checkout.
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
        categories: Array.from(new Set(priced.items.map((i: any) => i.categorySlug).filter(Boolean))) as string[],
      }).catch(() => {});
    }
  } catch (err) {
    console.warn("WhatsApp automations skipped:", err);
  }

  // Customer Order Bill / Invoice Email (async, never blocks checkout)
  sendOrderBillEmail(order).catch(() => {});

  return order;
}

// Serialises finalisation per Razorpay order so the browser callback and the webhook can't both create an order
const inflight = new Map<string, Promise<Order | null>>();

/**
 * Turns a paid, server-priced checkout into a real order. Safe to call many times for the same payment:
 * the second caller receives the order the first one created.
 */
export function finalizeOnlineOrder(
  razorpayOrderId: string,
  paymentId: string,
  method?: string
): Promise<Order | null> {
  const running = inflight.get(razorpayOrderId);
  if (running) return running;

  const job = (async () => {
    const pending = await getPendingCheckout(razorpayOrderId);
    if (!pending) return null;

    if (pending.orderId) {
      return getOrderByIdFromDb(pending.orderId);
    }

    // Already recorded by an earlier attempt with the same payment?
    const marker = `Razorpay payment ${paymentId}`;
    const existing = (await getOrdersFromDb()).find((o) => o.notes?.includes(marker));
    if (existing) {
      await markPendingFulfilled(razorpayOrderId, existing.id);
      return existing;
    }

    const methodLabel = labelForMethod(method) || pending.paymentMethod;
    const order = await createOrderFromPriced({
      customer: pending.customer,
      priced: {
        ok: true,
        items: pending.items,
        subtotal: pending.subtotal,
        deliveryCharge: pending.deliveryCharge,
        discount: pending.discount,
        couponCode: pending.couponCode,
        total: pending.total,
      },
      paymentMethod: methodLabel,
      paymentStatus: "Paid",
      notes: `${marker} (order ${razorpayOrderId})`,
    });
    await markPendingFulfilled(razorpayOrderId, order.id);

    // Meta Conversions API Purchase — sent once, only here (a new order from a verified payment).
    // Same event ID as the browser Pixel Purchase so Meta de-duplicates the pair.
    await sendMetaEvent({
      eventName: "Purchase",
      eventId: purchaseEventId(razorpayOrderId),
      ctx: { ...(pending.meta || {}), sourceUrl: pending.meta?.sourceUrl || "https://zuhihijabs.in/checkout" },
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

    return order;
  })().finally(() => {
    inflight.delete(razorpayOrderId);
  });

  inflight.set(razorpayOrderId, job);
  return job;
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

/** An order was cancelled: put its items back in stock (products and gift sets). Fires "back in stock" alerts when a product returns from 0. */
export async function restockCancelledOrder(order: Order): Promise<void> {
  const { incrementProductStockInDb } = await import("./products-store");
  const { incrementComboStockInDb } = await import("./combos-store");
  const { fireBackInStock } = await import("./automations");
  for (const item of order.items || []) {
    try {
      const r = await incrementProductStockInDb(item.id, item.quantity);
      if (r.found) {
        if (r.wasOut) fireBackInStock(item.id).catch(() => {});
        continue;
      }
      await incrementComboStockInDb(item.id, item.quantity);
    } catch (e: any) {
      console.warn("restock failed for", item.id, e?.message);
    }
  }
}
