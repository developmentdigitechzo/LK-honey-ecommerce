import crypto from "crypto";
import type { NextRequest } from "next/server";

export const META_PIXEL_ID =
  process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || "1105006205921504";

export interface MetaClientContext {
  fbp?: string;
  fbc?: string;
  ip?: string;
  userAgent?: string;
  sourceUrl?: string;
}

export interface MetaUser {
  email?: string;
  phone?: string;
  fullName?: string;
  state?: string;
  externalId?: string;
}

const sha256 = (v?: string) =>
  v ? crypto.createHash("sha256").update(v.trim().toLowerCase()).digest("hex") : undefined;

/** Indian mobile -> 91XXXXXXXXXX (digits only), as Meta expects before hashing. */
export function normalizeIndianPhone(p?: string): string | undefined {
  if (!p) return undefined;
  const d = String(p).replace(/\D/g, "");
  const last10 = d.slice(-10);
  return last10.length === 10 ? `91${last10}` : undefined;
}

export function contextFromRequest(req: NextRequest, sourceUrl?: string): MetaClientContext {
  return {
    fbp: req.cookies.get("_fbp")?.value,
    fbc: req.cookies.get("_fbc")?.value,
    ip:
      (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      undefined,
    userAgent: req.headers.get("user-agent") || undefined,
    sourceUrl: sourceUrl || req.headers.get("referer") || undefined,
  };
}

export async function sendMetaEvent(opts: {
  eventName: string;
  eventId: string;
  ctx: MetaClientContext;
  user?: MetaUser;
  customData?: Record<string, unknown>;
  eventTime?: number;
}): Promise<void> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return;

  const { ctx, user = {} } = opts;
  const [first, ...rest] = (user.fullName || "").trim().split(/\s+/);
  const phone = normalizeIndianPhone(user.phone);

  const userData: Record<string, unknown> = {
    client_ip_address: ctx.ip,
    client_user_agent: ctx.userAgent,
    fbp: ctx.fbp,
    fbc: ctx.fbc,
    em: user.email ? [sha256(user.email)] : undefined,
    ph: phone ? [sha256(phone)] : undefined,
    fn: first ? [sha256(first)] : undefined,
    ln: rest.length ? [sha256(rest.join(" "))] : undefined,
    st: user.state ? [sha256(user.state.replace(/\s/g, ""))] : undefined,
    country: [sha256("in")],
    external_id: user.externalId ? [sha256(user.externalId)] : undefined,
  };
  Object.keys(userData).forEach((k) => userData[k] === undefined && delete userData[k]);

  const body: Record<string, unknown> = {
    data: [
      {
        event_name: opts.eventName,
        event_time: opts.eventTime || Math.floor(Date.now() / 1000),
        event_id: opts.eventId,
        action_source: "website",
        event_source_url: ctx.sourceUrl,
        user_data: userData,
        custom_data: { currency: "INR", ...(opts.customData || {}) },
      },
    ],
  };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;

  const version = process.env.META_GRAPH_VERSION || "v21.0";
  try {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) {
      console.warn(`[meta-capi] ${opts.eventName} failed ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
  } catch (err: any) {
    console.warn(`[meta-capi] ${opts.eventName} error:`, err?.message);
  }
}

/** Event ID shared by the browser Pixel and the server for one paid order. */
export const purchaseEventId = (razorpayOrderId: string) => `ORDER-${razorpayOrderId}`;
