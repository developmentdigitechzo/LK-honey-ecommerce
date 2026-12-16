export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1105006205921504";

export interface PixelItem {
  id: string;
  name?: string;
  price: number;
  quantity: number;
  shade?: string;
}

type Fbq = (...args: unknown[]) => void;

function fbq(): Fbq | null {
  if (typeof window === "undefined") return null;
  const f = (window as unknown as { fbq?: Fbq }).fbq;
  return typeof f === "function" ? f : null;
}

export function newEventId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${Date.now()}-${rand}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function contentData(items: PixelItem[]) {
  return {
    content_ids: items.map((i) => i.id),
    content_type: "product",
    contents: items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price })),
    num_items: items.reduce((n, i) => n + i.quantity, 0),
  };
}

function mirrorToServer(eventName: string, eventId: string, customData: Record<string, unknown>) {
  try {
    fetch("/api/meta-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: eventName,
        event_id: eventId,
        event_source_url: window.location.href,
        custom_data: customData,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

function track(eventName: string, data: Record<string, unknown>, eventId: string, mirror = true) {
  try {
    fbq()?.("track", eventName, data, { eventID: eventId });
  } catch {}
  if (mirror) mirrorToServer(eventName, eventId, data);
}

export function trackViewContent(item: PixelItem) {
  track(
    "ViewContent",
    { ...contentData([item]), content_name: item.name, value: round2(item.price), currency: "INR" },
    newEventId("VC")
  );
}

export function trackAddToCart(item: PixelItem) {
  track(
    "AddToCart",
    { ...contentData([item]), content_name: item.name, value: round2(item.price * item.quantity), currency: "INR" },
    newEventId("ATC")
  );
}

export function trackInitiateCheckout(items: PixelItem[], value: number) {
  if (!items.length) return;
  track(
    "InitiateCheckout",
    { ...contentData(items), value: round2(value), currency: "INR" },
    newEventId("IC")
  );
}

export function trackAddPaymentInfo(items: PixelItem[], value: number, method?: string) {
  track(
    "AddPaymentInfo",
    { ...contentData(items), value: round2(value), currency: "INR", payment_method: method },
    newEventId("API")
  );
}

/** Browser half of Purchase. Server sends the other half with the same event ID. Never twice on refresh. */
export function trackPurchase(razorpayOrderId: string, items: PixelItem[], value: number) {
  const key = `zuhi_px_purchase_${razorpayOrderId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {}
  track(
    "Purchase",
    { ...contentData(items), value: round2(value), currency: "INR", order_id: razorpayOrderId },
    `ORDER-${razorpayOrderId}`,
    false
  );
}
