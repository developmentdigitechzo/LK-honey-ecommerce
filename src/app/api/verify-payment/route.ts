import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { finalizeOnlineOrder } from "@/lib/order-service";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/verify-payment { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Verifies Razorpay's HMAC signature and, if valid, creates the order (idempotent: a second call or the
// webhook returns the same order). The amount cannot be tampered with: it was fixed server-side on the
// Razorpay order, and the signature binds this payment to that order.
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "verify-payment", 30, 60 * 60_000);
    if (limited) return limited;
    const body = await req.json().catch(() => ({}));
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};
    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every((v) => typeof v === "string" && v.length > 0 && v.length < 200)) {
      return NextResponse.json({ success: false, error: "Missing payment fields" }, { status: 400 });
    }
    if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return NextResponse.json({ success: false, error: "Payment signature verification failed" }, { status: 400 });
    }
    const order = await finalizeOnlineOrder(razorpay_order_id, razorpay_payment_id);
    if (!order) {
      return NextResponse.json(
        { success: false, error: "We received your payment but could not find the checkout. Please contact us with your payment ID." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, order: { id: order.id, totalAmount: order.totalAmount, status: order.status } });
  } catch (error: any) {
    console.error("POST /api/verify-payment error:", error?.message || error);
    return NextResponse.json({ success: false, error: "Could not confirm the payment. Please contact us." }, { status: 500 });
  }
}
