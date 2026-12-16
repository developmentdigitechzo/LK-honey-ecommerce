import { reservePersonalCoupon } from "@/lib/loyalty";
import { NextRequest, NextResponse } from "next/server";
import { getRazorpayClient } from "@/lib/razorpay";
import { parseCartLines, priceCart } from "@/lib/pricing";
import { savePendingCheckout } from "@/lib/pending-checkouts";
import { validateCustomerDetails } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { contextFromRequest } from "@/lib/meta-capi";
import { emitEvent } from "@/lib/automations";

export const dynamic = "force-dynamic";

// POST /api/create-order
// Body: { customer, items:[{id,quantity,weight}], couponCode?, paymentMethod?, expectedTotal? }
// The amount is computed on the server from the database prices; the browser cannot choose it.
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "create-order", 20, 60 * 60_000);
    if (limited) return limited;

    const body = await req.json();

    const details = validateCustomerDetails(body.customer);
    if (!details.ok) {
      return NextResponse.json({ success: false, error: details.error }, { status: 400 });
    }

    const lines = parseCartLines(body.items);
    if (!lines) {
      return NextResponse.json({ success: false, error: "Your cart is empty or invalid." }, { status: 400 });
    }

    const priced = await priceCart(lines, typeof body.couponCode === "string" ? body.couponCode : undefined, {
      phone: details.customer.phone,
      state: details.customer.state,
    });
    if (!priced.ok) {
      return NextResponse.json({ success: false, error: priced.error }, { status: 400 });
    }

    // The price the shopper saw must match what we will charge
    const expected = Number(body.expectedTotal);
    if (Number.isFinite(expected) && Math.round(expected) !== Math.round(priced.total)) {
      return NextResponse.json(
        {
          success: false,
          error: `Prices were updated. The new total is ₹${priced.total}. Please review your cart and try again.`,
          total: priced.total,
        },
        { status: 409 }
      );
    }

    const amount = Math.round(priced.total * 100); // paise
    if (amount < 100) {
      return NextResponse.json(
        { success: false, error: "Amount must be at least ₹1 (100 paise)" },
        { status: 400 }
      );
    }

    // Hold a Zuhi Petals (ZP-) code for this payment so it can't be used twice at the same time
    const held = await reservePersonalCoupon(priced.couponCode, details.customer.phone, `rzp-${details.customer.phone}-${priced.couponCode}`);
    if (held) return NextResponse.json({ success: false, error: held }, { status: 400 });

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
    });

    await savePendingCheckout({
      razorpayOrderId: order.id,
      customer: details.customer,
      items: priced.items,
      subtotal: priced.subtotal,
      deliveryCharge: priced.deliveryCharge,
      discount: priced.discount,
      couponCode: priced.couponCode,
      total: priced.total,
      paymentMethod: typeof body.paymentMethod === "string" ? body.paymentMethod.slice(0, 50) : "Online (Razorpay)",
      createdAt: Date.now(),
      meta: contextFromRequest(req),
    });

    // WhatsApp: a retry link if no payment arrives within 5 minutes (cancelled once the order is placed). Never blocks payment.
    emitEvent("payment_pending", {
      phone: details.customer.phone,
      name: details.customer.fullName,
      email: details.customer.email,
      refId: order.id,
      amount: priced.total,
      product: priced.items[0]?.name,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      total: priced.total,
      key_id: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (error: any) {
    console.error("POST /api/create-order error:", error);
    if (error?.statusCode === 401) {
      return NextResponse.json(
        { success: false, error: "Payment gateway authentication failed. Please contact the store." },
        { status: 401 }
      );
    }
    if (/keys are not configured/i.test(String(error?.message))) {
      // Razorpay keys missing on the server (Vercel → Settings → Environment Variables)
      return NextResponse.json(
        { success: false, error: "Online payment is not set up on the store yet. Please contact us on WhatsApp to place your order." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.error?.description || "Could not start the payment. Please try again." },
      { status: 500 }
    );
  }
}
