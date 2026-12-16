import { NextRequest, NextResponse } from "next/server";
import { contextFromRequest, sendMetaEvent } from "@/lib/meta-capi";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Purchase is deliberately NOT accepted here: only the server sends it, after Razorpay confirms payment.
const ALLOWED = new Set(["ViewContent", "AddToCart", "InitiateCheckout", "AddPaymentInfo"]);

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "meta-event", 300, 60 * 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const eventName = String(body?.event_name || "");
    const eventId = String(body?.event_id || "").slice(0, 100);
    if (!ALLOWED.has(eventName) || !eventId) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    const raw = body?.custom_data && typeof body.custom_data === "object" ? body.custom_data : {};
    const value = Number(raw.value);
    const customData: Record<string, unknown> = {
      value: Number.isFinite(value) && value >= 0 && value < 1_000_000 ? value : undefined,
      content_type: "product",
      content_ids: Array.isArray(raw.content_ids) ? raw.content_ids.slice(0, 50).map(String) : undefined,
      contents: Array.isArray(raw.contents)
        ? raw.contents.slice(0, 50).map((c: any) => ({
            id: String(c?.id ?? ""),
            quantity: Number(c?.quantity) || 1,
            item_price: Number(c?.item_price) || undefined,
          }))
        : undefined,
      num_items: Number(raw.num_items) || undefined,
      content_name: typeof raw.content_name === "string" ? raw.content_name.slice(0, 200) : undefined,
    };

    const sourceUrl = typeof body?.event_source_url === "string" ? body.event_source_url.slice(0, 500) : undefined;
    // Awaited so serverless hosts don't cut it off; the browser sends this with keepalive and never waits
    await sendMetaEvent({
      eventName,
      eventId,
      ctx: contextFromRequest(req, sourceUrl),
      customData,
    }).catch(() => {});

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }
}
