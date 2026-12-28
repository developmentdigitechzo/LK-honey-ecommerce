import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";
import { getContact, saveContact, setOptOut } from "./contacts";
import { getOrdersFromDb } from "./orders-store";
import { normalizeIndianNumber, publicSiteUrl, sendWhatsAppText } from "./whatsapp";
import { BRAND } from "@/config/brand";

/**
 * Incoming WhatsApp messages from the WhatsApp gateway.
 *
 * The website answers only what needs store data:
 *   STOP / START                     → consent
 *   "track", "order", "order status" → status of the latest order placed with this number
 * Anything else is left unhandled so a person (or the gateway's own inbox) replies.
 */
export interface InboundMessage {
  from: string;
  message: string;
  name?: string;
  messageId?: string;
}

const SEEN = "wa_inbound_seen";
const MAX_REPLIES_PER_HOUR = 10; // stops loops with another auto-responder

export const STOP_WORDS = ["stop", "unsubscribe", "stop all", "stop messages", "cancel", "end", "quit"];
export const START_WORDS = ["start", "subscribe", "unstop"];

const STOP_FIRST = new Set(["stop", "unsubscribe", "cancel", "end", "quit"]);
// "cancel my order" must NOT unsubscribe anyone: for the ambiguous words only these follow-ups count
const STOP_FILLER = new Set(["please", "pls", "all", "messages", "message", "msgs", "sending", "subscription", "updates", "texts", "whatsapp", "now", "me", "my", "from", "this", "it", "the", "these", "promotions", "offers"]);
const START_FIRST = new Set(["start", "subscribe", "unstop", "resume"]);

/**
 * STOP / START in any casing, with punctuation or emoji around it ("Stop.", "STOP!!", "stop please", "Unsubscribe me").
 * The first word decides; for CANCEL and END the rest must be filler words, so "cancel my order" is just a chat message.
 */
export function consentIntent(message: string): "stop" | "start" | null {
  const words = String(message || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 6) return null;
  const [first, ...rest] = words;
  if (STOP_FIRST.has(first)) {
    if (first === "cancel" || first === "end") return rest.every((w) => STOP_FILLER.has(w)) ? "stop" : null;
    return "stop";
  }
  if (START_FIRST.has(first) && rest.every((w) => STOP_FILLER.has(w))) return "start";
  return null;
}
const TRACK = /^(please |pls )?(track|tracking|order|track order|track my order|order status|my order|where is my order|status)( please| pls)?$/;

export const STOP_REPLY = () =>
  `You are unsubscribed from ${BRAND.name} messages. Reply START anytime to hear from us again.`;
export const START_REPLY = () =>
  `Welcome back to ${BRAND.name}! You will receive order updates and offers on WhatsApp again.`;

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const last10 = (p?: string) => String(p || "").replace(/\D/g, "").slice(-10);

/**
 * Status line for the latest order placed with this WhatsApp number. The number itself is the
 * proof of identity (messages arrive from it via the signed gateway), and the reply contains
 * no address or payment details.
 */
export async function orderStatusReply(phone: string): Promise<string | null> {
  const key = last10(phone);
  if (key.length !== 10) return null;
  const orders = (await getOrdersFromDb()).filter((o) => last10(o.customer?.phone) === key);
  if (!orders.length) return null;
  const latest = orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  let line = `Your order ${latest.id} is: ${latest.status}.`;
  if (latest.trackingId) line += ` Tracking number: ${latest.trackingId}${latest.trackingCourier ? ` (${latest.trackingCourier})` : ""}.`;
  return line;
}

/** False for a retried delivery of the same message, or when this number already got too many replies this hour. */
async function accept(phone: string, messageId?: string): Promise<boolean> {
  const id = messageId ? `m_${messageId}`.slice(0, 120) : "";
  if (id && (await kvGet(SEEN, id))) return false;
  const all = await kvList<{ id: string; phone: string; at: string }>(SEEN);
  const hourAgo = Date.now() - 3_600_000;
  if (all.filter((x) => x.phone === phone && new Date(x.at).getTime() > hourAgo).length >= MAX_REPLIES_PER_HOUR) return false;
  await kvPut(SEEN, { id: id || `t_${phone}_${Date.now()}`, phone, at: new Date().toISOString() });
  for (const old of all.filter((x) => Date.now() - new Date(x.at).getTime() > 2 * 86_400_000).slice(0, 20)) await kvDelete(SEEN, old.id);
  return true;
}

export async function handleGatewayMessage(m: InboundMessage): Promise<{ handled: boolean; intent?: "stop" | "start" | "track" }> {
  const phone = normalizeIndianNumber(m.from);
  const text = clean(String(m.message || ""));
  if (!phone || !text || phone === process.env.DIGITECHZO_DEVICE) return { handled: false };

  const contact = await getContact(phone);
  // A message FROM this number proves it is theirs: an existing web opt-in becomes confirmed.
  if (contact)
    await saveContact({
      ...contact,
      lastInboundAt: new Date().toISOString(),
      ...(contact.optIn && !contact.optedOut ? { optInStatus: "confirmed" as const } : {}),
    });

  const intent = consentIntent(text) || (TRACK.test(text) ? "track" : null);
  if (!intent) return { handled: false };
  if (!(await accept(phone, m.messageId))) return { handled: false };

  if (intent === "stop") {
    await setOptOut(phone, true, "whatsapp");
    await sendWhatsAppText(phone, STOP_REPLY());
  } else if (intent === "start") {
    await setOptOut(phone, false, "whatsapp");
    await sendWhatsAppText(phone, START_REPLY());
  } else {
    const status = await orderStatusReply(phone);
    await sendWhatsAppText(
      phone,
      status
        ? `${status}\nTrack it here: ${publicSiteUrl()}/track-order`
        : `We couldn't find an order for this WhatsApp number. If you ordered with another number, send us your order ID here. Shop: ${publicSiteUrl()}/shop`
    );
  }
  return { handled: true, intent };
}
