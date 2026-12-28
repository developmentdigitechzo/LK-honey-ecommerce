import { NextRequest, NextResponse } from "next/server";
import { getRazorpayClient } from "@/lib/razorpay";
import { parseCartLines, priceCart } from "@/lib/pricing";
import { savePendingCheckout } from "@/lib/pending-checkouts";
import { validateCustomerDetails } from "@/lib/validation";
import { rateLimitDistributed } from "@/lib/rate-limit";
import { contextFromRequest } from "@/lib/meta-capi";
import { emitEvent } from "@/lib/automations";
import { readJsonObject } from "@/lib/http";
import { getVerifiedCustomer } from "@/lib/customer-session";
import { allowPaymentPendingMessage, mayMessagePaymentPending } from "@/lib/wa-throttle";
import { parseGiftNote } from "@/lib/gift-note";

export const dynamic = "force-dynamic";

// POST /api/create-order
// Body: { customer, items:[{id,quantity,weight}], couponCode?, expectedTotal? }
// The amount is computed on the server from the catalogue; anything price-like sent by the browser is ignored.
// expectedTotal (what the shopper saw) only lets us say "prices changed" instead of silently charging more.
export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimitDistributed(req, "create-order", 20, 60 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    const details = validateCustomerDetails(body.customer);
    if (!details.ok) return NextResponse.json({ success: false, error: details.error, ...(details.code ? { code: details.code } : {}) }, { status: 400 });

    const lines = parseCartLines(body.items);
    if (!lines) return NextResponse.json({ success: false, error: "Your cart is empty or invalid." }, { status: 400 });

    const gift = parseGiftNote(body.giftNote);
    if (!gift.ok) return NextResponse.json({ success: false, code: "invalid_gift_note", error: gift.error }, { status: 400 });

    const priced = await priceCart(lines, typeof body.couponCode === "string" ? body.couponCode : undefined, {
      phone: details.customer.phone,
      email: details.customer.email,
      state: details.customer.state,
      paymentMethod: "online",
    });
    if (!priced.ok) return NextResponse.json({ success: false, error: priced.error, code: priced.code }, { status: 400 });

    const expected = Number(body.expectedTotal);
    if (body.expectedTotal !== undefined && Number.isFinite(expected) && Math.round(expected * 100) !== Math.round(priced.total * 100)) {
      return NextResponse.json(
        { success: false, error: `Prices were updated. The new total is ₹${priced.total}. Please review your cart and try again.`, total: priced.total },
        { status: 409 }
      );
    }

    const amount = Math.round(priced.total * 100); // paise
    if (amount < 100) {
      return NextResponse.json({ success: false, error: "Order total must be at least ₹1." }, { status: 400 });
    }

    const me = await getVerifiedCustomer(req).catch(() => null);
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({ amount, currency: "INR", receipt: `lk_${Date.now()}` });

    await savePendingCheckout({
      razorpayOrderId: order.id,
      customer: details.customer,
      items: priced.items,
      subtotal: priced.subtotal,
      deliveryCharge: priced.deliveryCharge,
      deliveryPending: priced.deliveryPending,
      discount: priced.discount,
      couponCode: priced.couponCode,
      total: priced.total,
      paymentMethod: "Online (Razorpay)",
      createdAt: Date.now(),
      meta: contextFromRequest(req),
      customerId: me?.id,
      giftNote: gift.note,
    });

    // WhatsApp: a retry link if no payment arrives within 5 minutes (cancelled once the order is placed).
    // Only after the checkout passed validation, only to a number that has a confirmed WhatsApp opt-in or belongs to the
    // signed-in customer (this endpoint is public: typing a stranger's number must never make the store message them),
    // and at most once per phone per 30 minutes.
    if ((await mayMessagePaymentPending(details.customer.phone, me?.phone)) && (await allowPaymentPendingMessage(details.customer.phone))) {
      emitEvent("payment_pending", {
        phone: details.customer.phone,
        name: details.customer.fullName,
        email: details.customer.email,
        refId: order.id,
        amount: priced.total,
        product: priced.items[0]?.name,
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      total: priced.total,
      subtotal: priced.subtotal,
      deliveryCharge: priced.deliveryCharge,
      deliveryPending: priced.deliveryPending || false,
      deliveryNote: priced.deliveryNote,
      discount: priced.discount,
      key_id: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (error: any) {
    console.error("POST /api/create-order error:", error?.message || error);
    if (error?.statusCode === 401) {
      return NextResponse.json({ success: false, error: "Payment gateway authentication failed. Please contact the store." }, { status: 502 });
    }
    if (/keys are not configured/i.test(String(error?.message))) {
      return NextResponse.json(
        { success: false, error: "Online payment is not set up yet. Please contact us on WhatsApp to place your order." },
        { status: 503 }
      );
    }
    return NextResponse.json({ success: false, error: "Could not start the payment. Please try again." }, { status: 500 });
  }
}
