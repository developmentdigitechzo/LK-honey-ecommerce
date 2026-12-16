import { BRAND } from "@/config/brand";
/**
 * WhatsApp integration — two providers, ready to switch on.
 *
 * 1) Digitechzo gateway (used whenever both variables below are set):
 *   DIGITECHZO_API_KEY          Client API key from connect.digitechzo.com (starts with "wag_")
 *   DIGITECHZO_DEVICE           The linked sending number, with country code, no "+" (e.g. 919876543210)
 *   DIGITECHZO_BASE_URL         Optional, default https://connect.digitechzo.com
 *   DIGITECHZO_WEBHOOK_SECRET   The device's webhook secret; incoming messages arrive at /api/whatsapp/digitechzo
 *   Templates are sent as plain text messages, so they need no Meta approval.
 *
 * 2) Meta Cloud API (used otherwise).
 *
 * Env (all optional – every function is a safe no-op until configured):
 *   WHATSAPP_TOKEN              Permanent access token (Meta Business → System user)
 *   WHATSAPP_PHONE_NUMBER_ID    Phone number ID from WhatsApp Manager
 *   WHATSAPP_VERIFY_TOKEN       Any string; also entered in the Meta webhook settings
 *   WHATSAPP_APP_SECRET         App secret, used to verify webhook signatures
 *   WHATSAPP_ORDER_TEMPLATE     Approved template name for order confirmations (e.g. "order_confirmation")
 *   WHATSAPP_TEMPLATE_LANG      Template language code (default "en")
 *   WHATSAPP_ADMIN_NUMBER       Store number that receives new-order alerts (e.g. 919876543210)
 *   WHATSAPP_WABA_ID            WhatsApp Business Account ID (needed to submit/sync templates from the admin panel)
 *   WHATSAPP_DRY_RUN=true       Log messages instead of sending (safe testing before go-live)
 */
import crypto from "crypto";

const GRAPH = "https://graph.facebook.com/v21.0";

export function isDigitechzo(): boolean {
  return !!(process.env.DIGITECHZO_API_KEY && process.env.DIGITECHZO_DEVICE);
}

export function isWhatsAppConfigured(): boolean {
  return isDigitechzo() || !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Public address used in customer messages. A localhost value (local development) would give customers dead links. */
export function publicSiteUrl(): string {
  const url = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
  // Domain is not decided yet: set NEXT_PUBLIC_APP_URL in production, otherwise links point at BRAND.siteUrl.
  return url && !/\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(url) ? url : BRAND.siteUrl.replace(/\/+$/, "");
}

export function isDryRun(): boolean {
  return process.env.WHATSAPP_DRY_RUN === "true";
}

/** Normalises Indian numbers to E.164 without "+", e.g. "98765 43210" -> "919876543210". */
export function normalizeIndianNumber(raw: string): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return null;
}

/**
 * Removes website URLs/links from outgoing WhatsApp message text & captions, but only when
 * WHATSAPP_STRIP_LINKS=true is set on the server. By default links are kept, so customers get
 * the website, product, checkout and order links.
 */
export function stripWebsiteLinks(text: string): string {
  if (process.env.WHATSAPP_STRIP_LINKS !== "true") return String(text || "");
  return String(text || "")
    .split("\n")
    .map((line) =>
      line
        .replace(/https?:\/\/\S+/gi, "")
        .replace(/\s{2,}/g, " ")
        .replace(/\s*[:\-–|]+\s*$/g, "")
        .trim()
    )
    .filter((line) => line.length > 0 && !/^(order details|shop|shop now|track|tracking|more|view|link|checkout|cart|account|website)$/i.test(line))
    .join("\n")
    .trim();
}

/**
 * `ambiguous`: the request timed out or the connection dropped, so the message MAY have been accepted. Never resend those.
 * `retryable`: the provider says "try later" (5xx, 429): safe to retry, honour `retryAfterMs`.
 * Neither: a permanent refusal (bad number, template paused...): do not retry.
 */
export type SendResult = { ok: boolean; error?: string; messageId?: string; ambiguous?: boolean; retryable?: boolean; retryAfterMs?: number };

function httpFailure(res: Response, text: string): SendResult {
  const ra = Number(res.headers.get("retry-after"));
  return {
    ok: false,
    error: `${res.status} ${text.slice(0, 400)}`,
    retryable: res.status >= 500 || res.status === 429,
    retryAfterMs: Number.isFinite(ra) && ra > 0 ? Math.min(ra, 3600) * 1000 : undefined,
  };
}

async function send(payload: Record<string, any>): Promise<SendResult> {
  if (isDryRun()) {
    console.log("[whatsapp:dry-run]", JSON.stringify(payload).slice(0, 500));
    return { ok: true, messageId: `dry_${Date.now()}` };
  }
  if (!isWhatsAppConfigured()) return { ok: false, error: "WhatsApp not configured" };
  if (isDigitechzo()) {
    return payload.type === "image"
      // wait: the gateway reports right away if it could not fetch the photo, so the caller can send text instead
      ? sendViaDigitechzo(payload.to, { type: "media", media_type: "image", url: payload.image.link, caption: stripWebsiteLinks(String(payload.image.caption || "")).slice(0, 1024), wait: true }, 20_000)
      : sendViaDigitechzo(payload.to, { type: "text", message: stripWebsiteLinks(String(payload.text?.body || "")).slice(0, 4096) });
  }
  try {
    const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return httpFailure(res, await res.text());
    const data = await res.json().catch(() => ({}));
    return { ok: true, messageId: data?.messages?.[0]?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message, ambiguous: true }; // timeout / dropped connection: it may have gone out
  }
}

/** Digitechzo gateway: POST /api/v2/messages (text, or media from a public address). */
async function sendViaDigitechzo(to: string, content: Record<string, any>, timeoutMs = 10_000): Promise<SendResult> {
  if (!content.message && !content.url) return { ok: false, error: "Empty message" };
  const base = (process.env.DIGITECHZO_BASE_URL || "https://connect.digitechzo.com").replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}/api/v2/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.DIGITECHZO_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ device: process.env.DIGITECHZO_DEVICE, to, ...content }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      const f = httpFailure(res, String(data?.message || data?.error || "Digitechzo did not accept the message"));
      return res.ok ? { ...f, retryable: false } : f;
    }
    const m = data.messages?.[0];
    // A photo the gateway cannot download stays "queued" with an error and holds back every later message:
    // take it out of the queue and report failure, so the caller can send the same information as text.
    if (content.type === "media" && m?.error && m.status !== "sent") {
      await fetch(`${base}/api/v2/messages/${m.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${process.env.DIGITECHZO_API_KEY}` }, signal: AbortSignal.timeout(10_000) }).catch(() => {});
      return { ok: false, error: m.error };
    }
    // "skipped" = the person opted out on the gateway
    if (m?.status === "failed" || m?.status === "skipped") return { ok: false, error: m.error || `Message ${m.status} by Digitechzo` };
    return { ok: true, messageId: m?.id != null ? String(m.id) : undefined };
  } catch (e: any) {
    return { ok: false, error: e?.message, ambiguous: true };
  }
}

/** Builds the plain-text version of an admin template (body + button link + footer). */
async function templateAsText(template: string, params: string[], language: string): Promise<string | null> {
  const { getTemplate } = await import("./wa-templates"); // lazy: wa-templates imports this file
  const t = await getTemplate(template, language);
  if (!t) return null;
  // The gateway treats {name} and {a|b} specially, so values must not carry braces
  const clean = (v: string) => v.replace(/[{}]/g, "");
  const body = t.body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k) => clean(params[t.paramOrder.indexOf(k)] || "-"));
  return stripWebsiteLinks([body, t.footer || ""].filter(Boolean).join("\n\n"));
}

/** Free-form text (Meta: only allowed inside the 24h customer-service window). */
export function sendWhatsAppText(to: string, body: string): Promise<SendResult> {
  const n = normalizeIndianNumber(to);
  if (!n) return Promise.resolve({ ok: false, error: "Invalid number" });
  return send({ to: n, type: "text", text: { body: stripWebsiteLinks(body), preview_url: false } });
}

/** Photo with a caption. `link` must be a public https address. */
export function sendWhatsAppImage(to: string, link: string, caption: string): Promise<SendResult> {
  const n = normalizeIndianNumber(to);
  if (!n) return Promise.resolve({ ok: false, error: "Invalid number" });
  return send({ to: n, type: "image", image: { link, caption: stripWebsiteLinks(caption) } });
}

/** Approved template message (works any time). `params` fill {{1}}, {{2}}… in the body. */
export function sendWhatsAppTemplate(to: string, template: string, params: string[] = [], language?: string): Promise<SendResult> {
  const n = normalizeIndianNumber(to);
  if (!n) return Promise.resolve({ ok: false, error: "Invalid number" });
  if (isDigitechzo()) {
    return templateAsText(template, params, language || process.env.WHATSAPP_TEMPLATE_LANG || "en")
      .then((body): Promise<SendResult> | SendResult =>
        body ? send({ to: n, type: "text", text: { body } }) : { ok: false, error: `Template "${template}" not found` })
      .catch((e: any): SendResult => ({ ok: false, error: e?.message }));
  }
  return send({
    to: n,
    type: "template",
    template: {
      name: template,
      language: { code: language || process.env.WHATSAPP_TEMPLATE_LANG || "en" },
      components: params.length ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] : undefined,
    },
  });
}

/**
 * New-order alert to the store's own WhatsApp (WHATSAPP_ADMIN_NUMBER). Never throws, never blocks checkout.
 * Customer messages (confirmation, shipping, reminders) are sent by the Automations engine (lib/automations.ts).
 */
export function notifyOrderOnWhatsApp(order: {
  id: string;
  totalAmount: number;
  customer?: { fullName?: string; phone?: string };
  items?: { name: string; quantity: number }[];
  paymentStatus?: string;
}): void {
  if (!isWhatsAppConfigured() && !isDryRun()) return;
  const admin = process.env.WHATSAPP_ADMIN_NUMBER;
  if (!admin) return;
  const amount = `₹${Number(order.totalAmount || 0).toLocaleString("en-IN")}`;
  if (normalizeIndianNumber(admin) === process.env.DIGITECHZO_DEVICE) {
    console.warn("WHATSAPP_ADMIN_NUMBER is the sending number itself: use another phone to receive order alerts.");
  }
  const lines = (order.items || []).slice(0, 20).map((i) => `• ${i.quantity} × ${i.name}`);
  const text = [
    `New ${BRAND.shortName || BRAND.name} order ${order.id}`,
    `Customer: ${order.customer?.fullName || "customer"}`,
    `Phone: ${order.customer?.phone || "no phone"}`,
    ...(lines.length ? ["Items:", ...lines] : []),
    `Total: ${amount}${order.paymentStatus ? ` (${order.paymentStatus})` : ""}`,
  ].join("\n");
  sendWhatsAppText(admin, text).then((r) => {
    if (!r.ok) console.warn("WhatsApp admin alert failed:", r.error);
  });
}

/* ---------- Template management (Meta Graph API) ---------- */
export function isTemplateApiConfigured(): boolean {
  return !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_WABA_ID);
}

export async function graph(pathAndQuery: string, init?: { method?: string; body?: any }): Promise<{ ok: boolean; data?: any; error?: string }> {
  if (!process.env.WHATSAPP_TOKEN) return { ok: false, error: "WHATSAPP_TOKEN is not set" };
  try {
    const res = await fetch(`${GRAPH}/${pathAndQuery}`, {
      method: init?.method || "GET",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.error?.error_user_msg || data?.error?.message || `HTTP ${res.status}` };
    return { ok: true, data };
  } catch (e: any) {
    return { ok: false, error: e?.message };
  }
}

/** Verifies the Digitechzo X-Gateway-Signature header ("sha256=<hmac of the raw body>"). */
export function verifyDigitechzoSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.DIGITECHZO_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(`sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`);
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** Verifies Meta's X-Hub-Signature-256 header for webhook POSTs. */
export function verifyWhatsAppSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return false;
  if (!signature?.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const given = signature.slice(7);
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
