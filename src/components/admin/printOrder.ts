import type { Order } from "@/types";
import { BRAND, fullAddress } from "@/config/brand";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);

const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Opens a print-ready packing slip or invoice in a new window and starts printing.
 * Plain HTML (no app chrome) so it prints the same on phone and desktop.
 * FSSAI / GSTIN lines appear only when they are configured in src/config/brand.ts.
 */
export function printOrder(order: Order, kind: "slip" | "invoice") {
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) {
    alert("Allow pop-ups for this site to print.");
    return;
  }
  const c = order.customer || ({} as Order["customer"]);
  const date = new Date(order.createdAt || order.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const legal = [
    BRAND.legal.fssaiLicence ? `FSSAI Lic. No. ${esc(BRAND.legal.fssaiLicence)}` : "",
    BRAND.legal.gstin ? `GSTIN ${esc(BRAND.legal.gstin)}` : "",
  ].filter(Boolean);
  const showPrices = kind === "invoice";
  // No GST breakup is printed, so it is only called an "Invoice" once a GSTIN is configured; until then it is an order receipt.
  const docTitle = kind === "slip" ? "Packing slip" : BRAND.legal.gstin ? "Invoice" : "Order receipt";
  const rows = (order.items || [])
    .map(
      (i) => `<tr><td>${esc(i.name)}${i.weight ? ` <span class="muted">· ${esc(i.weight)}</span>` : ""}${i.sku ? `<div class="muted small">${esc(i.sku)}</div>` : ""}</td>
      <td class="num">${esc(i.quantity)}</td>${showPrices ? `<td class="num">${inr(i.price)}</td><td class="num">${inr(i.price * i.quantity)}</td>` : `<td class="num check">☐</td>`}</tr>`
    )
    .join("");
  const totals = showPrices
    ? `<table class="totals"><tr><td>Subtotal</td><td class="num">${inr(order.subtotal)}</td></tr>
       <tr><td>Delivery</td><td class="num">${inr(order.deliveryCharge)}</td></tr>
       ${order.discount > 0 ? `<tr><td>Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ""}</td><td class="num">− ${inr(order.discount)}</td></tr>` : ""}
       <tr class="grand"><td>Total</td><td class="num">${inr(order.totalAmount)}</td></tr></table>
       <p class="muted small">Payment: ${esc(order.paymentMethod)} · ${esc(order.paymentStatus)}${order.razorpayPaymentId ? ` · ${esc(order.razorpayPaymentId)}` : ""}</p>`
    : "";

  w.document.write(`<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>${docTitle} ${esc(order.id)}</title>
<style>
  *{box-sizing:border-box} body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#151619;margin:0;padding:24px;font-size:14px}
  h1{font-size:20px;margin:0} .muted{color:#5f5b5d} .small{font-size:12px}
  header{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #151619;padding-bottom:12px;margin-bottom:16px}
  .cols{display:flex;gap:24px;flex-wrap:wrap;margin-bottom:16px} .cols>div{flex:1;min-width:200px}
  table{width:100%;border-collapse:collapse} th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #e4dbd1;vertical-align:top}
  th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#5f5b5d} .num{text-align:right;white-space:nowrap}
  .totals{width:auto;margin-left:auto;margin-top:12px} .totals td{border:0;padding:4px 6px} .grand td{font-weight:700;font-size:16px;border-top:2px solid #151619}
  .check{font-size:18px} footer{margin-top:24px} @page{margin:12mm} @media print{body{padding:0}}
</style></head><body>
<header><div><h1>${esc(BRAND.name)}</h1><div class="muted small">${esc(fullAddress())}</div>
<div class="muted small">${esc(BRAND.contact.phoneDisplay)} · ${esc(BRAND.contact.email)}</div>
${legal.length ? `<div class="small">${legal.join(" · ")}</div>` : ""}</div>
<div style="text-align:right"><strong>${docTitle}</strong><div>${esc(order.id)}</div><div class="muted small">${esc(date)}</div></div></header>
<div class="cols"><div><div class="muted small">Ship to</div><strong>${esc(c.fullName)}</strong><div>${esc(c.address)}</div>
<div>${esc([c.city, c.state, c.pincode].filter(Boolean).join(", "))}</div><div>${esc(c.phone)}</div></div>
${order.trackingId ? `<div><div class="muted small">Courier</div><div>${esc(order.trackingCourier || "")}</div><div>${esc(order.trackingId)}</div></div>` : ""}</div>
<table><thead><tr><th>Item</th><th class="num">Qty</th>${showPrices ? `<th class="num">Price</th><th class="num">Amount</th>` : `<th class="num">Packed</th>`}</tr></thead><tbody>${rows}</tbody></table>
${totals}
<footer class="muted small">Thank you for choosing ${esc(BRAND.name)}.</footer>
<script>window.onload=function(){window.focus();window.print();}</script>
</body></html>`);
  w.document.close();
}
