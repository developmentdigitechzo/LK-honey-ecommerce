import type { Order, OrderStatus, Product } from "@/types";
import { hasVariants, stockOf } from "@/lib/catalog";

/** Orders that count as sales: not cancelled, payment not failed/refunded. */
export function isSale(o: Order): boolean {
  return o.status !== "Cancelled" && o.paymentStatus !== "Failed" && o.paymentStatus !== "Refunded";
}

export function orderTime(o: Order): number {
  return o.createdAt || new Date(o.date).getTime() || 0;
}

/**
 * "Today", day buckets and report ranges are calendar days in INDIA (Asia/Kolkata, UTC+05:30, no daylight saving),
 * whatever time zone the admin's browser is in.
 */
export const IST_OFFSET_MS = 19_800_000;
const DAY_MS = 86_400_000;

/** Start (00:00 IST) of the India calendar day containing `d`, as epoch ms. */
export function startOfDay(d: Date | number = new Date()): number {
  const t = typeof d === "number" ? d : d.getTime();
  return Math.floor((t + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}
/** "YYYY-MM-DD" of the India calendar day containing `ms`. */
export const istYmd = (ms: number): string => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
/** Epoch ms of 00:00 IST on a "YYYY-MM-DD" day. */
export const istDayStart = (ymd: string): number => Date.parse(`${ymd}T00:00:00+05:30`);

export interface Summary {
  revenue: number;
  orders: number;
  aov: number;
}

export function summarize(orders: Order[], fromMs: number, toMs = Number.POSITIVE_INFINITY): Summary {
  const list = orders.filter((o) => isSale(o) && orderTime(o) >= fromMs && orderTime(o) < toMs);
  const revenue = list.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  return { revenue, orders: list.length, aov: list.length ? revenue / list.length : 0 };
}

/** Revenue per day for the last `days` days (oldest first). */
export function dailySeries(orders: Order[], days: number, end = new Date()): { day: number; label: string; revenue: number; orders: number }[] {
  const today = startOfDay(end);
  const out = Array.from({ length: days }, (_, i) => {
    const day = today - (days - 1 - i) * 86_400_000;
    return { day, label: new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), revenue: 0, orders: 0 };
  });
  for (const o of orders) {
    if (!isSale(o)) continue;
    const idx = Math.floor((startOfDay(new Date(orderTime(o))) - out[0].day) / 86_400_000);
    if (idx >= 0 && idx < out.length) {
      out[idx].revenue += Number(o.totalAmount) || 0;
      out[idx].orders += 1;
    }
  }
  return out;
}

/** Orders that the owner has to act on: new, being processed, or flagged for review. */
export function needsAction(o: Order): boolean {
  return o.needsReview === true || o.status === "Placed" || o.status === "Processing";
}

export interface LowStockRow {
  productId: string;
  name: string;
  pack: string;
  stock: number;
}

/** Packs whose stock is TRACKED and at or below `threshold` (untracked packs are never listed). */
export function lowStock(products: Product[], threshold = 5): LowStockRow[] {
  const rows: LowStockRow[] = [];
  for (const p of products) {
    if (hasVariants(p)) {
      for (const v of p.variants || []) {
        const s = stockOf(p, v);
        if (s !== null && s <= threshold) rows.push({ productId: p.id, name: p.name, pack: v.size, stock: s });
      }
    } else {
      const s = stockOf(p);
      if (s !== null && s <= threshold) rows.push({ productId: p.id, name: p.name, pack: p.weight || "", stock: s });
    }
  }
  return rows.sort((a, b) => a.stock - b.stock);
}

/** Orders per status (every status present, zero when none). */
export function statusCounts(orders: Order[]): Record<OrderStatus, number> {
  const c: Record<OrderStatus, number> = { Placed: 0, Processing: 0, Packed: 0, Shipped: 0, Delivered: 0, Cancelled: 0 };
  for (const o of orders) if (o.status in c) c[o.status] += 1;
  return c;
}

export interface TopProduct {
  name: string;
  units: number;
  revenue: number;
}

export function topProducts(orders: Order[], limit = 10): TopProduct[] {
  const map = new Map<string, TopProduct>();
  for (const o of orders) {
    if (!isSale(o)) continue;
    for (const it of o.items || []) {
      const key = `${it.name}${it.weight ? ` (${it.weight})` : ""}`;
      const row = map.get(key) || { name: key, units: 0, revenue: 0 };
      row.units += Number(it.quantity) || 0;
      row.revenue += (Number(it.price) || 0) * (Number(it.quantity) || 0);
      map.set(key, row);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

/** Spreadsheet-safe CSV cell (stops formulas). */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  // numbers (incl. negatives) are safe as they are; any text that could start a formula gets a leading quote
  if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function ordersCsv(orders: Order[]): string {
  const head = ["Order ID", "Date", "Customer", "Phone", "Email", "City", "Items", "Subtotal", "Delivery", "Discount", "Total", "Payment method", "Payment status", "Order status", "Coupon"];
  const rows = orders.map((o) => [
    o.id,
    new Date(orderTime(o)).toISOString(),
    o.customer?.fullName,
    o.customer?.phone,
    o.customer?.email,
    o.customer?.city,
    (o.items || []).map((i) => `${i.name}${i.weight ? ` ${i.weight}` : ""} x${i.quantity}`).join("; "),
    o.subtotal,
    o.deliveryCharge,
    o.discount,
    o.totalAmount,
    o.paymentMethod,
    o.paymentStatus,
    o.status,
    o.couponCode || "",
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

export function downloadText(filename: string, text: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob(["﻿" + text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
