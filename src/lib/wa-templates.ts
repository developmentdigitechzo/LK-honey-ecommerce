import { kvDelete, kvGet, kvList, kvPut } from "./kv-store";
import { graph, isTemplateApiConfigured } from "./whatsapp";

/**
 * WhatsApp message templates, written in the admin panel with friendly {{variables}}.
 * On submit they are converted to Meta's positional {{1}}, {{2}}… format and sent for approval.
 */
export type TemplateCategory = "UTILITY" | "MARKETING";
export type TemplateStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "PAUSED" | "DISABLED";

export interface WaTemplate {
  id: string; // = key + "__" + language
  key: string; // Meta template name: lowercase, digits, underscores
  language: string; // "en" | "ta" | …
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

export const VARIABLES: { key: string; label: string; sample: string }[] = [
  { key: "name", label: "Customer first name", sample: "Priya" },
  { key: "order_id", label: "Order ID", sample: "LK-1001" },
  { key: "amount", label: "Order total", sample: "₹1,499" },
  { key: "product", label: "First product in the order/cart", sample: "Wild Forest Honey 500 g" },
  { key: "item_count", label: "Number of items", sample: "2" },
  { key: "coupon", label: "Coupon code set on the automation", sample: "SAMPLE10" },
  { key: "tracking_link", label: "Order tracking link", sample: "https://example.com/track-order" },
  { key: "cart_link", label: "Link back to the cart", sample: "https://example.com/checkout" },
  { key: "shop_link", label: "Shop link", sample: "https://example.com/shop" },
  { key: "product_link", label: "Product page link", sample: "https://example.com/product/wild-forest-honey" },
  { key: "account_link", label: "My Account link", sample: "https://example.com/account" },
  { key: "price", label: "Current price", sample: "₹750" },
  { key: "old_price", label: "Earlier price", sample: "₹850" },
  { key: "store_name", label: "Store name", sample: "LK Honey Products" },
  { key: "store_phone", label: "Store phone / WhatsApp", sample: "+91 90806 29743" },
];
const SAMPLE: Record<string, string> = Object.fromEntries(VARIABLES.map((v) => [v.key, v.sample]));

const C = "wa_templates";
const now = () => new Date().toISOString();
const FOOTER_MKT = "Reply STOP to unsubscribe";

// Meta rejects bodies that start or end with a {{variable}}, so every default opens with words and ends with words.
// No buttons by default: the store domain is not final yet (links are sent inside the text instead).
export const DEFAULT_TEMPLATES: Omit<WaTemplate, "id" | "paramOrder" | "createdAt" | "updatedAt" | "status">[] = [
  { key: "order_confirmation", language: "en", category: "UTILITY", body: "Hi {{name}}, thank you for ordering from {{store_name}}. Your order {{order_id}} of {{amount}} is confirmed. Track it here: {{tracking_link}} and we will message you when it ships." },
  { key: "order_shipped", language: "en", category: "UTILITY", body: "Good news, {{name}}! Your {{store_name}} order {{order_id}} is on its way. Track it here: {{tracking_link}} and reply to this chat if you need any help." },
  { key: "order_delivered", language: "en", category: "UTILITY", body: "Hi {{name}}, your {{store_name}} order {{order_id}} has been delivered. If anything is not right, reply to this chat and we will help." },
  { key: "review_request", language: "en", category: "MARKETING", body: "Hi {{name}}, how are you enjoying your {{product}}? A short review on {{product_link}} helps other customers choose. Thank you for supporting {{store_name}}.", footer: FOOTER_MKT },
  { key: "abandoned_cart", language: "en", category: "MARKETING", body: "Hi {{name}}, your {{product}} is still in your cart at {{store_name}}. Complete your order here: {{cart_link}} whenever you are ready.", footer: FOOTER_MKT },
  { key: "payment_recovery", language: "en", category: "UTILITY", body: "Hi {{name}}, your {{store_name}} order of {{amount}} is almost done, but the payment did not complete. Finish it here: {{cart_link}} or reply to this chat for help." },
  { key: "winback_offer", language: "en", category: "MARKETING", body: "Hi {{name}}, it has been a while since your last order from {{store_name}}. Our honey is waiting for you here: {{shop_link}} whenever you need a refill.", footer: FOOTER_MKT },
  { key: "back_in_stock", language: "en", category: "MARKETING", body: "Good news, {{name}}! {{product}} is back in stock at {{store_name}}. Order here: {{product_link}} while stock lasts.", footer: FOOTER_MKT },
  { key: "welcome_new", language: "en", category: "MARKETING", body: "Hi {{name}}, welcome to {{store_name}}. Browse our honey here: {{shop_link}} and message us on this number for any questions.", footer: FOOTER_MKT },
  { key: "price_drop", language: "en", category: "MARKETING", body: "Good news, {{name}}! The {{product}} on your wishlist is now {{price}} instead of {{old_price}}. Order here: {{product_link}} today.", footer: FOOTER_MKT },
  { key: "new_offer", language: "en", category: "MARKETING", body: "Hi {{name}}, a new offer is live at {{store_name}}. Use code {{coupon}} on your next order here: {{shop_link}} while it lasts.", footer: FOOTER_MKT },
];

/** Ordered list of variables used in a body (first appearance wins). */
export function paramOrderOf(body: string): string[] {
  const out: string[] = [];
  for (const m of body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

export function validateTemplate(t: Partial<WaTemplate>): string | null {
  if (!t.key || !/^[a-z0-9_]{3,60}$/.test(t.key)) return "Name must be 3–60 characters: lowercase letters, numbers and underscores.";
  if (!t.body || t.body.trim().length < 10) return "Message body is too short.";
  if (t.body.length > 1024) return "Message body must be 1024 characters or less.";
  const unknown = paramOrderOf(t.body).filter((k) => !SAMPLE[k]);
  if (unknown.length) return `Unknown variable(s): ${unknown.map((u) => `{{${u}}}`).join(", ")}`;
  if (/^\s*\{\{|\}\}\s*$/.test(t.body)) return "Meta does not allow a variable at the very start or end of the message.";
  if (t.buttonText && !/^https:\/\//.test(t.buttonUrl || "")) return "A button needs an https:// link.";
  return null;
}

export function previewText(body: string, vars: Record<string, string> = SAMPLE): string {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k) => vars[k] ?? SAMPLE[k] ?? `{{${k}}}`);
}

export async function listTemplates(): Promise<WaTemplate[]> {
  let all = await kvList<WaTemplate>(C);
  // Seed each default template once (new defaults appear after upgrades; deleted ones stay deleted)
  const seededMeta = (await kvGet<any>("wa_meta", "seeded_templates")) || { id: "seeded_templates", ids: [] as string[] };
  const missing = DEFAULT_TEMPLATES.filter((d) => !seededMeta.ids.includes(`${d.key}__${d.language}`) && !all.some((t) => t.id === `${d.key}__${d.language}`));
  if (missing.length || seededMeta.ids.length < DEFAULT_TEMPLATES.length) {
    for (const d of missing) {
      const s = { ...d, id: `${d.key}__${d.language}`, paramOrder: paramOrderOf(d.body), status: "DRAFT" as const, createdAt: now(), updatedAt: now() };
      await kvPut(C, s);
      all.push(s);
    }
    await kvPut("wa_meta", { ...seededMeta, ids: DEFAULT_TEMPLATES.map((d) => `${d.key}__${d.language}`) });
  }
  return all.sort((a, b) => a.key.localeCompare(b.key));
}

export async function getTemplate(key: string, language = "en"): Promise<WaTemplate | null> {
  const id = `${key}__${language}`;
  return (await kvGet<WaTemplate>(C, id)) || (await listTemplates()).find((t) => t.id === id) || null; // seeds defaults on a fresh store
}

export async function saveTemplate(input: Partial<WaTemplate>): Promise<WaTemplate> {
  const err = validateTemplate(input);
  if (err) throw new Error(err);
  const id = `${input.key}__${input.language || "en"}`;
  const existing = await kvGet<WaTemplate>(C, id);
  const contentChanged =
    !existing || existing.body !== input.body || existing.footer !== input.footer || existing.buttonText !== input.buttonText || existing.buttonUrl !== input.buttonUrl || existing.category !== input.category;
  const t: WaTemplate = {
    ...(existing || ({ createdAt: now(), status: "DRAFT" } as any)),
    id,
    key: input.key!,
    language: input.language || "en",
    category: input.category === "UTILITY" ? "UTILITY" : "MARKETING",
    body: input.body!.trim(),
    footer: input.footer?.trim() || undefined,
    buttonText: input.buttonText?.trim() || undefined,
    buttonUrl: input.buttonText ? input.buttonUrl?.trim() : undefined,
    paramOrder: paramOrderOf(input.body!),
    updatedAt: now(),
  };
  // Any wording change needs Meta to approve it again
  if (contentChanged && existing) {
    t.status = "DRAFT";
    t.rejectedReason = undefined;
  }
  return kvPut(C, t);
}

export async function deleteTemplate(id: string): Promise<boolean> {
  const t = await kvGet<WaTemplate>(C, id);
  if (t?.metaId && isTemplateApiConfigured()) {
    await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates?name=${encodeURIComponent(t.key)}`, { method: "DELETE" });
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
  if (!isTemplateApiConfigured()) throw new Error("Add WHATSAPP_TOKEN and WHATSAPP_WABA_ID to the server environment to submit templates.");
  const components = toMetaComponents(t);
  const r = t.metaId
    ? await graph(t.metaId, { method: "POST", body: { components, category: t.category } })
    : await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates`, {
        method: "POST",
        body: { name: t.key, language: t.language, category: t.category, components },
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
  for (const m of r.data?.data || []) {
    const t = await kvGet<WaTemplate>(C, `${m.name}__${m.language}`);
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
