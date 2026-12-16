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
  { key: "name", label: "Customer first name", sample: "Ayesha" },
  { key: "order_id", label: "Order ID", sample: "ZH-1042" },
  { key: "amount", label: "Order total", sample: "₹1,099" },
  { key: "product", label: "First product in the order/cart", sample: "Mauve Premium Modal Hijab" },
  { key: "item_count", label: "Number of items", sample: "2" },
  { key: "coupon", label: "Coupon code set on the automation", sample: "ZUHI10" },
  { key: "tracking_link", label: "Order tracking link", sample: "https://zuhihijabs.in/account" },
  { key: "cart_link", label: "Link back to the bag", sample: "https://zuhihijabs.in/checkout" },
  { key: "shop_link", label: "Shop / new arrivals link", sample: "https://zuhihijabs.in/shop" },
  { key: "product_link", label: "Product page link", sample: "https://zuhihijabs.in/product/mauve-modal" },
  { key: "petals", label: "Zuhi Petals earned/credited", sample: "45" },
  { key: "balance", label: "Petals balance", sample: "320" },
  { key: "referral_code", label: "Her referral code", sample: "REF-AYESH482" },
  { key: "tier", label: "Loyalty tier", sample: "Rose" },
  { key: "account_link", label: "My Account link", sample: "https://zuhihijabs.in/account" },
  { key: "price", label: "Current price", sample: "₹499" },
  { key: "old_price", label: "Earlier price", sample: "₹549" },
  { key: "occasion", label: "Occasion (Ramadan, Eid …)", sample: "Eid al-Fitr" },
  { key: "shade_tip", label: "Personal shade tip (from Shade Mirror)", sample: "Berry and mauve tones flatter your cool undertone." },
  { key: "mirror_link", label: "Shade Mirror link", sample: "https://zuhihijabs.in/shade-mirror" },
  { key: "stylist_link", label: "Zuhi Stylist link", sample: "https://zuhihijabs.in/stylist" },
];
const SAMPLE: Record<string, string> = Object.fromEntries(VARIABLES.map((v) => [v.key, v.sample]));

const C = "wa_templates";
const now = () => new Date().toISOString();
const FOOTER_MKT = "Reply STOP to unsubscribe";

// Meta rejects bodies that start or end with a {{variable}}, so every default opens with words and ends with words.
export const DEFAULT_TEMPLATES: Omit<WaTemplate, "id" | "paramOrder" | "createdAt" | "updatedAt" | "status">[] = [
  { key: "order_confirmation", language: "en", category: "UTILITY", body: "Hi {{name}}, thank you for shopping with Zuhi Hijabs! Your order {{order_id}} of {{amount}} is confirmed. We will message you as soon as it ships.", buttonText: "View my order", buttonUrl: "https://zuhihijabs.in/account" },
  { key: "order_shipped", language: "en", category: "UTILITY", body: "Good news, {{name}}! Your Zuhi order {{order_id}} is on its way. Track it here: {{tracking_link}} and reply to this chat if you need any help." },
  { key: "review_request", language: "en", category: "MARKETING", body: "Hi {{name}}, how does your new {{product}} feel? Your review helps other sisters choose with confidence. It takes less than a minute.", footer: FOOTER_MKT, buttonText: "Write a review", buttonUrl: "https://zuhihijabs.in/shop" },
  { key: "style_nudge", language: "en", category: "MARKETING", body: "Hi {{name}}, new shades just landed that pair beautifully with your {{product}}. Use code {{coupon}} for a little extra off this week.", footer: FOOTER_MKT, buttonText: "See new arrivals", buttonUrl: "https://zuhihijabs.in/shop" },
  { key: "abandoned_cart", language: "en", category: "MARKETING", body: "Hi {{name}}, your {{product}} is still waiting in your Zuhi bag. Complete your order here: {{cart_link}} before your shade sells out.", footer: FOOTER_MKT },
  { key: "abandoned_cart_last_call", language: "en", category: "MARKETING", body: "Last call, {{name}}! Your bag is about to expire. Use code {{coupon}} at checkout here: {{cart_link}} and complete your order today.", footer: FOOTER_MKT },
  { key: "payment_recovery", language: "en", category: "UTILITY", body: "Hi {{name}}, your Zuhi order of {{amount}} is almost done, but the payment did not complete. Finish it here: {{cart_link}} and reply to this chat if you need any help." },
  { key: "winback_offer", language: "en", category: "MARKETING", body: "We miss you, {{name}}! Here is {{coupon}} for something special on your next Zuhi hijab. New prints and festive satins are waiting for you.", footer: FOOTER_MKT, buttonText: "Shop now", buttonUrl: "https://zuhihijabs.in/shop" },
  { key: "back_in_stock", language: "en", category: "MARKETING", body: "Good news, {{name}}! {{product}} is back in stock. Grab yours here: {{product_link}} as pieces go fast.", footer: FOOTER_MKT },
  { key: "petals_earned", language: "en", category: "UTILITY", body: "Hi {{name}}, you earned {{petals}} Zuhi Petals on your delivered order. Your balance is {{balance}} petals. See your rewards here: {{account_link}} anytime." },
  { key: "referral_reward", language: "en", category: "UTILITY", body: "Hi {{name}}, your friend just received her first Zuhi order with your code {{referral_code}}. We added {{petals}} petals to your account. New balance: {{balance}} petals." },
  { key: "birthday_reward", language: "en", category: "MARKETING", body: "Happy birthday, {{name}}! We added {{petals}} Zuhi Petals to your account as a little gift. Treat yourself to a new shade here: {{shop_link}} with our love.", footer: FOOTER_MKT },
  // ── Welcome series (signed up, not bought yet) ──
  { key: "welcome_new", language: "en", category: "MARKETING", body: "Assalamu alaikum {{name}}, welcome to the Zuhi family! Here is {{coupon}} for your first hijab. Not sure which shade suits you? Try our Shade Mirror: {{mirror_link}} in 10 seconds.", footer: FOOTER_MKT },
  { key: "welcome_style", language: "en", category: "MARKETING", body: "Hi {{name}}, our sisters' favourite hijabs are ready for you. Answer 4 quick taps and the Zuhi Stylist picks your perfect drape: {{stylist_link}} for you.", footer: FOOTER_MKT },
  { key: "welcome_last_call", language: "en", category: "MARKETING", body: "Hi {{name}}, your welcome code {{coupon}} is still waiting. Pick your first Zuhi hijab here: {{shop_link}} before it expires.", footer: FOOTER_MKT },
  // ── Browsing, wishlist and catalogue alerts ──
  { key: "browse_reminder", language: "en", category: "MARKETING", body: "Hi {{name}}, still thinking about the {{product}}? {{shade_tip}} Take another look here: {{product_link}} whenever you are ready.", footer: FOOTER_MKT },
  { key: "new_arrival", language: "en", category: "MARKETING", body: "New in, {{name}}! The {{product}} just landed in a fabric you love. See it first here: {{product_link}} before it sells out.", footer: FOOTER_MKT },
  { key: "price_drop", language: "en", category: "MARKETING", body: "Good news, {{name}}! The {{product}} on your wishlist is now {{price}} instead of {{old_price}}. Grab it here: {{product_link}} today.", footer: FOOTER_MKT },
  { key: "low_stock", language: "en", category: "MARKETING", body: "Hi {{name}}, only a few pieces of the {{product}} from your wishlist are left. Get yours here: {{product_link}} before it is gone.", footer: FOOTER_MKT },
  { key: "refresh_reminder", language: "en", category: "MARKETING", body: "Hi {{name}}, it has been a few months since your {{product}}. Ready for a fresh shade? Use code {{coupon}} here: {{shop_link}} this week.", footer: FOOTER_MKT },
  // ── Offers and Islamic occasions (sent as broadcasts) ──
  { key: "new_offer", language: "en", category: "MARKETING", body: "Hi {{name}}, a new Zuhi offer is live! Use code {{coupon}} on your next hijab here: {{shop_link}} while it lasts.", footer: FOOTER_MKT },
  { key: "occasion_campaign", language: "en", category: "MARKETING", body: "Hi {{name}}, {{occasion}} is almost here! Our festive edit of satins, chiffons and gift hampers is ready. {{shade_tip}} Shop here: {{shop_link}} with love.", footer: FOOTER_MKT },
];

/** Bodies shipped in earlier versions that Meta would reject (variable at the end/start). Migrated once if not yet approved. */
const LEGACY_BODIES: Record<string, string> = {
  order_shipped: "Good news, {{name}}! Your Zuhi order {{order_id}} is on its way. Track it here: {{tracking_link}}",
  style_nudge: "{{name}}, new shades just landed that pair beautifully with your {{product}}. Use code {{coupon}} for a little extra off this week.",
  abandoned_cart: "Hi {{name}}, your {{product}} is still waiting in your Zuhi bag. Complete your order before your shade sells out: {{cart_link}}",
  abandoned_cart_last_call: "Last call, {{name}}! Your bag is about to expire. Use code {{coupon}} at checkout and complete your order today: {{cart_link}}",
  back_in_stock: "Good news, {{name}}! {{product}} is back in stock. Pieces go fast, so grab yours here: {{product_link}}",
  petals_earned: "Hi {{name}}, you earned {{petals}} Zuhi Petals on your delivered order. Your balance is {{balance}} petals. See your rewards here: {{account_link}}",
  birthday_reward: "Happy birthday, {{name}}! We added {{petals}} Zuhi Petals to your account as a little gift. Treat yourself to a new shade: {{shop_link}}",
};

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
  // One-time fix for earlier default bodies Meta would reject; never touches an APPROVED or edited template
  for (const tpl of all) {
    const legacy = LEGACY_BODIES[tpl.key];
    const fresh = DEFAULT_TEMPLATES.find((d) => d.key === tpl.key && d.language === tpl.language);
    if (legacy && fresh && tpl.body === legacy && tpl.status !== "APPROVED") {
      Object.assign(tpl, { body: fresh.body, paramOrder: paramOrderOf(fresh.body), status: "DRAFT", metaId: undefined, rejectedReason: undefined, updatedAt: now() });
      await kvPut(C, tpl);
    }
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
