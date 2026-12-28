import { cancelOrderMessages, emitEvent } from "@/lib/automations";
import { logAudit } from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  getOrdersFromDb,
  getOrderByIdFromDb,
  getOrdersForCustomer,
  getOrderByIdempotencyKey,
  countOpenUnpaidCodOrders,
  updateOrderStatusInDb,
  deleteOrderFromDb,
  transitionOrderStatus,
} from "@/lib/orders-store";
import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus } from "@/types";
import { canMoveOrder, toCustomerOrderView } from "@/lib/order-views";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { parseCartLines, priceCart, type CartLineInput } from "@/lib/pricing";
import { createOrderFromPriced, finalizeOnlineOrder, OrderRejectedError, restockCancelledOrder } from "@/lib/order-service";
import { rateLimitDistributed } from "@/lib/rate-limit";
import { validateCustomerDetails } from "@/lib/validation";
import { requireAdmin } from "@/lib/admin-guard";
import { getVerifiedCustomer } from "@/lib/customer-session";
import { verifiedEmailOf } from "@/lib/customers-store";
import { readJsonObject } from "@/lib/http";
import { giftNoteLine, parseGiftNote } from "@/lib/gift-note";

const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{8,100}$/;
const DEDUPE_WINDOW_MS = 2 * 60_000;
const MAX_OPEN_COD_PER_PHONE = 3;

/**
 * Fallback for clients that send no idempotency key: same phone + same cart + same coupon + same delivery address
 * within ~2 minutes = the same checkout (double click / retry). A different address or gift note is a different order.
 */
function cartFingerprint(phone: string, lines: CartLineInput[], coupon: string, extra = ""): string {
  const cart = lines
    .map((l) => `${l.id}|${(l.weight || "").toLowerCase()}|${l.quantity}`)
    .sort()
    .join(",");
  return crypto.createHash("sha256").update(`${phone}#${cart}#${coupon.toUpperCase()}#${extra}`).digest("hex").slice(0, 40);
}

/** Phone (last 10 digits) and total quantity per product id: what an idempotency key is bound to (see F-13). */
function checkoutSignature(phone: string, items: { id?: string; quantity?: number }[]): string {
  const qty: Record<string, number> = {};
  for (const i of items) if (i.id) qty[i.id] = (qty[i.id] || 0) + (Number(i.quantity) || 0);
  const cart = Object.keys(qty).sort().map((id) => `${id}:${qty[id]}`).join(",");
  return `${String(phone || "").replace(/\D/g, "").slice(-10)}#${cart}`;
}

function sameCheckout(earlier: { customer?: { phone?: string }; items?: { id?: string; quantity?: number }[] }, phone: string, items: { id?: string; quantity?: number }[]): boolean {
  return checkoutSignature(earlier.customer?.phone || "", earlier.items || []) === checkoutSignature(phone, items);
}

export const dynamic = "force-dynamic";

// GET /api/orders
//   ?mine=1        -> the signed-in customer's own orders
//   (otherwise)    -> admin only: all orders, or one order with ?id=
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    if (searchParams.get("mine")) {
      // Only the account's own orders: linked by customer id, or placed with the account's email WHEN that email is
      // verified (Google sign-in / reset link). A password sign-up is unverified, so it sees only orders placed while
      // signed in. Never by phone (a profile phone number is not verified). A deleted account / revoked session -> 401.
      const me = await getVerifiedCustomer(req);
      if (!me) {
        return NextResponse.json({ success: false, error: "Please log in to see your orders." }, { status: 401 });
      }
      const orders = (await getOrdersForCustomer(me.id, verifiedEmailOf(me))).map(toCustomerOrderView);
      return NextResponse.json({ success: true, orders });
    }

    const denied = await requireAdmin(req, "orders");
    if (denied) return denied;

    const id = searchParams.get("id");
    if (id) {
      const order = await getOrderByIdFromDb(id);
      if (!order) {
        return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, order });
    }

    const orders = await getOrdersFromDb();

    const stats = {
      total: orders.length,
      placed: orders.filter((o) => o.status === "Placed").length,
      packed: orders.filter((o) => o.status === "Packed").length,
      needsReview: orders.filter((o) => o.needsReview).length,
      processing: orders.filter((o) => o.status === "Processing").length,
      shipped: orders.filter((o) => o.status === "Shipped").length,
      delivered: orders.filter((o) => o.status === "Delivered").length,
      cancelled: orders.filter((o) => o.status === "Cancelled").length,
      totalRevenue: orders
        .filter((o) => o.status !== "Cancelled" && o.paymentStatus !== "Failed")
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    };

    return NextResponse.json({ success: true, orders, stats });
  } catch (error: any) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not load orders." }, { status: 500 });
  }
}

// POST /api/orders -> place an order.
//   Cash on Delivery: { customer, items:[{id,quantity,weight}], couponCode?, paymentMethod }
//   Online payment:   { razorpay:{ razorpay_order_id, razorpay_payment_id, razorpay_signature } }
//                     (the cart, prices and customer were saved on the server when the payment was created)
// Prices, delivery fee and discount are ALWAYS recomputed on the server; totals sent by the browser are ignored.
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimitDistributed(req, "place-order", 15, 60 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    // ---------- Online payment ----------
    if (body.razorpay) {
      const rp = body.razorpay || {};
      if (![rp.razorpay_order_id, rp.razorpay_payment_id, rp.razorpay_signature].every((v) => typeof v === "string" && v.length > 0 && v.length < 200)) {
        return NextResponse.json({ success: false, error: "Payment verification failed. Order not placed." }, { status: 400 });
      }
      if (!verifyRazorpaySignature(rp.razorpay_order_id, rp.razorpay_payment_id, rp.razorpay_signature)) {
        return NextResponse.json(
          { success: false, error: "Payment verification failed. Order not placed." },
          { status: 400 }
        );
      }
      const order = await finalizeOnlineOrder(rp.razorpay_order_id, rp.razorpay_payment_id);
      if (!order) {
        return NextResponse.json(
          { success: false, error: "We received your payment but could not find the checkout. Please contact support with your payment ID." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, order: toCustomerOrderView(order) }, { status: 201 });
    }

    // ---------- Cash on Delivery (only when enabled in Admin → Settings; off by default) ----------
    const paymentMethod = typeof body.paymentMethod === "string" ? body.paymentMethod : "Cash on Delivery";
    if (paymentMethod !== "Cash on Delivery") {
      return NextResponse.json(
        { success: false, error: "Online payments must be completed through the payment window." },
        { status: 400 }
      );
    }
    if (body.idempotencyKey !== undefined && (typeof body.idempotencyKey !== "string" || !IDEMPOTENCY_KEY_RE.test(body.idempotencyKey))) {
      return NextResponse.json({ success: false, code: "invalid_idempotency_key", error: "Invalid request. Please refresh and try again." }, { status: 400 });
    }

    const details = validateCustomerDetails(body.customer);
    if (!details.ok) {
      return NextResponse.json({ success: false, error: details.error, ...(details.code ? { code: details.code } : {}) }, { status: 400 });
    }

    const lines = parseCartLines(body.items);
    if (!lines) {
      return NextResponse.json({ success: false, error: "At least one valid item is required in the order." }, { status: 400 });
    }
    const gift = parseGiftNote(body.giftNote);
    if (!gift.ok) return NextResponse.json({ success: false, code: "invalid_gift_note", error: gift.error }, { status: 400 });
    const couponCode = typeof body.couponCode === "string" ? body.couponCode.trim().slice(0, 40) : "";

    // priceCart rejects COD when settings.codEnabled is false (and applies the COD limit / fee)
    const priced = await priceCart(lines, couponCode || undefined, {
      phone: details.customer.phone,
      email: details.customer.email,
      state: details.customer.state,
      paymentMethod: "cod",
    });
    if (!priced.ok) {
      return NextResponse.json({ success: false, error: priced.error, code: priced.code }, { status: priced.code === "cod_disabled" ? 403 : 400 });
    }

    // Double-submit protection: the client's idempotency key, else a fingerprint of phone + cart + coupon
    // in 2-minute windows (the previous window is checked too, so a click at a window edge is caught).
    const now = Date.now();
    const c = details.customer;
    const fp = cartFingerprint(
      c.phone,
      lines,
      couponCode,
      [c.fullName, c.address, c.city, c.pincode, c.state, gift.note || ""].map((x) => String(x || "").trim().toLowerCase().replace(/\s+/g, " ")).join("|")
    );
    const bucket = Math.floor(now / DEDUPE_WINDOW_MS);
    const idempotencyKey = body.idempotencyKey ? `k:${body.idempotencyKey}` : `f:${fp}:${bucket}`;
    const earlier =
      (await getOrderByIdempotencyKey(idempotencyKey)) ||
      (!body.idempotencyKey ? await getOrderByIdempotencyKey(`f:${fp}:${bucket - 1}`) : null);
    if (earlier && (body.idempotencyKey || now - (earlier.createdAt || 0) <= DEDUPE_WINDOW_MS)) {
      // A client key is bound to the request it was first used for: the same key with another phone or another cart is a
      // client bug (or a guess), never "success" with somebody else's order in the answer.
      if (body.idempotencyKey && !sameCheckout(earlier, c.phone, priced.items)) {
        return NextResponse.json({ success: false, code: "invalid_idempotency_key", error: "Invalid request. Please refresh and try again." }, { status: 409 });
      }
      return NextResponse.json({ success: true, duplicate: true, order: toCustomerOrderView(earlier) }, { status: 200 });
    }

    // The shopper must have seen this total: say "prices changed" instead of quietly placing a dearer order.
    // Checked after the duplicate lookup, so a retry of an order that already went through still gets that order.
    const expected = Number(body.expectedTotal);
    if (body.expectedTotal !== undefined && (!Number.isFinite(expected) || Math.round(expected * 100) !== Math.round(priced.total * 100))) {
      return NextResponse.json(
        { success: false, code: "total_changed", error: `Prices were updated. The new total is ₹${priced.total}. Please review your cart and try again.`, total: priced.total },
        { status: 409 }
      );
    }

    // Unpaid COD orders cost real stock: at most 3 open ones per phone number.
    if ((await countOpenUnpaidCodOrders(details.customer.phone)) >= MAX_OPEN_COD_PER_PHONE) {
      return NextResponse.json(
        {
          success: false,
          code: "cod_open_limit",
          error: "You already have several cash-on-delivery orders waiting. Please pay online or contact us on WhatsApp.",
        },
        { status: 429 }
      );
    }

    const me = await getVerifiedCustomer(req).catch(() => null);
    let result;
    try {
      result = await createOrderFromPriced({
        customer: details.customer,
        priced,
        paymentMethod: "Cash on Delivery",
        paymentStatus: "Pending",
        customerId: me?.id,
        idempotencyKey,
        notes: gift.note ? giftNoteLine(gift.note) : undefined,
        onShortage: "reject", // nothing is paid yet: never oversell a COD order
      });
    } catch (e) {
      if (e instanceof OrderRejectedError) {
        return NextResponse.json({ success: false, code: e.code === "coupon" ? "coupon" : "insufficient_stock", error: e.message }, { status: 409 });
      }
      throw e;
    }

    return NextResponse.json(
      { success: true, order: toCustomerOrderView(result.order), ...(result.created ? {} : { duplicate: true }) },
      { status: result.created ? 201 : 200 }
    );
  } catch (error: any) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not place the order. Please try again." }, { status: 500 });
  }
}

// PUT /api/orders -> update order status / payment / tracking (admin "orders" section)
// Status flow is forward-only: Placed → Processing → Packed → Shipped → Delivered (steps may be skipped);
// Cancelled from any state before Delivered. Delivered and Cancelled are final. Anything else is a 409.
export async function PUT(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "orders");
    if (denied) return denied;
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    if (!body.id || typeof body.id !== "string") return NextResponse.json({ success: false, error: "Order ID is required" }, { status: 400 });
    if (body.status && !(ORDER_STATUSES as readonly string[]).includes(body.status)) {
      return NextResponse.json({ success: false, error: "Unknown order status." }, { status: 400 });
    }
    if (body.paymentStatus && !(PAYMENT_STATUSES as readonly string[]).includes(body.paymentStatus)) {
      return NextResponse.json({ success: false, error: "Unknown payment status." }, { status: 400 });
    }

    const before = await getOrderByIdFromDb(String(body.id));
    if (!before) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });

    // Tracking text is bounded (a 100,000 character courier / tracking id would be stored and sent to the customer).
    for (const [key, max, label] of [["trackingId", 120, "Tracking ID"], ["trackingCourier", 80, "Courier"]] as const) {
      const v = body[key];
      if (v !== undefined && v !== null && (typeof v !== "string" || v.length > max)) {
        return NextResponse.json({ success: false, error: `${label} must be text of at most ${max} characters.` }, { status: 400 });
      }
    }
    // Payment status of a finished order: a cancelled order can only be marked Refunded; a delivered order cannot go back to Pending/Failed
    // (COD: marking a delivered order Paid, or Refunded later, stays possible).
    if (body.paymentStatus && body.paymentStatus !== before.paymentStatus) {
      const finalStatus = body.status || before.status;
      if (finalStatus === "Cancelled" && body.paymentStatus !== "Refunded") {
        return NextResponse.json({ success: false, error: "A cancelled order's payment can only be marked Refunded." }, { status: 409 });
      }
      if (finalStatus === "Delivered" && (body.paymentStatus === "Failed" || body.paymentStatus === "Pending")) {
        return NextResponse.json({ success: false, error: `A delivered order's payment cannot be set to ${body.paymentStatus}.` }, { status: 409 });
      }
    }

    let statusChanged = false;
    if (body.status && body.status !== before.status) {
      const to = body.status as OrderStatus;
      if (!canMoveOrder(before.status, to)) {
        return NextResponse.json({ success: false, error: `An order that is ${before.status} cannot be moved to ${to}.` }, { status: 409 });
      }
      // Atomic: only one request can move the order out of its current status (so a cancel restocks once)
      const moved = await transitionOrderStatus(before.id, [before.status], to);
      if (!moved) return NextResponse.json({ success: false, error: "The order was changed by someone else. Refresh and try again." }, { status: 409 });
      statusChanged = true;
    }

    const trackingPayload =
      body.trackingId !== undefined || body.trackingCourier !== undefined
        ? {
            trackingId: body.trackingId !== undefined ? String(body.trackingId) : undefined,
            trackingCourier: body.trackingCourier !== undefined ? String(body.trackingCourier) : undefined,
          }
        : undefined;
    const extra = body.needsReview !== undefined ? { needsReview: Boolean(body.needsReview), reviewReason: body.needsReview ? before.reviewReason : "" } : undefined;
    const updated = await updateOrderStatusInDb(before.id, undefined, body.paymentStatus, trackingPayload, extra);
    if (!updated) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });

    if (statusChanged && updated.customer?.phone) {
      const trigger = updated.status === "Packed" ? "order_packed" : updated.status === "Shipped" ? "order_shipped" : updated.status === "Delivered" ? "order_delivered" : null;
      if (trigger) {
        emitEvent(trigger, {
          phone: updated.customer.phone,
          name: updated.customer.fullName,
          email: updated.customer.email,
          refId: updated.id,
          amount: updated.totalAmount,
          product: updated.items?.[0]?.name,
          itemCount: updated.items?.reduce((n, i) => n + (i.quantity || 1), 0),
        }).catch(() => {});
      }
    }
    let final = updated;
    if (statusChanged && updated.status === "Cancelled") {
      cancelOrderMessages(updated.id).catch(() => {});
      await restockCancelledOrder(updated); // only if this order took stock; also gives the coupon use back
      final = (await getOrderByIdFromDb(updated.id)) || updated;
    }
    logAudit(req, "Updated order", `${updated.id} → ${updated.status}${body.paymentStatus ? ` / ${body.paymentStatus}` : ""}`).catch(() => {});

    return NextResponse.json({ success: true, order: final });
  } catch (error: any) {
    console.error("PUT /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not update the order." }, { status: 500 });
  }
}

// DELETE /api/orders?id=... -> Super Admin only. Audited; stock taken by the order is put back (unless it was
// already cancelled), its coupon use is released, and a tombstone stops a late payment webhook from re-creating it.
export async function DELETE(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "super_admin");
    if (denied) return denied;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Order ID is required" }, { status: 400 });
    }

    const order = await getOrderByIdFromDb(id);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }
    // Stock goes back only when the order still held it: not yet shipped or delivered (the jars left the shelf for good),
    // not cancelled (already put back). Shipped/Delivered keep their stock counted as sold; only the coupon use is released.
    // Atomic like the PUT cancel: the order is first MOVED to Cancelled (only one request can do that), and only the request
    // that moved it restocks, so a concurrent cancel + delete restocks once. The row is deleted last, and only when the
    // restock worked (otherwise the order stays, Cancelled, so the stock is never lost without a record).
    const stockStillHeld = order.status === "Placed" || order.status === "Processing" || order.status === "Packed";
    if (order.status !== "Cancelled") {
      const moved = await transitionOrderStatus(order.id, [order.status], "Cancelled");
      if (!moved) return NextResponse.json({ success: false, error: "The order was changed by someone else. Refresh and try again." }, { status: 409 });
      cancelOrderMessages(order.id).catch(() => {});
      const restored = await restockCancelledOrder(stockStillHeld ? moved : { ...moved, stockDeducted: false });
      if (!restored) {
        return NextResponse.json({ success: false, error: "The order was cancelled but its stock could not be put back, so it was not deleted. Please try Delete again." }, { status: 500 });
      }
    } else if (order.stockDeducted !== false) {
      // cancelled earlier but the stock never came back (a failed restock): finish it before deleting
      if (!(await restockCancelledOrder(order))) {
        return NextResponse.json({ success: false, error: "The stock of this cancelled order could not be put back, so it was not deleted. Please try Delete again." }, { status: 500 });
      }
    }
    const deleted = await deleteOrderFromDb(order.id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }
    logAudit(
      req,
      "Deleted order",
      `${order.id} (${order.status}, ₹${order.totalAmount}, ${order.customer?.fullName || "?"})${stockStillHeld && order.stockDeducted !== false ? ", stock put back" : ""}`
    ).catch(() => {});

    return NextResponse.json({ success: true, message: "Order deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not delete the order." }, { status: 500 });
  }
}
