import { emailButton, emailShell, esc } from "./email-layout";

export interface RestockEmailParams {
  customerName?: string;
  productName: string;
  /** Pack size / variant that is back, e.g. "1 kg" (optional). */
  variantLabel?: string;
  productUrl: string;
  appUrl?: string;
}

/** "Back in stock" email for customers who tapped "Notify me". */
export function generateRestockEmailHtml(params: RestockEmailParams): string {
  const name = params.customerName?.trim() || "there";
  const label = params.variantLabel ? ` (${params.variantLabel})` : "";
  return emailShell({
    title: `Back in stock: ${params.productName}`,
    subtitle: "Back in stock",
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${esc(name)},</p>
      <p style="margin:0 0 18px;">Good news: <strong>${esc(params.productName)}${esc(label)}</strong> is available again. You asked us to let you know.</p>
      <p style="margin:0 0 22px;">${emailButton(params.productUrl, "View product")}</p>
      <p style="margin:0;font-size:12px;color:#6b5a45;">If the button does not work, copy this link: ${esc(params.productUrl)}</p>`,
  });
}
