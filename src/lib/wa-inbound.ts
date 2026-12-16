import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";
import { getContact, saveContact, setOptOut } from "./contacts";
import { getBotSettings, handleInbound, orderStatusReply } from "./ai-bot";
import { getProductsFromDb } from "./products-store";
import { getCombosFromDb } from "./combos-store";
import { getCombosVisible } from "./combos-visibility";
import { normalizeIndianNumber, publicSiteUrl, sendWhatsAppImage, sendWhatsAppText } from "./whatsapp";

/**
 * Incoming WhatsApp messages from the Digitechzo gateway.
 *
 * The website answers only what needs store data:
 *   STOP / START                     → consent
 *   "track", "order", "order status" → status of her latest order
 *   "chiffon", "satin", "combo" …    → product photos, prices and links to order
 *   anything else                    → the website AI bot (Admin → WhatsApp), from the live catalogue;
 *                                      when that bot is off, no reply, so the Digitechzo AI bot can answer.
 */
export interface InboundMessage {
  from: string;
  message: string;
  name?: string;
  messageId?: string;
}

const SEEN = "wa_inbound_seen";
const MAX_REPLIES_PER_HOUR = 10; // stops loops with another auto-responder

const STOP_WORDS = ["stop", "unsubscribe", "stop all", "stop messages"];
const START_WORDS = ["start", "subscribe", "unstop"];
const TRACK = /^(please |pls )?(track|tracking|order|track order|track my order|order status|my order|where is my order|status)( please| pls)?$/;

/** word in her message → text to look for in the product's category or name */
const FABRICS: Record<string, string> = {
  chiffon: "chiffon", georgette: "georgette", cotton: "cotton", jersey: "jersey", modal: "modal", satin: "satin", silk: "silk",
  organza: "organza", shimmer: "shimmer", stonework: "stone", stone: "stone", luxury: "luxury", instant: "instant",
  cap: "cap", caps: "cap", underscarf: "underscarf", pin: "pin", pins: "pin", essentials: "essential", handbag: "handbag", handbags: "handbag",
};
const COMBO_WORDS = new Set(["combo", "combos", "bundle", "bundles", "hamper", "hampers"]);
/** words that may surround a keyword ("show me chiffon hijabs please") without turning it into a question */
const FILLER = new Set(["hi", "hello", "show", "send", "me", "i", "want", "need", "the", "a", "price", "of", "hijab", "hijabs", "collection", "offer", "offers", "set", "sets", "gift", "head", "please", "pls", "venum"]);

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const photoUrl = (image?: string): string | null => {
  if (!image) return null;
  const url = /^https:\/\//i.test(image) ? image : image.startsWith("/") ? `${publicSiteUrl()}${encodeURI(image)}` : "";
  return /\.(jpe?g|png|webp)(\?.*)?$/i.test(url) ? url : null;
};

/** Which products she is asking for, or null when the message is not a short "show me X" request. */
function shopRequest(text: string): { combos: boolean; fabric?: string } | null {
  const words = text.split(" ").filter(Boolean);
  if (!words.length || words.length > 6) return null;
  if (!words.every((w) => FILLER.has(w) || FABRICS[w] || COMBO_WORDS.has(w))) return null;
  if (words.some((w) => COMBO_WORDS.has(w))) return { combos: true };
  const fabric = words.map((w) => FABRICS[w]).find(Boolean);
  return fabric ? { combos: false, fabric } : null;
}

async function sendShop(phone: string, want: { combos: boolean; fabric?: string }): Promise<boolean> {
  const site = publicSiteUrl();
  let picks: { image?: string; caption: string }[] = [];
  if (want.combos) {
    const combos = (await getCombosVisible()) ? await getCombosFromDb(true) : [];
    picks = combos.slice(0, 3).map((c) => ({ image: c.image, caption: `${c.title} – ₹${c.price}\n${c.includedItems || ""}\nOrder here: ${site}/product/${c.slug}` }));
  } else {
    const key = want.fabric!;
    const products = (await getProductsFromDb("published")).filter((p) => p.inStock !== false && `${p.categorySlug} ${p.name}`.toLowerCase().includes(key));
    picks = products.slice(0, 3).map((p) => ({ image: p.image, caption: `${p.name} – ₹${p.price}\n${p.category || ""}\nOrder here: ${site}/product/${p.slug}` }));
  }
  if (!picks.length) {
    await sendWhatsAppText(phone, `We don't have ${want.combos ? "a combo offer" : "that one in stock"} right now 🌸 See everything here: ${site}/shop`);
    return true;
  }
  let photosWork = true;
  for (const pick of picks) {
    const url = photosWork ? photoUrl(pick.image) : null;
    const photo = url ? await sendWhatsAppImage(phone, url, pick.caption) : null;
    if (photo && !photo.ok) photosWork = false; // if one photo cannot be fetched, send the rest as text straight away
    if (!photo?.ok) await sendWhatsAppText(phone, pick.caption); // she still gets the price and link
  }
  await sendWhatsAppText(phone, `Tap a link, add it to your bag and pay securely at checkout 💜\nSee all: ${site}/shop`);
  return true;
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

export async function handleGatewayMessage(m: InboundMessage): Promise<{ handled: boolean; intent?: "stop" | "start" | "track" | "shop" | "ai" }> {
  const phone = normalizeIndianNumber(m.from);
  const text = clean(String(m.message || ""));
  if (!phone || !text || phone === process.env.DIGITECHZO_DEVICE) return { handled: false };

  const contact = await getContact(phone);
  if (contact) await saveContact({ ...contact, lastInboundAt: new Date().toISOString() });

  const intent = STOP_WORDS.includes(text) ? "stop" : START_WORDS.includes(text) ? "start" : TRACK.test(text) ? "track" : null;
  const want = intent ? null : shopRequest(text);
  if (!intent && !want) {
    // Every other question: the website's AI bot answers from the live catalogue, when it is switched on
    // in Admin → WhatsApp. While it is off, nothing is sent and the Digitechzo AI bot answers instead.
    if (!(await getBotSettings()).enabled) return { handled: false };
    if (!(await accept(phone, m.messageId))) return { handled: false };
    // Answer in the background so the gateway gets its 200 at once and does not retry while the AI thinks.
    void handleInbound(phone, String(m.message || "").slice(0, 1000), m.name).catch((e) => console.warn("WhatsApp AI bot:", e?.message));
    return { handled: true, intent: "ai" };
  }
  if (!(await accept(phone, m.messageId))) return { handled: false };

  if (intent === "stop") {
    await setOptOut(phone, true, "whatsapp");
    await sendWhatsAppText(phone, "You are unsubscribed from Zuhi Hijabs messages. Reply START anytime to join again.");
  } else if (intent === "start") {
    await setOptOut(phone, false, "whatsapp");
    await sendWhatsAppText(phone, "Welcome back to the Zuhi circle! You will hear about new drops and offers again.");
  } else if (intent === "track") {
    const status = await orderStatusReply(phone);
    await sendWhatsAppText(phone, status
      ? `${status}\nOrder details: ${publicSiteUrl()}/account`
      : `We couldn't find an order for this WhatsApp number. If you ordered with another number, send us your order ID here. Shop: ${publicSiteUrl()}/shop`);
  } else {
    await sendShop(phone, want!);
  }
  return { handled: true, intent: intent || "shop" };
}
