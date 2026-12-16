"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Search,
  Download,
  Eye,
  Clock,
  Trash2,
  X,
  CheckCircle,
  Truck,
  Package,
  Loader2,
  RefreshCw,
  ShoppingBag,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  User,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Printer,
} from "lucide-react";
import Link from "next/link";
import { Order } from "@/types";
import { fetchPublicSettings } from "@/lib/public-settings";
import { resolveOrderCourier, getCourierTrackingUrl } from "@/lib/shipping";

const STATUS_BADGE_COLORS: Record<string, string> = {
  Processing: "bg-amber-100 text-amber-800 border-amber-200",
  Shipped: "bg-blue-100 text-blue-800 border-blue-200",
  Delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Cancelled: "bg-red-100 text-red-800 border-red-200",
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingIdInput, setTrackingIdInput] = useState("");
  const [trackingCourierInput, setTrackingCourierInput] = useState("ST Courier");
  const [savingTracking, setSavingTracking] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState("");
  const [storeInfo, setStoreInfo] = useState<{
    storeName: string;
    storeAddress: string;
    storePhone: string;
    storeEmail: string;
    otherStatesCourier: string;
  }>({
    storeName: "Zuhi Hijabs",
    storeAddress: "",
    storePhone: "",
    storeEmail: "",
    otherStatesCourier: "India Post",
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  /* ── Fetch orders from DB ── */
  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders");
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchPublicSettings().then((s) => {
      if (s) {
        setStoreInfo({
          storeName: s.storeName || "Zuhi Hijabs",
          storeAddress: s.storeAddress || "",
          storePhone: s.storePhone || "",
          storeEmail: s.storeEmail || "",
          otherStatesCourier: s.otherStatesCourier || "India Post",
        });
      }
    });
  }, []);

  const handlePrintOrder = (order: Order) => {
    if (typeof window === "undefined") return;
    const esc = (v: unknown) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const courierName = resolveOrderCourier(order.customer, storeInfo.otherStatesCourier);

    const itemRows = order.items
      .map(
        (item, idx) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;">${idx + 1}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">
              <strong>${esc(item.name)}</strong>
              ${item.weight ? `<div style="font-size:11px;color:#6b7280;margin-top:2px;">Variant / Shade: ${esc(item.weight)}</div>` : ""}
            </td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center;">${Number(item.quantity) || 1}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">&#8377;${Number(item.price).toLocaleString("en-IN")}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;">&#8377;${(Number(item.price) * (Number(item.quantity) || 1)).toLocaleString("en-IN")}</td>
          </tr>
        `
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Order ${esc(order.id)} - ${esc(storeInfo.storeName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1f2937; margin: 0; padding: 24px; background: #fff; }
    .sheet { max-width: 760px; margin: 0 auto; }
    .label-box { border: 2px dashed #4b5563; border-radius: 10px; padding: 16px; margin-bottom: 22px; }
    .label-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #d1d5db; padding-bottom: 10px; margin-bottom: 12px; }
    .brand { font-size: 20px; font-weight: 800; color: #6c1d4a; letter-spacing: 0.3px; }
    .badge { font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; border: 1px solid #6c1d4a; color: #6c1d4a; text-transform: uppercase; }
    .addr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .addr-card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; background: #fafafa; }
    .addr-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #6c1d4a; margin-bottom: 6px; }
    .addr-name { font-size: 14px; font-weight: 700; margin-bottom: 4px; color: #111827; }
    .addr-text { font-size: 12.5px; line-height: 1.5; white-space: pre-line; color: #374151; }
    .bill-box { border: 1px solid #d1d5db; border-radius: 10px; overflow: hidden; }
    .bill-head { background: #fdf7f9; padding: 12px 16px; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #f9fafb; padding: 9px 10px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #4b5563; border-bottom: 1px solid #e5e7eb; }
    .totals { padding: 12px 16px; background: #fafafa; font-size: 13px; }
    .tot-row { display: flex; justify-content: space-between; padding: 3px 0; color: #4b5563; }
    .tot-grand { display: flex; justify-content: space-between; padding-top: 8px; margin-top: 6px; border-top: 1px solid #d1d5db; font-size: 16px; font-weight: 800; color: #6c1d4a; }
    .foot { text-align: center; font-size: 11px; color: #6b7280; margin-top: 16px; }
    @media print {
      body { padding: 10px; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="no-print" style="text-align:right;margin-bottom:12px;">
      <button onclick="window.print()" style="background:#6c1d4a;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:700;font-size:12px;cursor:pointer;">Print Now</button>
    </div>

    <div class="label-box">
      <div class="label-head">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${esc(window.location.origin)}/favicon-192x192.png" alt="${esc(storeInfo.storeName)}" style="width:48px;height:48px;border-radius:50%;object-fit:contain;border:1px solid #ecd3de;background:#fff;padding:2px;" />
          <div>
            <div class="brand">${esc(storeInfo.storeName)}</div>
            <div style="font-size:11.5px;font-weight:600;color:#8c3a65;margin-top:2px;">Premium Hijab Boutique</div>
            <div style="font-size:11px;color:#6b7280;margin-top:3px;">Order ID: <strong>${esc(order.id)}</strong> &bull; ${esc(order.date)}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <span class="badge">${esc(courierName)} &bull; PREPAID</span>
        </div>
      </div>
      <div class="addr-grid">
        <div class="addr-card">
          <div class="addr-title">From</div>
          <div class="addr-name">${esc(storeInfo.storeName)}</div>
          <div class="addr-text">${esc(storeInfo.storeAddress || "Address not set in Admin Settings")}${storeInfo.storePhone ? `\nPh: ${esc(storeInfo.storePhone)}` : ""}</div>
        </div>
        <div class="addr-card" style="background:#fff;border-color:#9ca3af;">
          <div class="addr-title">To</div>
          <div class="addr-name">${esc(order.customer.fullName)}</div>
          <div class="addr-text">${esc(order.customer.address)}${order.customer.city || order.customer.pincode ? `\n${esc([order.customer.city, order.customer.pincode].filter(Boolean).join(" - "))}` : ""}${order.customer.state ? `\nState: ${esc(order.customer.state)}` : ""}\nPh: +91 ${esc(order.customer.phone)}</div>
        </div>
      </div>
    </div>

    <div class="bill-box">
      <div class="bill-head">
        <div><strong style="font-size:14px;color:#111827;">Order Invoice / Packing Slip</strong></div>
        <div style="font-size:12px;color:#4b5563;">Payment: <strong>${esc(order.paymentMethod)}</strong> &bull; Status: <strong>${esc(order.status)}</strong></div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:40px;text-align:center;">#</th>
            <th>Product Details</th>
            <th style="width:60px;text-align:center;">Qty</th>
            <th style="width:90px;text-align:right;">Price</th>
            <th style="width:100px;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      <div class="totals">
        <div class="tot-row"><span>Subtotal</span><span>&#8377;${Number(order.subtotal).toLocaleString("en-IN")}</span></div>
        <div class="tot-row"><span>Delivery Charges (${esc(courierName)})</span><span>&#8377;${Number(order.deliveryCharge).toLocaleString("en-IN")}</span></div>
        ${Number(order.discount) > 0 ? `<div class="tot-row" style="color:#6c1d4a;"><span>Discount</span><span>&minus; &#8377;${Number(order.discount).toLocaleString("en-IN")}</span></div>` : ""}
        <div class="tot-grand"><span>Grand Total</span><span>&#8377;${Number(order.totalAmount).toLocaleString("en-IN")}</span></div>
      </div>
    </div>

    <div class="foot" style="color:#6c1d4a;font-weight:600;">Drape in grace, shine every day &mdash; visit ZuhiHijabs.in again for new shades &amp; exclusive drops!</div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

    const printWin = window.open("", "_blank", "width=820,height=900");
    if (!printWin) {
      alert("Popup blocked! Please allow popups for this site to print the order bill.");
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  const handleDownloadOrderImage = (order: Order) => {
    if (typeof window === "undefined") return;
    const courierName = resolveOrderCourier(order.customer, storeInfo.otherStatesCourier);

    const W = 1000;
    const pad = 40;
    const innerW = W - pad * 2;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const wrapLines = (text: string, maxWidth: number, font: string): string[] => {
      ctx.font = font;
      const out: string[] = [];
      for (const para of String(text || "").split(/\r?\n/)) {
        const words = para.split(/\s+/).filter(Boolean);
        if (words.length === 0) continue;
        let line = words[0];
        for (let i = 1; i < words.length; i++) {
          const test = `${line} ${words[i]}`;
          if (ctx.measureText(test).width <= maxWidth) {
            line = test;
          } else {
            out.push(line);
            line = words[i];
          }
        }
        out.push(line);
      }
      return out;
    };

    const fromBody = `${storeInfo.storeAddress || "Address not set in Admin Settings"}${storeInfo.storePhone ? `\nPh: ${storeInfo.storePhone}` : ""}`;
    const toBody = `${order.customer.address}${order.customer.city || order.customer.pincode ? `\n${[order.customer.city, order.customer.pincode].filter(Boolean).join(" - ")}` : ""}${order.customer.state ? `\nState: ${order.customer.state}` : ""}\nPh: +91 ${order.customer.phone}`;
    const cardW = (innerW - 48 - 20) / 2;
    const fromLines = wrapLines(fromBody, cardW - 28, "16px Arial");
    const toLines = wrapLines(toBody, cardW - 28, "16px Arial");
    const addrBoxH = Math.max(fromLines.length, toLines.length) * 23 + 74;
    const labelBoxH = 104 + addrBoxH + 20;

    const items = order.items || [];
    const itemRowHeights = items.map((it) => (it.weight ? 62 : 44));
    const itemsTableH = 44 + itemRowHeights.reduce((a, b) => a + b, 0);
    const totalsH = (Number(order.discount) > 0 ? 128 : 102);
    const billBoxH = 54 + itemsTableH + totalsH;
    const H = pad + labelBoxH + 26 + billBoxH + 56;

    canvas.width = W;
    canvas.height = H;

    // White background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Dashed shipping label box
    ctx.save();
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(pad, pad, innerW, labelBoxH, 12);
    ctx.stroke();
    ctx.restore();

    // Label header (with circular brand logo on the left)
    const textStartX = pad + 92;
    let y = pad + 34;
    ctx.fillStyle = "#6c1d4a";
    ctx.font = "bold 26px Arial";
    ctx.fillText(storeInfo.storeName, textStartX, y);
    y += 22;
    ctx.fillStyle = "#8c3a65";
    ctx.font = "600 15px Arial";
    ctx.fillText("Premium Hijab Boutique", textStartX, y);
    y += 20;
    ctx.fillStyle = "#6b7280";
    ctx.font = "14px Arial";
    ctx.fillText(`Order ID: ${order.id}  •  ${order.date}`, textStartX, y);

    // Courier pill
    const badgeText = `${courierName.toUpperCase()} • PREPAID`;
    ctx.font = "bold 13px Arial";
    const badgeW = ctx.measureText(badgeText).width + 28;
    const badgeX = pad + innerW - 24 - badgeW;
    const badgeY = pad + 28;
    ctx.strokeStyle = "#6c1d4a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, 30, 15);
    ctx.stroke();
    ctx.fillStyle = "#6c1d4a";
    ctx.fillText(badgeText, badgeX + 14, badgeY + 20);

    // Divider
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad + 24, pad + 94);
    ctx.lineTo(pad + innerW - 24, pad + 94);
    ctx.stroke();

    // FROM & TO cards
    const cardY = pad + 110;
    const drawAddrCard = (
      x: number,
      title: string,
      name: string,
      lines: string[],
      bg: string,
      border: string
    ) => {
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, addrBoxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6c1d4a";
      ctx.font = "bold 13px Arial";
      ctx.fillText(title, x + 14, cardY + 24);

      ctx.fillStyle = "#111827";
      ctx.font = "bold 17px Arial";
      ctx.fillText(name, x + 14, cardY + 48);

      ctx.fillStyle = "#374151";
      ctx.font = "16px Arial";
      lines.forEach((ln, i) => {
        ctx.fillText(ln, x + 14, cardY + 72 + i * 23);
      });
    };

    drawAddrCard(pad + 24, "FROM", storeInfo.storeName, fromLines, "#fafafa", "#e5e7eb");
    drawAddrCard(pad + 24 + cardW + 20, "TO", order.customer.fullName, toLines, "#ffffff", "#9ca3af");

    // Bill box
    const billY = pad + labelBoxH + 26;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#d1d5db";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(pad, billY, innerW, billBoxH, 12);
    ctx.stroke();

    // Bill head
    ctx.fillStyle = "#fdf7f9";
    ctx.fillRect(pad + 1, billY + 1, innerW - 2, 52);
    ctx.fillStyle = "#111827";
    ctx.font = "bold 17px Arial";
    ctx.fillText("Order Invoice / Packing Slip", pad + 20, billY + 32);
    ctx.fillStyle = "#4b5563";
    ctx.font = "14px Arial";
    const metaRight = `Payment: ${order.paymentMethod}  •  Status: ${order.status}`;
    const metaW = ctx.measureText(metaRight).width;
    ctx.fillText(metaRight, pad + innerW - 20 - metaW, billY + 32);

    // Table header
    let ty = billY + 54;
    ctx.fillStyle = "#f9fafb";
    ctx.fillRect(pad + 1, ty, innerW - 2, 42);
    ctx.fillStyle = "#4b5563";
    ctx.font = "bold 13px Arial";
    ctx.fillText("#", pad + 20, ty + 26);
    ctx.fillText("PRODUCT DETAILS", pad + 64, ty + 26);
    ctx.fillText("QTY", pad + 620, ty + 26);
    ctx.fillText("PRICE", pad + 720, ty + 26);
    ctx.fillText("AMOUNT", pad + 835, ty + 26);
    ty += 42;

    // Item rows
    items.forEach((item, idx) => {
      const rh = itemRowHeights[idx];
      ctx.strokeStyle = "#e5e7eb";
      ctx.beginPath();
      ctx.moveTo(pad + 1, ty);
      ctx.lineTo(pad + innerW - 1, ty);
      ctx.stroke();

      ctx.fillStyle = "#374151";
      ctx.font = "15px Arial";
      ctx.fillText(String(idx + 1), pad + 20, ty + 26);

      ctx.fillStyle = "#111827";
      ctx.font = "bold 15px Arial";
      const prodTitle = item.name.length > 48 ? `${item.name.slice(0, 45)}...` : item.name;
      ctx.fillText(prodTitle, pad + 64, ty + 26);
      if (item.weight) {
        ctx.fillStyle = "#6b7280";
        ctx.font = "13px Arial";
        ctx.fillText(`Variant / Shade: ${item.weight}`, pad + 64, ty + 46);
      }

      ctx.fillStyle = "#374151";
      ctx.font = "15px Arial";
      ctx.fillText(String(Number(item.quantity) || 1), pad + 628, ty + 26);
      ctx.fillText(`₹${Number(item.price).toLocaleString("en-IN")}`, pad + 720, ty + 26);

      ctx.fillStyle = "#111827";
      ctx.font = "bold 15px Arial";
      ctx.fillText(
        `₹${(Number(item.price) * (Number(item.quantity) || 1)).toLocaleString("en-IN")}`,
        pad + 835,
        ty + 26
      );
      ty += rh;
    });

    // Totals
    ctx.fillStyle = "#fafafa";
    ctx.fillRect(pad + 1, ty, innerW - 2, totalsH - 1);
    ctx.strokeStyle = "#e5e7eb";
    ctx.beginPath();
    ctx.moveTo(pad + 1, ty);
    ctx.lineTo(pad + innerW - 1, ty);
    ctx.stroke();

    let totY = ty + 26;
    const drawTot = (label: string, val: string, bold = false, color = "#4b5563") => {
      ctx.fillStyle = color;
      ctx.font = bold ? "bold 19px Arial" : "15px Arial";
      ctx.fillText(label, pad + 20, totY);
      const vw = ctx.measureText(val).width;
      ctx.fillText(val, pad + innerW - 20 - vw, totY);
    };

    drawTot("Subtotal", `₹${Number(order.subtotal).toLocaleString("en-IN")}`);
    totY += 24;
    drawTot(`Delivery Charges (${courierName})`, `₹${Number(order.deliveryCharge).toLocaleString("en-IN")}`);
    if (Number(order.discount) > 0) {
      totY += 24;
      drawTot("Discount", `- ₹${Number(order.discount).toLocaleString("en-IN")}`, false, "#6c1d4a");
    }
    totY += 16;
    ctx.strokeStyle = "#d1d5db";
    ctx.beginPath();
    ctx.moveTo(pad + 20, totY);
    ctx.lineTo(pad + innerW - 20, totY);
    ctx.stroke();
    totY += 26;
    drawTot("Grand Total", `₹${Number(order.totalAmount).toLocaleString("en-IN")}`, true, "#6c1d4a");

    // Footer quote
    ctx.fillStyle = "#6c1d4a";
    ctx.font = "600 14px Arial";
    const foot = "Drape in grace, shine every day — visit ZuhiHijabs.in again for new shades & exclusive drops!";
    const fw = ctx.measureText(foot).width;
    ctx.fillText(foot, (W - fw) / 2, H - 20);

    const exportPng = () => {
      const link = document.createElement("a");
      link.download = `Order-${order.id.replace(/[^a-zA-Z0-9_-]/g, "")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };

    const logoImg = new Image();
    logoImg.crossOrigin = "anonymous";
    logoImg.onload = () => {
      const lx = pad + 24;
      const ly = pad + 20;
      const lSize = 56;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx + lSize / 2, ly + lSize / 2, lSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#ecd3de";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, lx + 3, ly + 3, lSize - 6, lSize - 6);
      ctx.restore();
      exportPng();
    };
    logoImg.onerror = () => exportPng();
    logoImg.src = "/favicon-192x192.png";
  };

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 3500);
  };

  useEffect(() => {
    if (selectedOrder) {
      setTrackingIdInput(selectedOrder.trackingId || "");
      setTrackingCourierInput(
        selectedOrder.trackingCourier ||
          resolveOrderCourier(selectedOrder.customer, storeInfo.otherStatesCourier)
      );
    }
  }, [selectedOrder, storeInfo.otherStatesCourier]);

  /* ── Save Tracking ID ── */
  const handleSaveTracking = async () => {
    if (!selectedOrder) return;
    setSavingTracking(true);
    try {
      const res = await fetch("/api/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedOrder.id,
          trackingId: trackingIdInput.trim(),
          trackingCourier: trackingCourierInput,
        }),
      });
      const data = await res.json();
      if (data.success && data.order) {
        setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? data.order : o)));
        setSelectedOrder(data.order);
        showToast(
          trackingIdInput.trim()
            ? `Tracking ID saved for ${selectedOrder.id}`
            : `Tracking ID cleared for ${selectedOrder.id}`
        );
      } else {
        alert("Failed to save tracking ID: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Save tracking error:", err);
      alert("Failed to save tracking ID.");
    } finally {
      setSavingTracking(false);
    }
  };

  /* ── Update Order Status in DB ── */
  const handleUpdateStatus = async (orderId: string, newStatus: Order["status"]) => {
    setUpdatingStatus(true);
    try {
      const res = await fetch("/api/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: orderId,
          status: newStatus,
          paymentStatus: newStatus === "Delivered" ? "Paid" : undefined,
        }),
      });
      const data = await res.json();
      if (data.success && data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? data.order : o))
        );
        if (selectedOrder?.id === orderId) {
          setSelectedOrder(data.order);
        }
        showToast(`Order ${orderId} updated to ${newStatus}`);
      } else {
        alert("Failed to update order: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Update status error:", err);
      alert("Failed to update order status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  /* ── Delete Order from DB ── */
  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm(`Are you sure you want to delete order ${orderId}?`)) return;

    setDeletingId(orderId);
    try {
      const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
        if (selectedOrder?.id === orderId) {
          setSelectedOrder(null);
        }
        showToast(`Order ${orderId} deleted from database.`);
      } else {
        alert("Failed to delete order: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Delete order error:", err);
      alert("Failed to delete order.");
    } finally {
      setDeletingId(null);
    }
  };

  /* ── Export to CSV ── */
  const handleExportCSV = () => {
    if (orders.length === 0) {
      alert("No orders to export.");
      return;
    }

    const headers = ["Order ID", "Date", "Customer Name", "Phone", "Email", "Delivery Address", "Items Count", "Payment Method", "Status", "Total Amount"];
    const rows = filteredOrders.map((o) => [
      `"${o.id}"`,
      `"${o.date}"`,
      `"${o.customer.fullName.replace(/"/g, '""')}"`,
      `"${o.customer.phone}"`,
      `"${o.customer.email}"`,
      `"${[o.customer.address, o.customer.city, o.customer.pincode, o.customer.state].filter(Boolean).join(", ").replace(/"/g, '""').replace(/\n/g, ', ')}"`,
      o.items.length,
      `"${o.paymentMethod}"`,
      `"${o.status}"`,
      o.totalAmount,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `zuhi_orders_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /* ── Filtering ── */
  const filteredOrders = orders.filter((o) => {
    const s = search.toLowerCase();
    const matchSearch =
      o.id.toLowerCase().includes(s) ||
      o.customer.fullName.toLowerCase().includes(s) ||
      o.customer.email.toLowerCase().includes(s) ||
      o.customer.phone.toLowerCase().includes(s);

    const matchStatus = statusFilter === "All Status" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Dynamic counts
  const totalCount = orders.length;
  const processingCount = orders.filter((o) => o.status === "Processing").length;
  const shippedCount = orders.filter((o) => o.status === "Shipped").length;
  const deliveredCount = orders.filter((o) => o.status === "Delivered").length;
  const cancelledCount = orders.filter((o) => o.status === "Cancelled").length;

  // Pagination calculations
  const totalFiltered = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedOrders = filteredOrders.slice(startIndex, endIndex);

  const paginationItems: (number | string)[] = (() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    if (validCurrentPage <= 3) return [1, 2, 3, "...", totalPages];
    if (validCurrentPage >= totalPages - 2) return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    return [1, "...", validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, "...", totalPages];
  })();

  return (
    <AdminShell title="Orders">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1c0a22] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 border border-emerald-500/30 text-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#2d1238]">Orders</h1>
          <p className="text-sm text-stone-500">
            Manage and track live customer orders in real-time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchOrders}
            title="Refresh Orders"
            className="p-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#7b2d8e]" : ""}`} />
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-sm font-semibold transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Live Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total Orders", value: totalCount, color: "text-[#7b2d8e]" },
          { label: "Processing", value: processingCount, color: "text-amber-600" },
          { label: "Shipped", value: shippedCount, color: "text-blue-600" },
          { label: "Delivered", value: deliveredCount, color: "text-emerald-600" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border border-stone-100 shadow-xs">
            <p className="text-xs text-stone-500 font-medium">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            placeholder="Search by order ID, name, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e] transition"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 text-sm rounded-lg border border-stone-200 bg-white text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
        >
          <option>All Status</option>
          <option>Processing</option>
          <option>Shipped</option>
          <option>Delivered</option>
          <option>Cancelled</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-stone-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#7b2d8e]" />
            <span className="text-sm">Loading orders from database...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-stone-400">
            <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto mb-2" />
            <p className="font-semibold text-stone-700 text-base mb-1">
              {orders.length === 0 ? "No orders in database yet" : "No orders matching search"}
            </p>
            <p className="text-xs text-stone-400 max-w-sm mx-auto mb-5">
              {orders.length === 0
                ? "When customers place an order on the storefront (e.g. Cash on Delivery), it will immediately appear here!"
                : "Try clearing your filters or search query."}
            </p>
            {orders.length === 0 && (
              <Link
                href="/checkout"
                target="_blank"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7b2d8e] text-white text-xs font-bold shadow-md hover:bg-[#5e2170] transition"
              >
                <Truck className="w-3.5 h-3.5" /> Test Storefront Checkout
              </Link>
            )}
          </div>
        ) : (
          <>
          {/* Mobile & Tablet Card View (no horizontal scroll needed, all actions visible) */}
          <div className="lg:hidden divide-y divide-stone-100">
            {paginatedOrders.map((o) => (
              <div key={`m-${o.id}`} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      onClick={() => setSelectedOrder(o)}
                      className="font-mono font-bold text-sm text-[#7b2d8e] hover:underline cursor-pointer"
                    >
                      {o.id}
                    </button>
                    <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {o.date}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#2d1238]">
                      ₹{o.totalAmount.toLocaleString("en-IN")}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md font-medium mt-0.5">
                      {o.paymentMethod}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#2d1238] truncate">{o.customer.fullName}</p>
                    <p className="text-[11px] text-stone-400 truncate">{o.customer.phone || o.customer.email}</p>
                  </div>
                  <select
                    value={o.status}
                    onChange={(e) => handleUpdateStatus(o.id, e.target.value as Order["status"])}
                    className={`text-xs px-2.5 py-1 rounded-full font-semibold border cursor-pointer focus:outline-none ${
                      STATUS_BADGE_COLORS[o.status] || "bg-stone-100 text-stone-700 border-stone-200"
                    }`}
                  >
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => handlePrintOrder(o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:text-[#7b2d8e] hover:border-[#7b2d8e]/40 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadOrderImage(o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:text-[#7b2d8e] hover:border-[#7b2d8e]/40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Image
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-[#7b2d8e] bg-[#f8edf5] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteOrder(o.id)}
                    disabled={deletingId === o.id}
                    className="p-1.5 rounded-lg border border-stone-200 text-red-500 hover:bg-red-50 cursor-pointer"
                    title="Delete Order"
                  >
                    {deletingId === o.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50">
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Payment
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Total Amount
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {paginatedOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="font-mono font-bold text-[#7b2d8e] hover:underline cursor-pointer"
                      >
                        {o.id}
                      </button>
                      {o.trackingId && (
                        <div className="mt-0.5 text-[10px] font-mono text-stone-500 truncate max-w-[130px]" title={`${o.trackingCourier || "Courier"}: ${o.trackingId}`}>
                          {o.trackingId}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500 text-xs">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>{o.date}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#2d1238]">{o.customer.fullName}</p>
                      <p className="text-xs text-stone-400">{o.customer.phone || o.customer.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs text-stone-700 bg-stone-100 px-2.5 py-1 rounded-md font-medium">
                        {o.paymentMethod === "Cash on Delivery" ? (
                          <Truck className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <CreditCard className="w-3 h-3 text-blue-600" />
                        )}
                        {o.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#2d1238] text-right whitespace-nowrap">
                      ₹{o.totalAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <select
                        value={o.status}
                        onChange={(e) => handleUpdateStatus(o.id, e.target.value as Order["status"])}
                        className={`text-xs px-2.5 py-1 rounded-full font-semibold border cursor-pointer focus:outline-none transition-colors ${
                          STATUS_BADGE_COLORS[o.status] || "bg-stone-100 text-stone-700 border-stone-200"
                        }`}
                      >
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handlePrintOrder(o)}
                          title="Print Label & Bill"
                          className="p-1.5 rounded-lg hover:bg-purple-50 text-stone-500 hover:text-[#7b2d8e] transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDownloadOrderImage(o)}
                          title="Download Bill as Image (PNG)"
                          className="p-1.5 rounded-lg hover:bg-purple-50 text-stone-500 hover:text-[#7b2d8e] transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setSelectedOrder(o)}
                          title="View Order Details"
                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-stone-500 hover:text-[#7b2d8e] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(o.id)}
                          disabled={deletingId === o.id}
                          title="Delete Order"
                          className="p-1.5 rounded-lg hover:bg-red-50 text-stone-400 hover:text-red-500 transition-colors"
                        >
                          {deletingId === o.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {/* Pagination bar */}
        {!loading && filteredOrders.length > 0 && (
          <div className="px-4 py-3 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <span>
              Showing {startIndex + 1}–{endIndex} of {totalFiltered} orders
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage <= 1}
                className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {paginationItems.map((n, idx) =>
                typeof n === "number" ? (
                  <button
                    key={n}
                    onClick={() => setCurrentPage(n)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition ${
                      n === validCurrentPage
                        ? "bg-[#7b2d8e] text-white shadow-xs"
                        : "hover:bg-stone-100 text-stone-600"
                    }`}
                  >
                    {n}
                  </button>
                ) : (
                  <span key={`dots-${idx}`} className="w-5 text-center text-xs text-stone-400 font-bold select-none">
                    ...
                  </span>
                )
              )}
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage >= totalPages}
                className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ──────────────────────────────────────────────────────────
          ORDER DETAILS MODAL
      ────────────────────────────────────────────────────────── */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#330e3c] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                  Order Details
                </span>
                <h2 className="font-mono text-lg font-bold flex items-center gap-2">
                  <span>{selectedOrder.id}</span>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-sans font-semibold border ${
                      STATUS_BADGE_COLORS[selectedOrder.status] || "bg-stone-100 text-stone-800"
                    }`}
                  >
                    {selectedOrder.status}
                  </span>
                </h2>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-stone-700 flex-1">
              {/* Order Meta / Time */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
                <div>
                  <span className="text-stone-400 block text-[11px]">Placed on</span>
                  <span className="font-bold text-stone-800">{selectedOrder.date}</span>
                </div>
                <div>
                  <span className="text-stone-400 block text-[11px]">Payment Method</span>
                  <span className="font-bold text-stone-800 flex items-center gap-1">
                    {selectedOrder.paymentMethod === "Cash on Delivery" ? (
                      <Truck className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    {selectedOrder.paymentMethod}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block text-[11px]">Payment Status</span>
                  <span
                    className={`font-semibold inline-block px-2 py-0.5 rounded text-[11px] ${
                      selectedOrder.paymentStatus === "Paid"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {selectedOrder.paymentStatus}
                  </span>
                </div>
              </div>

              {/* Customer and Delivery info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-stone-200/80 bg-white space-y-2">
                  <h3 className="font-bold text-sm text-[#2d1238] flex items-center gap-1.5">
                    <User className="w-4 h-4 text-[#7b2d8e]" /> Customer Info
                  </h3>
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-stone-800">{selectedOrder.customer.fullName}</p>
                    <p className="text-stone-500 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-stone-400" /> +91 {selectedOrder.customer.phone}
                    </p>
                    {selectedOrder.customer.email && (
                      <p className="text-stone-500 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-stone-400" /> {selectedOrder.customer.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-stone-200/80 bg-white space-y-2">
                  <h3 className="font-bold text-sm text-[#2d1238] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#7b2d8e]" /> Delivery Address
                  </h3>
                  <p className="text-xs text-stone-600 whitespace-pre-line leading-relaxed">
                    {selectedOrder.customer.address}
                    {selectedOrder.customer.city || selectedOrder.customer.pincode ? `\nCity: ${selectedOrder.customer.city || "-"}   PIN: ${selectedOrder.customer.pincode || "-"}` : ""}
                    {selectedOrder.customer.state ? `\nState: ${selectedOrder.customer.state}` : ""}
                  </p>
                </div>
              </div>

              {/* Items List */}
              <div className="border border-stone-200/80 rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-100 font-bold text-stone-800 flex justify-between">
                  <span>Ordered Items ({selectedOrder.items.length})</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-stone-100 max-h-48 overflow-y-auto">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg object-cover border border-stone-100 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4 text-stone-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-stone-800 truncate">{item.name}</p>
                          <p className="text-[11px] text-stone-400">
                            {item.weight ? `${item.weight} • ` : ""}Qty: {item.quantity} × ₹{item.price}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-stone-800 whitespace-nowrap">
                        ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pricing summary */}
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-100 space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-500">
                  <span>Subtotal</span>
                  <span>₹{selectedOrder.subtotal.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-stone-500">
                  <span>Delivery Charges</span>
                  <span>₹{selectedOrder.deliveryCharge}</span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-[#7b2d8e]">
                    <span>Discount</span>
                    <span>− ₹{selectedOrder.discount}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-900 font-bold text-sm pt-2 border-t border-stone-200">
                  <span>Grand Total</span>
                  <span className="text-[#7b2d8e]">₹{selectedOrder.totalAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>

              {/* Tracking ID Section */}
              <div className="bg-purple-50/60 p-4 rounded-2xl border border-purple-200/70 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#2d1238] block text-xs">Courier Tracking ID</span>
                    <span className="text-[11px] text-stone-500">
                      Visible to customer on their My Account → Orders page
                    </span>
                  </div>
                  {selectedOrder.trackingId && (
                    <a
                      href={getCourierTrackingUrl(selectedOrder.trackingCourier || trackingCourierInput)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7b2d8e] hover:underline"
                    >
                      Track <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={trackingCourierInput}
                    onChange={(e) => setTrackingCourierInput(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white font-semibold text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]"
                  >
                    <option value="ST Courier">ST Courier</option>
                    <option value="India Post">India Post</option>
                  </select>
                  <input
                    type="text"
                    value={trackingIdInput}
                    onChange={(e) => setTrackingIdInput(e.target.value)}
                    placeholder="Enter Tracking / AWB ID..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveTracking}
                    disabled={savingTracking}
                    className="px-4 py-1.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                  >
                    {savingTracking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save
                  </button>
                </div>
              </div>

              {/* Status Update Section */}
              <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-emerald-950 block text-xs">Change Order Status</span>
                  <span className="text-[11px] text-emerald-800">
                    Update delivery progress in system
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedOrder.status}
                    onChange={(e) => handleUpdateStatus(selectedOrder.id, e.target.value as Order["status"])}
                    disabled={updatingStatus}
                    className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white font-bold text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                  {updatingStatus && <Loader2 className="w-4 h-4 animate-spin text-[#7b2d8e]" />}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadOrderImage(selectedOrder)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Image
              </button>
              <button
                type="button"
                onClick={() => handlePrintOrder(selectedOrder)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#7b2d8e] text-[#7b2d8e] hover:bg-[#f8edf5] text-xs font-bold transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Label &amp; Bill
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-bold hover:bg-[#5e2170] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
