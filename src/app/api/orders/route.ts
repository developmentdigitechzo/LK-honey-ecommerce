import { cancelOrderMessages, emitEvent } from "@/lib/automations";
import { logAudit } from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";
import {
  getOrdersFromDb,
  getOrderByIdFromDb,
  updateOrderStatusInDb,
  deleteOrderFromDb,
  transitionOrderStatus,
} from "@/lib/orders-store";
import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus } from "@/types";
import { getCustomerByIdFromDb } from "@/lib/customers-store";
import { getAdminSession, getCustomerSession } from "@/lib/session";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { parseCartLines, priceCart } from "@/lib/pricing";
import { createOrderFromPriced, finalizeOnlineOrder, restockCancelledOrder } from "@/lib/order-service";
import { rateLimit } from "@/lib/rate-limit";
import { validateCustomerDetails } from "@/lib/validation";

export const dynamic = "force-dynamic";

// GET /api/orders
//   ?mine=1        -> the signed-in customer's own orders
//   (otherwise)    -> admin only: all orders, or one order with ?id=
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    if (searchParams.get("mine")) {
      const session = getCustomerSession(req);
      if (!session) {
        return NextResponse.json({ success: false, error: "Please log in to see your orders." }, { status: 401 });
      }
      const customer = await getCustomerByIdFromDb(session.sub);
      const email = (customer?.email || session.email || "").trim().toLowerCase();
      const phone = (customer?.phone || "").replace(/\D/g, "").slice(-10);

      const all = await getOrdersFromDb();
      const orders = all.filter((o) => {
        const oEmail = (o.customer?.email || "").trim().toLowerCase();
        const oPhone = (o.customer?.phone || "").replace(/\D/g, "").slice(-10);
        return (email && oEmail === email) || (phone.length === 10 && oPhone === phone);
      });
      return NextResponse.json({ success: true, orders });
    }

    if (!getAdminSession(req)) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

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
    const limited = rateLimit(req, "place-order", 15, 60 * 60_000);
    if (limited) return limited;

    const body = await req.json();

    // ---------- Online payment ----------
    if (body.razorpay) {
      const rp = body.razorpay || {};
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
      return NextResponse.json({ success: true, order }, { status: 201 });
    }

    // ---------- Cash on Delivery (only when enabled in Admin → Settings; off by default) ----------
    const paymentMethod = String(body.paymentMethod || "Cash on Delivery");
    if (paymentMethod !== "Cash on Delivery") {
      return NextResponse.json(
        { success: false, error: "Online payments must be completed through the payment window." },
        { status: 400 }
      );
    }

    const details = validateCustomerDetails(body.customer);
    if (!details.ok) {
      return NextResponse.json({ success: false, error: details.error }, { status: 400 });
    }

    const lines = parseCartLines(body.items);
    if (!lines) {
      return NextResponse.json({ success: false, error: "At least one valid item is required in the order." }, { status: 400 });
    }

    // priceCart rejects COD when settings.codEnabled is false (and applies the COD limit / fee)
    const priced = await priceCart(lines, typeof body.couponCode === "string" ? body.couponCode : undefined, {
      phone: details.customer.phone,
      email: details.customer.email,
      state: details.customer.state,
      paymentMethod: "cod",
    });
    if (!priced.ok) {
      return NextResponse.json({ success: false, error: priced.error, code: priced.code }, { status: priced.code === "cod_disabled" ? 403 : 400 });
    }

    const { order } = await createOrderFromPriced({
      customer: details.customer,
      priced,
      paymentMethod: "Cash on Delivery",
      paymentStatus: "Pending",
    });

    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not place the order. Please try again." }, { status: 500 });
  }
}

// PUT /api/orders -> update order status / payment / tracking (admin only, enforced by middleware)
// Status flow: Placed → Processing → Packed → Shipped → Delivered; Cancelled from any state before Delivered.
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  Placed: ["Processing", "Packed", "Shipped", "Delivered", "Cancelled"],
  Processing: ["Packed", "Shipped", "Delivered", "Cancelled", "Placed"],
  Packed: ["Shipped", "Delivered", "Cancelled", "Processing"],
  Shipped: ["Delivered", "Cancelled", "Packed"],
  Delivered: [],
  Cancelled: [],
};

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ success: false, error: "Order ID is required" }, { status: 400 });
    if (body.status && !(ORDER_STATUSES as readonly string[]).includes(body.status)) {
      return NextResponse.json({ success: false, error: "Unknown order status." }, { status: 400 });
    }
    if (body.paymentStatus && !(PAYMENT_STATUSES as readonly string[]).includes(body.paymentStatus)) {
      return NextResponse.json({ success: false, error: "Unknown payment status." }, { status: 400 });
    }

    const before = await getOrderByIdFromDb(String(body.id));
    if (!before) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });

    let statusChanged = false;
    if (body.status && body.status !== before.status) {
      const to = body.status as OrderStatus;
      if (!NEXT[before.status]?.includes(to)) {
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
      const trigger = updated.status === "Shipped" ? "order_shipped" : updated.status === "Delivered" ? "order_delivered" : null;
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
    if (statusChanged && updated.status === "Cancelled") {
      cancelOrderMessages(updated.id).catch(() => {});
      await restockCancelledOrder(updated);
    }
    logAudit(req, "Updated order", `${updated.id} → ${updated.status}${body.paymentStatus ? ` / ${body.paymentStatus}` : ""}`).catch(() => {});

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    console.error("PUT /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not update the order." }, { status: 500 });
  }
}

// DELETE /api/orders?id=... -> admin only (enforced by middleware)
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Order ID is required" }, { status: 400 });
    }

    const deleted = await deleteOrderFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Order deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/orders error:", error);
    return NextResponse.json({ success: false, error: "Could not delete the order." }, { status: 500 });
  }
}
