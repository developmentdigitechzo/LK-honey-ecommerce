import { CustomerDetails } from "@/types";
import { PricedLine } from "./pricing";
import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";
import type { MetaClientContext } from "./meta-capi";

/**
 * A checkout is saved here (server-priced) when the Razorpay order is created.
 * The order is only turned into a real order after Razorpay confirms the payment,
 * either from the browser (/api/orders) or from the webhook, whichever arrives first.
 *
 * Stored through the shared store (PostgreSQL when configured, JSON file otherwise).
 * A plain file does not work on Vercel: the disk is read-only and every request can run on a different
 * machine, so a paid checkout could never be found again and no order was created.
 */
const C = "pending_checkouts";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export interface PendingCheckout {
  razorpayOrderId: string;
  customer: CustomerDetails;
  items: PricedLine[];
  subtotal: number;
  deliveryCharge: number;
  /** Delivery charges were not configured at checkout (fee 0). */
  deliveryPending?: boolean;
  discount: number;
  couponCode?: string;
  total: number;
  paymentMethod: string;
  createdAt: number;
  /** Set once the real order exists. */
  orderId?: string;
  /** Last failed payment attempt (payment.failed webhook). */
  failedAt?: string;
  failureReason?: string;
  /** Optional gift note (already validated); copied to the order's notes when the payment is confirmed. */
  giftNote?: string;
  /** Signed-in customer at checkout (stored on the order as customerId). */
  customerId?: string;
  /** Browser context (fbp/fbc/IP/UA) so the Meta Purchase can be matched even when the webhook creates the order. */
  meta?: MetaClientContext;
}

type Stored = PendingCheckout & { id: string };

export async function savePendingCheckout(entry: PendingCheckout): Promise<void> {
  await kvPut<Stored>(C, { ...entry, id: entry.razorpayOrderId });

  // now and then drop checkouts older than a week
  if (Math.random() < 0.05) {
    try {
      const cutoff = Date.now() - KEEP_MS;
      for (const d of await kvList<Stored>(C)) {
        if (d.createdAt < cutoff) await kvDelete(C, d.id);
      }
    } catch {}
  }
}

export async function getPendingCheckout(razorpayOrderId: string): Promise<PendingCheckout | null> {
  const d = await kvGet<Stored>(C, razorpayOrderId);
  if (!d) return null;
  const { id: _id, ...rest } = d;
  return rest as PendingCheckout;
}

export async function markPendingFulfilled(razorpayOrderId: string, orderId: string): Promise<void> {
  const d = await kvGet<Stored>(C, razorpayOrderId);
  if (d) await kvPut<Stored>(C, { ...d, orderId });
}

export async function markPendingFailed(razorpayOrderId: string, reason: string): Promise<void> {
  const d = await kvGet<Stored>(C, razorpayOrderId);
  if (d && !d.orderId) await kvPut<Stored>(C, { ...d, failedAt: new Date().toISOString(), failureReason: reason.slice(0, 300) });
}
