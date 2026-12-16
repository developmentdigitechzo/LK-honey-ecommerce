import { Order } from "@/types";
import { sendMail } from "./mailer";
import { getStoreSettingsFromDb } from "./store-settings";
import { resolveOrderCourier } from "./shipping";

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sends a branded HTML Order Bill / Invoice email to the customer right after
 * an order is placed. Fire-and-forget safe — never throws to callers.
 */
export async function sendOrderBillEmail(order: Order): Promise<void> {
  try {
    const customerEmail = (order.customer?.email || "").trim();
    if (!customerEmail || !customerEmail.includes("@")) return;

    const settings = await getStoreSettingsFromDb();
    const storeName = settings.storeName || "Zuhi Hijabs";
    const storeAddress = settings.storeAddress || "";
    const storePhone = settings.storePhone || "";

    const courierName = resolveOrderCourier(order.customer, settings.otherStatesCourier);

    const itemsHtml = (order.items || [])
      .map(
        (item, idx) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #f1e6ec;color:#4b5563;text-align:center;">${idx + 1}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f1e6ec;color:#1f2937;">
            <div style="font-weight:700;">${esc(item.name)}</div>
            ${item.weight ? `<div style="font-size:12px;color:#6c1d4a;margin-top:2px;">Shade / Variant: ${esc(item.weight)}</div>` : ""}
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #f1e6ec;text-align:center;color:#374151;">${Number(item.quantity) || 1}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f1e6ec;text-align:right;color:#374151;">&#8377;${Number(item.price).toLocaleString("en-IN")}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #f1e6ec;text-align:right;font-weight:700;color:#1f2937;">&#8377;${(Number(item.price) * (Number(item.quantity) || 1)).toLocaleString("en-IN")}</td>
        </tr>`
      )
      .join("");

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#fdf7f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <div style="max-width:640px;margin:24px auto;background:#ffffff;border:1px solid #ecd3de;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#6c1d4a,#9b2a63);padding:24px 28px;color:#ffffff;">
      <div style="font-size:22px;font-weight:800;letter-spacing:0.3px;">${esc(storeName)}</div>
      <div style="font-size:13px;opacity:0.9;margin-top:4px;">Order Confirmation &amp; Tax Invoice / Bill</div>
    </div>

    <div style="padding:24px 28px;">
      <p style="margin:0 0 14px;font-size:14px;color:#374151;">
        Assalamu Alaikum <strong>${esc(order.customer?.fullName || "Customer")}</strong>, thank you for your order! Your order has been confirmed and is being prepared for dispatch.
      </p>

      <div style="background:#fdf7f9;border:1px solid #ecd3de;border-radius:12px;padding:14px 16px;margin-bottom:20px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div><strong>Order ID:</strong> ${esc(order.id)}</div>
          <div><strong>Date:</strong> ${esc(order.date)}</div>
        </div>
        <div style="margin-top:6px;">
          <strong>Payment:</strong> ${esc(order.paymentMethod)} (${esc(order.paymentStatus)}) &nbsp;&bull;&nbsp;
          <strong>Courier:</strong> ${esc(courierName)}
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:12.5px;">
        <tr>
          <td style="width:50%;vertical-align:top;padding:12px;background:#fafafa;border:1px solid #e5e7eb;border-radius:8px;">
            <div style="font-size:11px;font-weight:800;color:#6c1d4a;text-transform:uppercase;margin-bottom:6px;">From (Seller)</div>
            <div style="font-weight:700;color:#111827;">${esc(storeName)}</div>
            ${storeAddress ? `<div style="color:#4b5563;margin-top:3px;white-space:pre-line;">${esc(storeAddress)}</div>` : ""}
            ${storePhone ? `<div style="color:#4b5563;margin-top:3px;">Ph: ${esc(storePhone)}</div>` : ""}
          </td>
          <td style="width:12px;"></td>
          <td style="width:50%;vertical-align:top;padding:12px;background:#fafafa;border:1px solid #e5e7eb;border-radius:8px;">
            <div style="font-size:11px;font-weight:800;color:#6c1d4a;text-transform:uppercase;margin-bottom:6px;">To (Delivery Address)</div>
            <div style="font-weight:700;color:#111827;">${esc(order.customer?.fullName)}</div>
            <div style="color:#4b5563;margin-top:3px;white-space:pre-line;">${esc(order.customer?.address)}${order.customer?.state ? `\nState: ${esc(order.customer.state)}` : ""}</div>
            <div style="color:#4b5563;margin-top:3px;">Ph: +91 ${esc(order.customer?.phone)}</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;border:1px solid #ecd3de;border-radius:10px;overflow:hidden;font-size:13px;">
        <thead>
          <tr style="background:#fdf2f6;color:#6c1d4a;">
            <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;">#</th>
            <th style="padding:10px 12px;text-align:left;font-size:11px;text-transform:uppercase;">Item</th>
            <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;">Qty</th>
            <th style="padding:10px 12px;text-align:right;font-size:11px;text-transform:uppercase;">Price</th>
            <th style="padding:10px 12px;text-align:right;font-size:11px;text-transform:uppercase;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div style="margin-top:14px;padding:14px 16px;background:#fafafa;border:1px solid #e5e7eb;border-radius:12px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#4b5563;">
          <span>Subtotal</span>
          <span>&#8377;${Number(order.subtotal).toLocaleString("en-IN")}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#4b5563;">
          <span>Delivery Charges (${esc(courierName)})</span>
          <span>&#8377;${Number(order.deliveryCharge).toLocaleString("en-IN")}</span>
        </div>
        ${Number(order.discount) > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#6c1d4a;"><span>Discount</span><span>&minus; &#8377;${Number(order.discount).toLocaleString("en-IN")}</span></div>` : ""}
        <div style="display:flex;justify-content:space-between;padding-top:8px;margin-top:6px;border-top:1px solid #d1d5db;font-size:16px;font-weight:800;color:#6c1d4a;">
          <span>Grand Total</span>
          <span>&#8377;${Number(order.totalAmount).toLocaleString("en-IN")}</span>
        </div>
      </div>

      <p style="margin:20px 0 0;font-size:12px;color:#6b7280;text-align:center;">
        Need help with your order? Reply to this email or message us on WhatsApp${storePhone ? ` (${esc(storePhone)})` : ""}.
      </p>
    </div>
  </div>
</body>
</html>`;

    const res = await sendMail({
      to: customerEmail,
      subject: `Order Confirmed ${order.id} — Your ${storeName} Bill (₹${Number(order.totalAmount).toLocaleString("en-IN")})`,
      html,
    });
    if (!res.success) {
      console.warn("Order bill email skipped:", res.error);
    }
  } catch (err: any) {
    console.warn("sendOrderBillEmail error:", err?.message || err);
  }
}
