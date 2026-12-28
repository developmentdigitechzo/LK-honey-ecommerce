/**
 * Pure (no server imports) helpers for message templates, shared by the engine and the admin screens:
 * the list of {{variables}}, validation, live preview and character counts.
 */
export interface VarDef {
  key: string;
  label: string;
  /** Example shown in the live preview only. Never sent to a customer. */
  sample: string;
}

export const VARIABLES: VarDef[] = [
  { key: "name", label: "Customer first name", sample: "Priya" },
  { key: "product", label: "Product (first item in the order or cart)", sample: "Eucalyptus Honey" },
  { key: "size", label: "Pack size", sample: "500 g" },
  { key: "order_id", label: "Order number", sample: "LK-1001" },
  { key: "total", label: "Order or cart total", sample: "₹750" },
  { key: "tracking_link", label: "Link to track the order", sample: "https://example.com/track-order?order=LK-1001" },
  { key: "tracking_id", label: "Courier tracking number", sample: "ST123456789" },
  { key: "courier", label: "Courier name", sample: "ST Courier" },
  { key: "reorder_link", label: "One-tap reorder link", sample: "https://example.com/cart?reorder=LK-1001" },
  { key: "cart_link", label: "Link back to the cart", sample: "https://example.com/cart" },
  { key: "coupon_code", label: "Coupon code chosen on the flow", sample: "YOURCODE" },
  { key: "store_name", label: "Store name", sample: "LK Honey Products" },
  { key: "whatsapp_link", label: "Click-to-chat link to the store", sample: "https://wa.me/910000000000" },
  { key: "shop_link", label: "Shop link", sample: "https://example.com/shop" },
  { key: "product_link", label: "Product page link", sample: "https://example.com/product/eucalyptus-honey" },
  { key: "account_link", label: "My Account link", sample: "https://example.com/account" },
  { key: "store_phone", label: "Store phone / WhatsApp", sample: "+91 00000 00000" },
  { key: "item_count", label: "Number of items", sample: "2" },
  // older names kept so earlier templates keep working
  { key: "amount", label: "Order total (older name for total)", sample: "₹750" },
  { key: "coupon", label: "Coupon code (older name for coupon_code)", sample: "YOURCODE" },
  { key: "price", label: "Current price (price-drop alerts)", sample: "₹700" },
  { key: "old_price", label: "Earlier price (price-drop alerts)", sample: "₹750" },
];

/** Variables offered first in the editor (the rest are older names or special alerts). */
export const MAIN_VARIABLES = ["name", "product", "size", "order_id", "total", "tracking_link", "reorder_link", "cart_link", "coupon_code", "store_name", "whatsapp_link"];

export const SAMPLE: Record<string, string> = Object.fromEntries(VARIABLES.map((v) => [v.key, v.sample]));

export const WA_BODY_MAX = 1024;
export const EMAIL_BODY_MAX = 4000;
export const SMS_SEGMENT = 160;
export const DEFAULT_FOOTER = "Reply STOP to unsubscribe";
export const DEFAULT_EMAIL_FOOTER = "To stop these messages, send STOP on WhatsApp to {{store_phone}}.";

const TOKEN = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** Ordered list of known variables used in a body (first appearance wins). */
export function paramOrderOf(body: string): string[] {
  const out: string[] = [];
  for (const m of String(body || "").matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** Every {{token}} in the text that is not a known variable (also catches {{Name}} and {{ na-me }}). */
export function unknownVariables(...texts: (string | undefined)[]): string[] {
  const bad: string[] = [];
  for (const t of texts) {
    for (const m of String(t || "").matchAll(TOKEN)) {
      if (!SAMPLE[m[1]] && !bad.includes(m[1])) bad.push(m[1]);
    }
  }
  return bad;
}

/** Replaces {{variables}}; unknown ones are left visible so a mistake is obvious. */
export function renderText(text: string, vars: Record<string, string> = SAMPLE): string {
  return String(text || "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, k) => {
    const v = vars[k] ?? (k in SAMPLE ? SAMPLE[k] : undefined);
    return v === undefined ? whole : v;
  });
}

/** Characters as a person counts them (emoji = 1) once the variables are filled in with sample data. */
export function countChars(text: string, vars: Record<string, string> = SAMPLE): { raw: number; rendered: number } {
  const len = (s: string) => Array.from(s).length;
  return { raw: len(text), rendered: len(renderText(text, vars)) };
}

/** True when the text tells customers how to stop (contains the word STOP). */
export const hasOptOut = (text?: string) => /\bstop\b/i.test(String(text || ""));

/** Variable, length and opt-out checks that do not need the database. Returns an error message or null. */
export function checkTemplateText(t: { body?: string; subject?: string; footer?: string; channel?: "whatsapp" | "email"; language?: string; metaName?: string }): string | null {
  const channel = t.channel || "whatsapp";
  const body = String(t.body || "");
  const lang = t.language || "en";
  if (!body.trim()) return lang === "en" ? "Write the message first." : null; // an empty non-English slot means "use English"
  if (body.trim().length < 10) return "Message is too short.";
  const max = channel === "email" ? EMAIL_BODY_MAX : WA_BODY_MAX;
  if (body.length > max) return `Message must be ${max} characters or less (it is ${body.length}).`;
  const unknown = unknownVariables(body, t.subject, t.footer);
  if (unknown.length) return `Unknown variable(s): ${unknown.map((u) => `{{${u}}}`).join(", ")}. Use the variable list.`;
  if (channel === "email" && !String(t.subject || "").trim()) return "Add an email subject.";
  if (channel === "email" && String(t.subject || "").length > 150) return "Subject must be 150 characters or less.";
  if (channel === "whatsapp" && /^\s*\{\{|\}\}\s*$/.test(body)) return "WhatsApp does not allow a variable at the very start or end of the message. Add a word before or after it.";
  if (t.footer && !hasOptOut(t.footer)) return "The footer must tell customers how to opt out (include the word STOP).";
  if (channel === "whatsapp" && t.footer && t.footer.length > 60) return "The footer must be 60 characters or less.";
  if (t.metaName && !/^[a-z0-9_]{1,200}$/.test(t.metaName)) return "Meta template name: lowercase letters, numbers and underscores only.";
  if (t.metaName && t.channel !== "email" && !hasOptOut(t.footer || "")) return "A message with a Meta template name needs the STOP line in its footer, and the template approved in Meta must carry the same footer.";
  return null;
}
