import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";
import { graph, isTemplateApiConfigured } from "./whatsapp";
import {
  DEFAULT_EMAIL_FOOTER, DEFAULT_FOOTER, SAMPLE, VARIABLES, checkTemplateText, paramOrderOf, renderText,
} from "./notify-template-core";

export { SAMPLE, VARIABLES, paramOrderOf };

/**
 * WhatsApp message templates, written in the admin panel with friendly {{variables}}.
 * On submit they are converted to Meta's positional {{1}}, {{2}}… format and sent for approval.
 */
export type TemplateCategory = "UTILITY" | "MARKETING";
export type TemplateStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "PAUSED" | "DISABLED";
export type TemplateChannel = "whatsapp" | "email";

export interface WaTemplate {
  id: string; // WhatsApp: key + "__" + language. Email: key + "__email__" + language
  key: string; // our name for the message (also the Meta template name unless metaName is set): lowercase, digits, underscores
  language: string; // "en" | "ta" | …
  /** Default "whatsapp". Email templates share the key of their WhatsApp twin. */
  channel?: TemplateChannel;
  /** Email subject (email templates only). */
  subject?: string;
  /** Name of the template as approved in Meta WhatsApp Manager, when it differs from `key`. Used when the Cloud API is live. */
  metaName?: string;
  category: TemplateCategory;
  body: string;
  footer?: string;
  buttonText?: string;
  buttonUrl?: string;
  status: TemplateStatus;
  rejectedReason?: string;
  metaId?: string;
  paramOrder: string[];
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
}

const C = "wa_templates";
const now = () => new Date().toISOString();
const FOOTER = DEFAULT_FOOTER;

type Seed = Omit<WaTemplate, "id" | "paramOrder" | "createdAt" | "updatedAt" | "status">;

// Meta rejects bodies that start or end with a {{variable}}, so every default opens with words and ends with words.
// No buttons by default: the store domain is not final yet (links are sent inside the text instead).
// Wording rules: warm and short; no health claims; no pressure ("only 2 left") unless real stock says so.
const D = (key: string, category: TemplateCategory, body: string): Seed => ({ key, language: "en", category, body, footer: FOOTER });

export const DEFAULT_TEMPLATES: Seed[] = [
  D("order_confirmation", "UTILITY", "Hi {{name}}, thank you for ordering from {{store_name}}. Your order {{order_id}} of {{total}} is confirmed. Track it here: {{tracking_link}} and we will message you when it ships."),
  D("order_packed", "UTILITY", "Hi {{name}}, your {{store_name}} order {{order_id}} is packed and getting ready to ship. We will send the tracking details as soon as it is on its way."),
  D("order_shipped", "UTILITY", "Good news, {{name}}! Your {{store_name}} order {{order_id}} is on its way with {{courier}}, tracking number {{tracking_id}}. Follow it here: {{tracking_link}} and reply to this chat if you need any help."),
  D("order_delivered", "UTILITY", "Hi {{name}}, your {{store_name}} order {{order_id}} has been delivered. We hope you enjoy it. If anything is not right, reply to this chat and we will help."),
  D("review_request", "MARKETING", "Hi {{name}}, we hope you are enjoying your {{product}} from {{store_name}}. If you have a minute, a short review here helps other customers: {{product_link}} Thank you for supporting a small business."),
  D("abandoned_cart", "MARKETING", "Hi {{name}}, you left {{product}} in your cart at {{store_name}}. You can finish your order here: {{cart_link}} and reply to this chat if you have any questions."),
  D("abandoned_cart_24h", "MARKETING", "Hi {{name}}, a gentle reminder that {{product}} is still in your cart at {{store_name}}. Finish your order here: {{cart_link}} or reply to this chat if you would like help choosing."),
  D("abandoned_cart_24h_coupon", "MARKETING", "Hi {{name}}, {{product}} is still in your cart at {{store_name}}. Use code {{coupon_code}} at checkout: {{cart_link}} and reply to this chat if you have any questions."),
  D("payment_recovery", "UTILITY", "Hi {{name}}, your {{store_name}} order of {{total}} is almost done, but the payment did not complete. Finish it here: {{cart_link}} or reply to this chat for help."),
  D("signup_nudge_1d", "MARKETING", "Hi {{name}}, thank you for creating an account at {{store_name}}. Whenever you are ready, you can browse our honey here: {{shop_link}} and reply to this chat if you would like help choosing."),
  D("signup_nudge_5d", "MARKETING", "Hi {{name}}, a quick hello from {{store_name}}. Your account is ready and our honey is here when you are: {{shop_link}} Reply to this chat if you have any questions."),
  D("browse_followup", "MARKETING", "Hi {{name}}, you were looking at {{product}} at {{store_name}}. If you would like another look, it is here: {{product_link}} and we are happy to answer any questions in this chat."),
  D("refill_reminder", "MARKETING", "Hi {{name}}, your {{product}} ({{size}}) from {{store_name}} may be running low by now. Reorder the same items in one tap: {{reorder_link}} or reply to this chat to change anything."),
  D("winback_offer", "MARKETING", "Hi {{name}}, it has been a while since your last order from {{store_name}}. If you need a refill, you can order here: {{shop_link}} and we would love to have you back."),
  D("back_in_stock", "MARKETING", "Good news, {{name}}! {{product}} is back in stock at {{store_name}}. You can order here: {{product_link}} and reply to this chat if you need help."),
  D("welcome_new", "MARKETING", "Hi {{name}}, welcome to {{store_name}}. You can browse our honey here: {{shop_link}} and message us on this chat for any questions."),
  D("price_drop", "MARKETING", "Good news, {{name}}! The {{product}} on your wishlist is now {{price}} instead of {{old_price}}. See it here: {{product_link}} and reply to this chat for any help."),
  D("new_offer", "MARKETING", "Hi {{name}}, a new offer is live at {{store_name}}. Use code {{coupon}} on your next order here: {{shop_link}} and reply to this chat for any help."),
];

const EF = DEFAULT_EMAIL_FOOTER;
const E = (key: string, category: TemplateCategory, subject: string, body: string): Seed => ({ key, language: "en", channel: "email", category, subject, body, footer: EF });

/** Email versions of the flows (same key as the WhatsApp message). Plain paragraphs: blank line = new paragraph. */
export const DEFAULT_EMAIL_TEMPLATES: Seed[] = [
  E("order_confirmation", "UTILITY", "Your {{store_name}} order {{order_id}} is confirmed", "Hi {{name}},\n\nThank you for ordering from {{store_name}}. Your order {{order_id}} of {{total}} is confirmed.\n\nYou can follow it any time here:\n{{tracking_link}}\n\nWe will let you know when it ships. Questions? Message us on WhatsApp: {{whatsapp_link}}"),
  E("order_packed", "UTILITY", "Your order {{order_id}} is packed", "Hi {{name}},\n\nYour {{store_name}} order {{order_id}} is packed and getting ready to ship. We will send the tracking details as soon as it is on its way.\n\nQuestions? Message us on WhatsApp: {{whatsapp_link}}"),
  E("order_shipped", "UTILITY", "Your order {{order_id}} is on its way", "Hi {{name}},\n\nYour {{store_name}} order {{order_id}} is on its way with {{courier}}. Tracking number: {{tracking_id}}.\n\nFollow it here:\n{{tracking_link}}\n\nNeed help? Message us on WhatsApp: {{whatsapp_link}}"),
  E("order_delivered", "UTILITY", "Your order {{order_id}} has been delivered", "Hi {{name}},\n\nYour {{store_name}} order {{order_id}} has been delivered. We hope you enjoy it.\n\nIf anything is not right, message us on WhatsApp and we will help: {{whatsapp_link}}"),
  E("review_request", "MARKETING", "How is your {{product}}?", "Hi {{name}},\n\nWe hope you are enjoying your {{product}} from {{store_name}}. If you have a minute, a short review helps other customers choose:\n{{product_link}}\n\nThank you for supporting a small business."),
  E("abandoned_cart", "MARKETING", "You left something in your cart", "Hi {{name}},\n\nYou left {{product}} in your cart at {{store_name}}. You can finish your order here:\n{{cart_link}}\n\nQuestions? Message us on WhatsApp: {{whatsapp_link}}"),
  E("abandoned_cart_24h", "MARKETING", "Your cart is still waiting", "Hi {{name}},\n\nA gentle reminder that {{product}} is still in your cart at {{store_name}}.\n\nFinish your order here:\n{{cart_link}}\n\nWould you like help choosing? Message us on WhatsApp: {{whatsapp_link}}"),
  E("abandoned_cart_24h_coupon", "MARKETING", "Your cart and a code to use", "Hi {{name}},\n\n{{product}} is still in your cart at {{store_name}}. Use code {{coupon_code}} at checkout:\n{{cart_link}}\n\nQuestions? Message us on WhatsApp: {{whatsapp_link}}"),
  E("payment_recovery", "UTILITY", "Your payment did not complete", "Hi {{name}},\n\nYour {{store_name}} order of {{total}} is almost done, but the payment did not complete. You can finish it here:\n{{cart_link}}\n\nNeed help? Message us on WhatsApp: {{whatsapp_link}}"),
  E("signup_nudge_1d", "MARKETING", "Welcome to {{store_name}}", "Hi {{name}},\n\nThank you for creating an account at {{store_name}}. Whenever you are ready, you can browse our honey here:\n{{shop_link}}\n\nWould you like help choosing? Message us on WhatsApp: {{whatsapp_link}}"),
  E("signup_nudge_5d", "MARKETING", "A quick hello from {{store_name}}", "Hi {{name}},\n\nYour account is ready and our honey is here when you are:\n{{shop_link}}\n\nQuestions? Message us on WhatsApp: {{whatsapp_link}}"),
  E("browse_followup", "MARKETING", "Still thinking about {{product}}?", "Hi {{name}},\n\nYou were looking at {{product}} at {{store_name}}. If you would like another look, it is here:\n{{product_link}}\n\nHappy to answer any questions on WhatsApp: {{whatsapp_link}}"),
  E("refill_reminder", "MARKETING", "Time for a refill?", "Hi {{name}},\n\nYour {{product}} ({{size}}) from {{store_name}} may be running low by now. Reorder the same items in one tap:\n{{reorder_link}}\n\nWant to change anything? Message us on WhatsApp: {{whatsapp_link}}"),
  E("winback_offer", "MARKETING", "We miss you at {{store_name}}", "Hi {{name}},\n\nIt has been a while since your last order from {{store_name}}. If you need a refill, you can order here:\n{{shop_link}}\n\nWe would love to have you back."),
  E("back_in_stock", "MARKETING", "{{product}} is back in stock", "Hi {{name}},\n\nGood news: {{product}} is back in stock at {{store_name}}. You can order here:\n{{product_link}}\n\nQuestions? Message us on WhatsApp: {{whatsapp_link}}"),
];

export const templateId = (key: string, language = "en", channel: TemplateChannel = "whatsapp") =>
  channel === "email" ? `${key}__email__${language}` : `${key}__${language}`;
const idOfSeed = (d: Seed) => templateId(d.key, d.language, d.channel || "whatsapp");
const ALL_SEEDS = [...DEFAULT_TEMPLATES, ...DEFAULT_EMAIL_TEMPLATES];
const channelOf = (t: Pick<WaTemplate, "channel">): TemplateChannel => (t.channel === "email" ? "email" : "whatsapp");

export function validateTemplate(t: Partial<WaTemplate>): string | null {
  if (!t.key || !/^[a-z0-9_]{3,60}$/.test(t.key)) return "Name must be 3–60 characters: lowercase letters, numbers and underscores.";
  const channel = t.channel === "email" ? "email" : "whatsapp";
  const text = checkTemplateText({ body: t.body, subject: t.subject, footer: t.footer, channel, language: t.language, metaName: t.metaName });
  if (text) return text;
  if (t.buttonText && !/^https:\/\//.test(t.buttonUrl || "")) return "A button needs an https:// link.";
  return null;
}

export function previewText(body: string, vars: Record<string, string> = SAMPLE): string {
  return renderText(body, vars);
}

/** Every stored template, both channels (seeds the defaults on first use). */
export async function listAllTemplates(): Promise<WaTemplate[]> {
  const all = await kvList<WaTemplate>(C);
  // Seed each default template once (new defaults appear after upgrades; deleted ones stay deleted)
  const seededMeta = (await kvGet<any>("wa_meta", "seeded_templates")) || { id: "seeded_templates", ids: [] as string[] };
  const missing = ALL_SEEDS.filter((d) => !seededMeta.ids.includes(idOfSeed(d)) && !all.some((t) => t.id === idOfSeed(d)));
  const unseen = ALL_SEEDS.some((d) => !seededMeta.ids.includes(idOfSeed(d)));
  if (missing.length || unseen) {
    for (const d of missing) {
      const s: WaTemplate = { ...d, id: idOfSeed(d), paramOrder: paramOrderOf(d.body), status: "DRAFT", createdAt: now(), updatedAt: now() };
      await kvPut(C, s);
      all.push(s);
    }
    await kvPut("wa_meta", { ...seededMeta, ids: ALL_SEEDS.map(idOfSeed) });
  }
  return all.sort((a, b) => a.key.localeCompare(b.key) || channelOf(a).localeCompare(channelOf(b)) || a.language.localeCompare(b.language));
}

/** WhatsApp templates only (what the WhatsApp page and broadcasts use). */
export async function listTemplates(): Promise<WaTemplate[]> {
  return (await listAllTemplates()).filter((t) => channelOf(t) === "whatsapp");
}

export async function getTemplate(key: string, language = "en", channel: TemplateChannel = "whatsapp"): Promise<WaTemplate | null> {
  const id = templateId(key, language, channel);
  return (await kvGet<WaTemplate>(C, id)) || (await listAllTemplates()).find((t) => t.id === id) || null; // seeds defaults on a fresh store
}

/**
 * The template to send: the customer's language if it has been written, else English.
 * (An empty Tamil slot means "not written yet", so the English message goes out.)
 */
export async function resolveTemplate(key: string, language = "en", channel: TemplateChannel = "whatsapp"): Promise<WaTemplate | null> {
  const wanted = await getTemplate(key, language, channel);
  if (wanted && wanted.body.trim()) return wanted;
  if (language !== "en") {
    const en = await getTemplate(key, "en", channel);
    if (en && en.body.trim()) return en;
  }
  return null;
}

export async function saveTemplate(input: Partial<WaTemplate>): Promise<WaTemplate> {
  const channel: TemplateChannel = input.channel === "email" ? "email" : "whatsapp";
  const language = (input.language || "en").trim().toLowerCase().slice(0, 8) || "en";
  const footerIn = input.footer?.trim() || (String(input.body || "").trim() ? (channel === "email" ? EF : FOOTER) : "");
  const candidate = { ...input, channel, language, footer: footerIn || undefined };
  const err = validateTemplate(candidate);
  if (err) throw new Error(err);
  if (input.category === "UTILITY") {
    // Whether a message is promotional is decided by the FLOW using it, never by this label: a promotional flow
    // cannot use a template marked as an order update (it would dodge quiet hours and frequency limits).
    const { listRules } = await import("./automations");
    const promo = (await listRules()).find((r) => r.templateKey === input.key && r.kind !== "transactional");
    if (promo) throw new Error(`“${promo.name}” is a promotional flow, so this message must stay “Marketing”.`);
  }
  const id = templateId(input.key!, language, channel);
  const existing = await kvGet<WaTemplate>(C, id);
  const body = String(input.body || "").trim();
  const contentChanged =
    !existing || existing.body !== body || existing.footer !== candidate.footer || existing.buttonText !== input.buttonText || existing.buttonUrl !== input.buttonUrl || existing.category !== input.category || existing.metaName !== (input.metaName?.trim() || undefined);
  const t: WaTemplate = {
    ...(existing || ({ createdAt: now(), status: "DRAFT" } as any)),
    id,
    key: input.key!,
    language,
    channel,
    category: input.category === "UTILITY" ? "UTILITY" : "MARKETING",
    subject: channel === "email" ? String(input.subject || "").trim() : undefined,
    metaName: channel === "whatsapp" ? input.metaName?.trim() || undefined : undefined,
    body,
    footer: candidate.footer,
    buttonText: input.buttonText?.trim() || undefined,
    buttonUrl: input.buttonText ? input.buttonUrl?.trim() : undefined,
    paramOrder: paramOrderOf(body),
    updatedAt: now(),
  };
  // Any wording change needs Meta to approve it again (WhatsApp only)
  if (contentChanged && existing && channel === "whatsapp") {
    t.status = "DRAFT";
    t.rejectedReason = undefined;
  }
  return kvPut(C, t);
}

export async function deleteTemplate(id: string): Promise<boolean> {
  const t = await kvGet<WaTemplate>(C, id);
  if (t?.metaId && isTemplateApiConfigured()) {
    await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates?name=${encodeURIComponent(t.metaName || t.key)}`, { method: "DELETE" });
  }
  return kvDelete(C, id);
}

function toMetaComponents(t: WaTemplate) {
  let n = 0;
  const map: Record<string, number> = {};
  const text = t.body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k) => `{{${(map[k] ??= ++n)}}}`);
  const comps: any[] = [{ type: "BODY", text, ...(n ? { example: { body_text: [t.paramOrder.map((k) => SAMPLE[k])] } } : {}) }];
  if (t.footer) comps.push({ type: "FOOTER", text: t.footer.slice(0, 60) });
  if (t.buttonText && t.buttonUrl) comps.push({ type: "BUTTONS", buttons: [{ type: "URL", text: t.buttonText.slice(0, 25), url: t.buttonUrl }] });
  return comps;
}

/** Sends the template to Meta for approval (create, or edit if it was submitted before). */
export async function submitTemplate(id: string): Promise<WaTemplate> {
  const t = await kvGet<WaTemplate>(C, id);
  if (!t) throw new Error("Template not found.");
  if (channelOf(t) === "email") throw new Error("Email messages do not need Meta approval.");
  if (!t.body.trim()) throw new Error("Write the message first.");
  if (!isTemplateApiConfigured()) throw new Error("Add WHATSAPP_TOKEN and WHATSAPP_WABA_ID to the server environment to submit templates.");
  const components = toMetaComponents(t);
  const r = t.metaId
    ? await graph(t.metaId, { method: "POST", body: { components, category: t.category } })
    : await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates`, {
        method: "POST",
        body: { name: t.metaName || t.key, language: t.language, category: t.category, components },
      });
  if (!r.ok) {
    t.status = "REJECTED";
    t.rejectedReason = r.error;
  } else {
    t.metaId = r.data?.id || t.metaId;
    t.status = (r.data?.status as TemplateStatus) || "PENDING";
    t.rejectedReason = undefined;
    t.submittedAt = now();
  }
  t.updatedAt = now();
  return kvPut(C, t);
}

/** Pulls the latest approval status of every template from Meta. */
export async function syncTemplates(): Promise<{ updated: number }> {
  if (!isTemplateApiConfigured()) throw new Error("Add WHATSAPP_TOKEN and WHATSAPP_WABA_ID to sync templates.");
  const r = await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates?fields=id,name,status,language,category,rejected_reason&limit=250`);
  if (!r.ok) throw new Error(r.error);
  let updated = 0;
  const mine = await listTemplates();
  for (const m of r.data?.data || []) {
    const t = mine.find((x) => (x.metaName || x.key) === m.name && x.language === m.language);
    if (!t) continue;
    t.metaId = m.id;
    t.status = (m.status as TemplateStatus) || t.status;
    t.rejectedReason = m.rejected_reason && m.rejected_reason !== "NONE" ? m.rejected_reason : undefined;
    t.updatedAt = now();
    await kvPut(C, t);
    updated++;
  }
  return { updated };
}
