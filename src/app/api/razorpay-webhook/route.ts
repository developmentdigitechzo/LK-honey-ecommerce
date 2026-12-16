import { NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { finalizeOnlineOrder, recordPaymentFailure } from "@/lib/order-service";

export const dynamic = "force-dynamic";

/**
 * Razorpay webhook. Creates the order even when the customer closes the browser right after paying.
 * Setup (Razorpay Dashboard > Settings > Webhooks):
 *   URL    https://<your-domain>/api/razorpay-webhook
 *   Events payment.captured, order.paid, payment.failed
 *   Secret the same value as RAZORPAY_WEBHOOK_SECRET in the server environment
 * Idempotent: Razorpay retries and duplicate events return the already-created order.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ success: false, error: "Webhook is not configured." }, { status: 503 });

  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"), secret)) {
    return NextResponse.json({ success: false, error: "Invalid signature." }, { status: 400 });
  }

  try {
    const event = JSON.parse(raw);
    const type: string = event.event || "";
    const payment = event.payload?.payment?.entity;
    const orderId: string | undefined = payment?.order_id || event.payload?.order?.entity?.id;
    const paymentId: string | undefined = payment?.id;

    if ((type === "payment.captured" || type === "order.paid") && orderId && paymentId) {
      if (payment?.currency && payment.currency !== "INR") {
        console.warn(`[razorpay-webhook] unexpected currency ${payment.currency} for ${orderId}`);
      }
      // Amount / currency are compared with the server total; a mismatch flags the order for review
      // (also when the browser already created the order).
      const order = await finalizeOnlineOrder(
        orderId,
        paymentId,
        payment?.method,
        typeof payment?.amount === "number" ? payment.amount : undefined,
        typeof payment?.currency === "string" ? payment.currency : undefined
      );
      if (!order) console.warn(`[razorpay-webhook] No pending checkout for ${orderId} (payment ${paymentId})`);
    } else if (type === "payment.failed" && orderId) {
      await recordPaymentFailure(orderId, payment?.error_description || payment?.error_reason);
    }
  } catch (err: any) {
    console.error("[razorpay-webhook] processing error:", err?.message);
    return NextResponse.json({ success: false }, { status: 500 }); // Razorpay retries later
  }
  return NextResponse.json({ success: true });
}
