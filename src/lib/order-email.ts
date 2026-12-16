import { Order } from "@/types";
import { sendMail } from "./mailer";
import { getStoreSettingsFromDb } from "./store-settings";
import { resolveOrderCourier } from "./shipping";
import { EMAIL_COLORS as C, emailShell, esc, rupees } from "./email-layout";

/**
 * Order confirmation email with the order summary, sent right after an order is placed.
 * It is NOT a GST tax invoice (GST registration / inclusion is still pending with the client).
 * Fire-and-forget safe — never throws to callers.
 */
export function renderOrderEmailHtml(
  order: Order,
  store: { storeName: string; storeAddress?: string; storePhone?: string; courierName?: string; deliveryNote?: string }
): string {
  const courier = resolveOrderCourier(order, store.courierName || "");
  const cell = `padding:10px 12px;border-bottom:1px solid ${C.border};`;
  const rows = (order.items || [])
    .map((item, idx) => {
      const qty = Number(item.quantity) || 1;
      return `
        <tr>
          <td style="${cell}text-align:center;color:${C.muted};">${idx + 1}</td>
          <td style="${cell}">
            <div style="font-weight:700;">${esc(item.name)}</div>
            ${item.weight ? `<div style="font-size:12px;color:${C.muted};margin-top:2px;">Pack: ${esc(item.weight)}</div>` : ""}
          </td>
          <td style="${cell}text-align:center;">${qty}</td>
          <td style="${cell}text-align:right;">${rupees(item.price)}</td>
          <td style="${cell}text-align:right;font-weight:700;">${rupees(Number(item.price) * qty)}</td>
        </tr>`;
    })
    .join("");

  const th = `padding:10px 12px;font-size:11px;text-transform:uppercase;`;
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:3px 0;${strong ? "font-weight:800;font-size:16px;" : `color:${C.muted};`}">${label}</td><td style="padding:3px 0;text-align:right;${strong ? "font-weight:800;font-size:16px;" : ""}">${value}</td></tr>`;

  const body = `
      <p style="margin:0 0 14px;">Hello <strong>${esc(order.customer?.fullName || "there")}</strong>, thank you for your order! We have received it and will let you know when it ships.</p>

      <div style="background:${C.soft};border:1px solid ${C.border};border-radius:12px;padding:14px 16px;margin-bottom:20px;font-size:13px;">
        <div><strong>Order ID:</strong> ${esc(order.id)} &nbsp;&bull;&nbsp; <strong>Date:</strong> ${esc(order.date)}</div>
        <div style="margin-top:6px;"><strong>Payment:</strong> ${esc(order.paymentMethod)} (${esc(order.paymentStatus)})${courier ? ` &nbsp;&bull;&nbsp; <strong>Courier:</strong> ${esc(courier)}` : ""}</div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:12.5px;">
        <tr>
          <td style="width:50%;vertical-align:top;padding:12px;background:#fafafa;border:1px solid #e5e7eb;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:6px;color:${C.accent};">From</div>
            <div style="font-weight:700;">${esc(store.storeName)}</div>
            ${store.storeAddress ? `<div style="color:${C.muted};margin-top:3px;white-space:pre-line;">${esc(store.storeAddress)}</div>` : ""}
            ${store.storePhone ? `<div style="color:${C.muted};margin-top:3px;">Ph: ${esc(store.storePhone)}</div>` : ""}
          </td>
          <td style="width:12px;"></td>
          <td style="width:50%;vertical-align:top;padding:12px;background:#fafafa;border:1px solid #e5e7eb;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;margin-bottom:6px;color:${C.accent};">Deliver to</div>
            <div style="font-weight:700;">${esc(order.customer?.fullName)}</div>
            <div style="color:${C.muted};margin-top:3px;white-space:pre-line;">${esc(order.customer?.address)}${order.customer?.state ? `\n${esc(order.customer.state)}` : ""}</div>
            <div style="color:${C.muted};margin-top:3px;">Ph: ${esc(order.customer?.phone)}</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;border:1px solid ${C.border};font-size:13px;">
        <thead>
          <tr style="background:${C.soft};">
            <th style="${th}text-align:center;">#</th>
            <th style="${th}text-align:left;">Item</th>
            <th style="${th}text-align:center;">Qty</th>
            <th style="${th}text-align:right;">Price</th>
            <th style="${th}text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <table style="width:100%;margin-top:14px;font-size:13px;border-collapse:collapse;">
        ${line("Subtotal", rupees(order.subtotal))}
        ${line("Delivery", Number(order.deliveryCharge) > 0 ? rupees(order.deliveryCharge) : store.deliveryNote ? esc(store.deliveryNote) : rupees(0))}
        ${Number(order.discount) > 0 ? line(`Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ""}`, `&minus; ${rupees(order.discount)}`) : ""}
        ${line("Total", rupees(order.totalAmount), true)}
      </table>

      <p style="margin:20px 0 0;font-size:12px;color:${C.muted};text-align:center;">
        Need help with your order? Reply to this email or message us on WhatsApp${store.storePhone ? ` (${esc(store.storePhone)})` : ""}.
      </p>`;

  return emailShell({
    title: `Order ${order.id}`,
    subtitle: "Order confirmation",
    bodyHtml: body,
    storeName: store.storeName,
    storePhone: store.storePhone,
  });
}

export async function sendOrderBillEmail(order: Order): Promise<void> {
  try {
    const customerEmail = (order.customer?.email || "").trim();
    if (!customerEmail || !customerEmail.includes("@")) return;

    const settings = await getStoreSettingsFromDb();
    const storeName = settings.storeName;
    const html = renderOrderEmailHtml(order, {
      storeName,
      storeAddress: settings.storeAddress,
      storePhone: settings.storePhone,
      courierName: settings.courierName,
      deliveryNote: settings.shippingMode === "pending" ? "To be confirmed" : undefined,
    });

    const res = await sendMail({
      to: customerEmail,
      subject: `Order confirmed ${order.id} – ${storeName} (₹${Number(order.totalAmount).toLocaleString("en-IN")})`,
      html,
    });
    if (!res.success) {
      console.warn("Order email skipped:", res.error);
    }
  } catch (err: any) {
    console.warn("sendOrderBillEmail error:", err?.message || err);
  }
}
