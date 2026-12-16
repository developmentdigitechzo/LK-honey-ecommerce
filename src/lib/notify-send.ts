import { BRAND, whatsappLink } from "@/config/brand";
import { DEFAULT_FOOTER, hasOptOut, renderText } from "./notify-template-core";
import { resolveTemplate, type WaTemplate } from "./wa-templates";
import { isDigitechzo, isDryRun, isWhatsAppConfigured, sendWhatsAppTemplate, sendWhatsAppText, type SendResult } from "./whatsapp";
import { sendMail } from "./mailer";
import { getStoreSettingsFromDb } from "./store-settings";
import { emailShell, esc } from "./email-layout";

/**
 * Channel plumbing for the automations: render a template into the final message, then either send it for real
 * (WhatsApp Business API / SMTP) or SIMULATE it when the keys are not there yet. A simulated message is stored
 * with its full text and a wa.me link, so the owner can send it by hand today.
 */
export type Channel = "whatsapp" | "email";

export interface Rendered {
  text: string; // WhatsApp message, or the plain-text version of the email
  subject?: string;
  html?: string; // email only
  unsubscribeUrl?: string; // email only: personal one-click link (also sent as List-Unsubscribe)
}

/** True when messages will really go out through the WhatsApp provider. */
export function whatsappLive(): boolean {
  return isWhatsAppConfigured() && !isDryRun();
}

/** True when an SMTP account is available (environment first, then Admin > Settings), same order as mailer.ts. */
export async function emailLive(): Promise<boolean> {
  try {
    const s = await getStoreSettingsFromDb();
    const host = process.env.SMTP_HOST || s.smtpHost || "smtp.gmail.com";
    const user = process.env.SMTP_USER || s.smtpUser;
    const pass = process.env.SMTP_PASS || s.smtpPass;
    return !!(host && user && pass);
  } catch {
    return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  }
}

/** Click-to-chat link with the message ready to send. `phone` is E.164 without "+". */
export function waMeLink(phone: string, text: string): string {
  return `https://wa.me/${String(phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/**
 * Fills the aliases: older templates use {{amount}} and {{coupon}}, newer ones {{total}} and {{coupon_code}}.
 * A coupon of "-" (the Meta-safe placeholder) counts as "no coupon".
 */
export function resolveVars(vars: Record<string, string>): Record<string, string> {
  const v = { ...vars };
  const real = (x?: string) => (x && x.trim() && x.trim() !== "-" ? x : "");
  const code = real(v.coupon_code) || real(v.coupon);
  v.coupon_code = code || "-";
  v.coupon = code || "-";
  const total = real(v.total) || real(v.amount);
  v.total = total || "your order";
  v.amount = v.total;
  return v;
}

/** True when the message mentions {{coupon_code}} / {{coupon}} but no real code is available. */
export function missingCoupon(tpl: Pick<WaTemplate, "body" | "subject" | "footer">, vars: Record<string, string>): boolean {
  const uses = /\{\{\s*(coupon_code|coupon)\s*\}\}/.test(`${tpl.body} ${tpl.subject || ""} ${tpl.footer || ""}`);
  return uses && resolveVars(vars).coupon_code === "-";
}

function linkify(escaped: string): string {
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, (m) => {
    const trail = (m.match(/[.,;:!?)]+$/) || [""])[0];
    const url = trail ? m.slice(0, -trail.length) : m;
    return `<a href="${url}" style="color:#b86e00;">${url}</a>${trail}`;
  });
}

/** Plain text -> email HTML (blank line = new paragraph, links clickable). */
export function textToEmailHtml(text: string): string {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;">${linkify(esc(p.trim())).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

/** Final text of a template for one customer. WhatsApp always ends with the opt-out line. */
export function renderTemplate(
  tpl: Pick<WaTemplate, "body" | "subject" | "footer" | "channel">,
  rawVars: Record<string, string>,
  opts: { unsubscribeUrl?: string } = {}
): Rendered {
  const vars = resolveVars(rawVars);
  const body = renderText(tpl.body, vars);
  const footer = renderText(tpl.footer || "", vars);
  if (tpl.channel === "email") {
    const subject = renderText(tpl.subject || "", vars).replace(/[\r\n]+/g, " ").trim();
    let foot = hasOptOut(footer) ? footer : `${footer} ${renderText("To stop these messages, send STOP on WhatsApp to {{store_phone}}.", vars)}`.trim();
    foot = `${foot}\nUnsubscribe from emails: ${opts.unsubscribeUrl || "(your personal unsubscribe link is added here)"}`;
    const text = `${body}\n\n${foot}`;
    const html = emailShell({
      title: subject,
      bodyHtml: `${textToEmailHtml(body)}<p style="margin:18px 0 0 0;font-size:12px;color:#6b5a45;">${esc(foot).replace(/\n/g, "<br />")}</p>`,
    });
    return { text, subject, html, unsubscribeUrl: opts.unsubscribeUrl };
  }
  let text = footer ? `${body}\n\n${footer}` : body;
  if (!hasOptOut(text)) text = `${text}\n\n${DEFAULT_FOOTER}`;
  return { text };
}

/** Real WhatsApp send. Gateway = plain text (our own rendering, opt-out line included); Meta Cloud API = approved template. */
export async function deliverWhatsApp(phone: string, tpl: WaTemplate, rawVars: Record<string, string>, rendered: Rendered): Promise<SendResult> {
  if (isDigitechzo()) return sendWhatsAppText(phone, rendered.text);
  const vars = resolveVars(rawVars);
  const params = tpl.paramOrder.map((k) => vars[k] || (k === "name" ? "there" : "-"));
  return sendWhatsAppTemplate(phone, tpl.metaName || tpl.key, params, tpl.language);
}

export async function deliverEmail(to: string, rendered: Rendered): Promise<SendResult> {
  const u = rendered.unsubscribeUrl;
  const r = await sendMail({
    to,
    subject: rendered.subject || BRAND.name,
    html: rendered.html || textToEmailHtml(rendered.text),
    text: rendered.text,
    ...(u ? { headers: { "List-Unsubscribe": `<${u}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
  });
  return r.success ? { ok: true } : { ok: false, error: r.error };
}

/** What the customer will see for a queue item, using the CURRENT template (cached per key/language/channel). */
export async function previewFor(
  q: { templateKey: string; language: string; channel?: string; vars: Record<string, string>; rendered?: Rendered },
  cache: Map<string, WaTemplate | null> = new Map()
): Promise<Rendered | null> {
  if (q.rendered) return q.rendered;
  const channel: Channel = q.channel === "email" ? "email" : "whatsapp";
  const k = `${q.templateKey}|${q.language}|${channel}`;
  if (!cache.has(k)) cache.set(k, await resolveTemplate(q.templateKey, q.language, channel).catch(() => null));
  const tpl = cache.get(k);
  return tpl ? renderTemplate(tpl, q.vars) : null;
}

export { whatsappLink };
