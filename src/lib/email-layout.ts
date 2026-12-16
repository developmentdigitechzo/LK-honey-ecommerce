import { BRAND } from "@/config/brand";

/**
 * Shared HTML shell for every transactional email (order bill, restock, password reset, newsletter).
 * Plain inline styles (email clients ignore stylesheets). Brand wording comes from src/config/brand.ts.
 * Colours are a neutral honey palette for email only; the website uses the Astryx theme tokens.
 */
export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const EMAIL_COLORS = {
  ink: "#2b1d0e",
  muted: "#6b5a45",
  accent: "#b86e00",
  soft: "#fff8eb",
  border: "#f0dfc0",
} as const;

export function rupees(n: unknown): string {
  return `&#8377;${(Number(n) || 0).toLocaleString("en-IN")}`;
}

export function emailButton(href: string, label: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;background:${EMAIL_COLORS.accent};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;font-size:14px;">${esc(label)}</a>`;
}

export function emailShell(opts: { title: string; subtitle?: string; bodyHtml: string; storeName?: string; storePhone?: string }): string {
  const storeName = opts.storeName || BRAND.name;
  const phone = opts.storePhone || BRAND.contact.phoneDisplay;
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${EMAIL_COLORS.soft};font-family:Arial,Helvetica,sans-serif;color:${EMAIL_COLORS.ink};">
  <div style="max-width:640px;margin:24px auto;background:#ffffff;border:1px solid ${EMAIL_COLORS.border};border-radius:16px;overflow:hidden;">
    <div style="background:${EMAIL_COLORS.ink};padding:22px 28px;color:#ffffff;">
      <div style="font-size:20px;font-weight:800;letter-spacing:0.3px;">${esc(storeName)}</div>
      ${opts.subtitle ? `<div style="font-size:13px;opacity:0.85;margin-top:4px;">${esc(opts.subtitle)}</div>` : ""}
    </div>
    <div style="padding:24px 28px;font-size:14px;line-height:1.55;">
      ${opts.bodyHtml}
    </div>
    <div style="padding:16px 28px;border-top:1px solid ${EMAIL_COLORS.border};font-size:12px;color:${EMAIL_COLORS.muted};text-align:center;">
      ${esc(storeName)} &middot; ${esc(BRAND.contact.locality)}, ${esc(BRAND.contact.city)}, ${esc(BRAND.contact.state)}<br />
      Questions? Call or WhatsApp ${esc(phone)} &middot; ${esc(BRAND.contact.email)}
    </div>
  </div>
</body>
</html>`;
}
