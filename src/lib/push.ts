import crypto from "crypto";
import * as webpushNs from "web-push";
// web-push is CommonJS: its API may sit on the namespace or on .default depending on how it is loaded
const webpush: typeof import("web-push") = ((webpushNs as any).generateVAPIDKeys ? webpushNs : (webpushNs as any).default) as any;
import { kvDelete, kvList, kvPut } from "./kv-store";
import { normalizeIndianNumber } from "./whatsapp";

/**
 * Web push notifications (free channel next to WhatsApp).
 * Works in Chrome/Edge/Firefox on Android and desktop; on iPhone only after "Add to Home Screen" (iOS 16.4+).
 * Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…). Generate keys in Admin → WhatsApp → Broadcasts.
 */
const C = "push_subs";

export function isPushConfigured(): boolean {
  return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let configured = false;
function setup() {
  if (configured || !isPushConfigured()) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:zuhihijabsofficial@gmail.com", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

export function generateVapidKeys() {
  return webpush.generateVAPIDKeys();
}

export interface PushSub {
  id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  phone?: string;
  userAgent?: string;
  createdAt: string;
}

export async function saveSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, phone?: string, ua?: string) {
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error("Invalid subscription");
  const id = crypto.createHash("sha256").update(sub.endpoint).digest("hex").slice(0, 40);
  return kvPut<PushSub>(C, {
    id,
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    phone: phone ? normalizeIndianNumber(phone) || undefined : undefined,
    userAgent: ua?.slice(0, 160),
    createdAt: new Date().toISOString(),
  });
}

export async function removeSubscription(endpoint: string) {
  const id = crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 40);
  return kvDelete(C, id);
}

export async function countSubscriptions() {
  return (await kvList<PushSub>(C)).length;
}

export async function sendPushToAll(payload: { title: string; body: string; url?: string }): Promise<{ sent: number; removed: number; error?: string }> {
  if (process.env.WHATSAPP_DRY_RUN === "true" && !isPushConfigured()) {
    console.log("[push:dry-run]", payload.title);
    return { sent: await countSubscriptions(), removed: 0 };
  }
  if (!isPushConfigured()) return { sent: 0, removed: 0, error: "Push is not set up (VAPID keys missing)" };
  setup();
  const data = JSON.stringify({ title: payload.title.slice(0, 80), body: payload.body.slice(0, 200), url: payload.url || "/" });
  let sent = 0;
  let removed = 0;
  for (const s of await kvList<PushSub>(C)) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, data, { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) {
        await kvDelete(C, s.id);
        removed++;
      }
    }
  }
  return { sent, removed };
}
