import { kvGet, kvList, kvPut, newId } from "./kv-store";
import { getOrdersFromDb } from "./orders-store";
import { liveCatalog, catalogToText } from "./zuhi-catalog";
import { getWallet } from "./loyalty";
import { BRAND, buildSystemPrompt, matchFaq } from "./zuhi-knowledge";
import { geminiChat, isGeminiConfigured } from "./gemini";
import { isOpenAiConfigured, openaiChat } from "./openai";
import { sendWhatsAppText } from "./whatsapp";
import { brainAnswer } from "./zuhi-brain";

/**
 * WhatsApp auto-reply assistant.
 *
 * Order matters:
 *  1. Order status and petals balance are answered from our own data (no AI, always correct).
 *  2. Returns, damaged items, complaints or "talk to a person" → polite hand-off + flagged for the team.
 *  3. Other questions → AI (Claude if ANTHROPIC_API_KEY is set, otherwise Gemini only when the admin allowed it),
 *     with phone numbers/emails removed from the text first. Without AI → store FAQ.
 * Replies are free-form text, allowed because the customer just wrote to us (Meta's 24-hour window).
 */
export interface BotSettings {
  id: "ai_bot";
  enabled: boolean;
  allowGemini: boolean;
  handoffMessage: string;
  maxRepliesPerDay: number;
}
export interface Conversation {
  id: string;
  phone: string;
  name?: string;
  incoming: string;
  reply?: string;
  intent: "order_status" | "petals" | "handoff" | "ai" | "faq" | "products" | "unknown";
  handledBy: "rules" | "openai" | "claude" | "gemini" | "faq" | "team";
  at: string;
}

const SETTINGS = "site_settings";
const CONV = "wa_conversations";
const DEFAULT: BotSettings = {
  id: "ai_bot",
  enabled: false,
  allowGemini: false,
  handoffMessage: "Thank you for reaching out 💜 Our team will reply to you personally very soon (Mon–Sat, 10 AM – 8:30 PM).",
  maxRepliesPerDay: 15,
};

export async function getBotSettings(): Promise<BotSettings> {
  return { ...DEFAULT, ...((await kvGet<any>(SETTINGS, "ai_bot")) || {}) };
}
export async function saveBotSettings(s: Partial<BotSettings>) {
  const cur = await getBotSettings();
  return kvPut(SETTINGS, {
    ...cur,
    enabled: s.enabled ?? cur.enabled,
    allowGemini: s.allowGemini ?? cur.allowGemini,
    handoffMessage: (String(s.handoffMessage ?? "").trim() || cur.handoffMessage).slice(0, 500),
    maxRepliesPerDay: Math.max(1, Math.min(100, Number(s.maxRepliesPerDay) || cur.maxRepliesPerDay)),
  });
}
export async function listConversations(limit = 150): Promise<Conversation[]> {
  return (await kvList<Conversation>(CONV)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Removes phone numbers, emails and long digit runs before any text leaves our server. */
export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/(\+?\d[\d\s-]{5,}\d)/g, "[number]")
    .slice(0, 800);
}

const RX = {
  handoff: /\b(return|exchange|refund|damag|defect|torn|wrong (item|colou?r|size)|complain|not happy|bad quality|cancel my order|human|agent|person|call me|talk to (someone|team))\b/i,
  order: /\b(order|track|tracking|where is|delivery|deliver|dispatch|shipped|parcel|courier|status)\b/i,
  petals: /\b(petal|petals|points|reward|rewards|loyalty|balance|referral)\b/i,
};

export async function orderStatusReply(phone: string): Promise<string | null> {
  const last10 = phone.slice(-10);
  const orders = (await getOrdersFromDb()).filter((o) => String(o.customer?.phone || "").replace(/\D/g, "").endsWith(last10));
  if (!orders.length) return null;
  const o = orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  const map: Record<string, string> = {
    Processing: "is being packed with care 🎀 We'll message you as soon as it ships.",
    Shipped: "is on its way 🚚 You'll receive it soon.",
    Delivered: "was delivered. We hope you love it! 💜",
    Cancelled: "was cancelled. If this is unexpected, reply HELP and our team will check.",
  };
  return `Your latest order ${o.id} (₹${Math.round(o.totalAmount).toLocaleString("en-IN")}) ${map[o.status] || `is ${o.status}.`}`;
}

const WHATSAPP_RULES = `
You are replying on WhatsApp: plain text only, no markdown, no asterisks, max 4 short sentences. Links: write full links that start with https://zuhihijabs.in (never a bare /product path). When she asks for the website, a link, or how to order, give "Visit our website: https://zuhihijabs.in" (or https://zuhihijabs.in/shop to see all products). When you suggest a product, you may add its link as https://zuhihijabs.in/product/<slug> from the catalogue. Never make up a link that is not the website or a catalogue product. If she wants photos, tell her to reply with just the fabric name (for example: chiffon, cotton, organza, satin) and she will get the photos and prices here.
Prices on WhatsApp: quote only from the catalogue above (it is read live from our store). For many pieces, mention the "3+ pcs" price when the catalogue shows one.
Before suggesting, if the need is unclear, ask ONE short question at a time (what it is for, fabric feel, colour, standard or 2 m length). Do not ask about budget unless she brings up price.
Collections from our Instagram / Facebook reels that are not in the catalogue (for example stonework or pearl-stone organza from a reel): never guess the price or shades; say our team will send the latest photos and price here.
Hand over to the team (say a team member will reply here soon) for: payment or order problems, returns, exchanges, refunds, custom discounts, bulk or wholesale, confirming a specific shade's stock, or anything not covered here.
Collections and counts: when she asks what is in a collection or how many items there are, name every product of that collection from the catalogue above, with prices, and give the count from the "Collections right now" list. Never say a product or collection is not available when it is in the catalogue, and never argue with her about what the website shows; if she says the website shows more, check the catalogue and list them all.
Never ask for card numbers, UPI PIN, OTP or passwords.`;

async function aiReply(
  text: string,
  allowGemini: boolean,
  history: { role: "user" | "assistant"; content: string }[] = [],
  hint = ""
): Promise<{ reply: string; by: Conversation["handledBy"] } | null> {
  const system = buildSystemPrompt(catalogToText(await liveCatalog(), { maxColours: 15 })) + WHATSAPP_RULES + (hint ? `\n${hint}` : "");
  const messages = [...history, { role: "user" as const, content: redact(text) }];
  if (isOpenAiConfigured()) {
    try {
      const out = await openaiChat(system, messages, { maxTokens: 350 });
      if (out?.trim()) return { reply: out.replace(/\*\*/g, "").trim(), by: "openai" };
    } catch {}
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.CHAT_MODEL || "claude-haiku-5-5", max_tokens: 300, system, messages }),
        signal: AbortSignal.timeout(20_000),
      });
      if (r.ok) {
        const d = await r.json();
        const out = (d?.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
        if (out) return { reply: out, by: "claude" };
      }
    } catch {}
  }
  if (allowGemini && isGeminiConfigured()) {
    try {
      const out = await geminiChat(system, messages, { maxTokens: 300 });
      if (out) return { reply: out.replace(/\*\*/g, ""), by: "gemini" };
    } catch {}
  }
  return null;
}

/** Her last few messages and our replies from the past day, so the bot can follow the conversation. */
function recentHistory(mine: Conversation[]): { role: "user" | "assistant"; content: string }[] {
  const dayAgo = Date.now() - 86_400_000;
  return mine
    .filter((c) => new Date(c.at).getTime() > dayAgo)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-4)
    .flatMap((c) => [
      { role: "user" as const, content: redact(c.incoming) },
      ...(c.reply ? [{ role: "assistant" as const, content: c.reply.slice(0, 800) }] : []),
    ]);
}

/** Returns true when the bot answered (or handed off) the message. */
export async function handleInbound(
  phone: string,
  text: string,
  name?: string,
  opts: { simulate?: boolean } = {}
): Promise<{ handled: boolean; handoff: boolean; reply?: string; intent?: string; by?: string }> {
  const s = await getBotSettings();
  if (!s.enabled && !opts.simulate) return { handled: false, handoff: false };

  const today = new Date().toISOString().slice(0, 10);
  const mine = (await kvList<Conversation>(CONV)).filter((c) => c.phone === phone);
  const todays = mine.filter((c) => c.at.startsWith(today) && c.handledBy !== "team").length;
  if (!opts.simulate && todays >= s.maxRepliesPerDay) return { handled: false, handoff: true };
  // After handing over to a person, the bot stays quiet for 12 h so your team's reply isn't talked over
  const lastHandoff = mine.filter((c) => c.handledBy === "team").sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!opts.simulate && lastHandoff && Date.now() - new Date(lastHandoff.at).getTime() < 12 * 3_600_000) {
    await kvPut<Conversation>(CONV, { id: newId("cv_"), phone, name, incoming: text.slice(0, 1000), intent: "handoff", handledBy: "team", at: new Date().toISOString() });
    return { handled: false, handoff: true };
  }

  let intent: Conversation["intent"] = "unknown";
  let handledBy: Conversation["handledBy"] = "rules";
  let reply: string | null = null;
  let brainPick: { text: string; hint: string } | null = null;
  let handoff = false;

  if (RX.handoff.test(text)) {
    intent = "handoff";
    handledBy = "team";
    handoff = true;
    reply = s.handoffMessage;
  } else if (RX.order.test(text) && (reply = await orderStatusReply(phone))) {
    intent = "order_status";
  } else if (RX.petals.test(text)) {
    const w = await getWallet(phone);
    intent = "petals";
    reply = w
      ? `You have ${w.balance} Zuhi Petals 🌸${w.referralCode ? ` Your referral code is ${w.referralCode} – friends get a discount on their first order and you earn petals.` : ""} Convert petals to a coupon in My Account: https://zuhihijabs.in/account`
      : "Zuhi Petals are credited after your first delivered order 🌸 Shop here: https://zuhihijabs.in/shop";
  } else if ((brainPick = await whatsappPicks(text))) {
    // Same product brain as the website chat picks the products; the AI writes the reply in her language.
    intent = "products";
    const ai = await aiReply(text, s.allowGemini, recentHistory(mine), brainPick.hint);
    handledBy = ai ? ai.by : "faq";
    reply = ai ? ai.reply : brainPick.text;
  } else {
    const ai = await aiReply(text, s.allowGemini, recentHistory(mine));
    if (ai) {
      intent = "ai";
      handledBy = ai.by;
      reply = ai.reply;
    } else {
      const f = matchFaq(text);
      if (f) {
        intent = "faq";
        handledBy = "faq";
        reply = f.answer + (f.links?.[0] ? `\n${f.links[0].href.startsWith("http") ? f.links[0].href : `https://zuhihijabs.in${f.links[0].href}`}` : "");
      } else {
        intent = "unknown";
        handledBy = "team";
        handoff = true;
        reply = s.handoffMessage;
      }
    }
  }

  // Fixed replies (hand-over, order status, petals) are written in English; say them in her language.
  if (reply && (intent === "handoff" || intent === "order_status" || intent === "petals" || (intent === "unknown" && handoff))) {
    reply = await inHerLanguage(reply, text);
  }

  if (opts.simulate) return { handled: true, handoff, reply: reply || undefined, intent, by: handledBy };
  if (reply) await sendWhatsAppText(phone, reply.slice(0, 1000)).catch(() => {});
  await kvPut<Conversation>(CONV, { id: newId("cv_"), phone, name, incoming: text.slice(0, 1000), reply: reply || undefined, intent, handledBy, at: new Date().toISOString() });
  return { handled: true, handoff, reply: reply || undefined, intent, by: handledBy };
}

/** Product suggestions for WhatsApp (text + links, no cards). Only for clear shopping questions. */
async function whatsappPicks(text: string): Promise<{ text: string; hint: string } | null> {
  try {
    const b = await brainAnswer(text, {});
    if (!b || !["search", "collection_empty"].includes(b.intent)) return null;
    const lines = b.products.slice(0, 3).map((p) => `• ${p.name} – ₹${p.price}\nhttps://zuhihijabs.in/product/${p.slug}`);
    const more = b.links[0] ? `\n${b.links[0].href.startsWith("http") ? b.links[0].href : `https://zuhihijabs.in${b.links[0].href}`}` : "";
    const hint = b.products.length
      ? `Top suggestions for this message (only a shortlist, NOT the full list): ${b.products.slice(0, 3).map((p) => p.name).join("; ")}. If she asks what a collection has, how many there are, or if more are available, answer from the full catalogue above, not from this shortlist.`
      : "";
    return { text: `${b.reply}${lines.length ? `\n\n${lines.join("\n")}` : ""}${more}`, hint };
  } catch {
    return null;
  }
}

/**
 * Says a fixed English reply in the customer's own language and style: Tanglish if she wrote Tamil in
 * English letters, Tamil script if she wrote Tamil, English if English. Facts stay as they are.
 * Falls back to the English text when no AI is available.
 */
async function inHerLanguage(reply: string, herMessage: string): Promise<string> {
  if (!isOpenAiConfigured()) return reply;
  try {
    const out = await openaiChat(
      `Rewrite the shop's WhatsApp reply in exactly the same language and style as the customer's message: Tanglish (Tamil words in English letters) if she wrote Tanglish, Tamil script if she wrote Tamil, English if she wrote English. Keep every fact, number, order ID, price and link exactly as it is. Plain text only, no quotes. Return only the rewritten reply.`,
      [{ role: "user", content: `Customer's message: """${redact(herMessage)}"""\n\nShop's reply: """${reply}"""` }],
      { maxTokens: 300 }
    );
    return out?.trim() ? out.replace(/\*\*/g, "").trim() : reply;
  } catch {
    return reply;
  }
}

export const BOT_BRAND = BRAND;
