import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Order, OrderStatus, PaymentStatus } from "@/types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/types";
import { getDbPool, withTransaction } from "./db";
import { dataDir } from "./data-dir";
import { fmtOrderDate } from "./time";

/**
 * Orders.
 *  - PostgreSQL: `orders` + `order_items` (db/schema.sql). `razorpay_order_id` is UNIQUE, so the same
 *    payment can never create two orders (browser callback and webhook racing each other).
 *  - No database: src/data/custom-orders.json (git-ignored runtime file, dev only), guarded by an in-process lock.
 */

const fileOf = () => dataDir("custom-orders.json");

/** Human-friendly, hard-to-guess order id, e.g. LK-261216-7F3K9Q. */
export function newOrderId(now = new Date()): string {
  const ist = new Date(now.getTime() + 330 * 60_000);
  const ymd = ist.toISOString().slice(2, 10).replace(/-/g, "");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let rand = "";
  for (const b of bytes) rand += alphabet[b % alphabet.length];
  return `LK-${ymd}-${rand}`;
}

const asStatus = (s: unknown): OrderStatus => {
  const v = String(s || "");
  if ((ORDER_STATUSES as readonly string[]).includes(v)) return v as OrderStatus;
  return "Placed";
};
const asPayment = (s: unknown): PaymentStatus => {
  const v = String(s || "");
  return (PAYMENT_STATUSES as readonly string[]).includes(v) ? (v as PaymentStatus) : "Pending";
};

export function mapDbRowToOrder(o: any, items: any[] = []): Order {
  return {
    id: String(o.id),
    date: o.created_at ? fmtOrderDate(o.created_at) : "",
    createdAt: new Date(o.created_at || Date.now()).getTime(),
    customer: {
      fullName: o.customer_name || "",
      email: o.customer_email || "",
      phone: o.customer_phone || "",
      address: o.shipping_address || "",
      ...(o.shipping_state ? { state: String(o.shipping_state) } : {}),
      ...(o.shipping_city ? { city: String(o.shipping_city) } : {}),
      ...(o.shipping_pincode ? { pincode: String(o.shipping_pincode) } : {}),
    },
    items: items.map((it) => ({
      id: String(it.product_id || ""),
      name: it.product_name,
      weight: it.weight || undefined,
      price: Number(it.price) || 0,
      quantity: Number(it.quantity) || 1,
      image: it.image || undefined,
      sku: it.sku || undefined,
    })),
    subtotal: Number(o.subtotal) || 0,
    deliveryCharge: Number(o.delivery_charge) || 0,
    discount: Number(o.discount) || 0,
    totalAmount: Number(o.total_amount) || 0,
    paymentMethod: o.payment_method || "",
    paymentStatus: asPayment(o.payment_status),
    status: asStatus(o.order_status),
    trackingId: o.tracking_id || undefined,
    trackingCourier: o.tracking_courier || undefined,
    notes: o.notes || undefined,
    couponCode: o.coupon_code || undefined,
    razorpayOrderId: o.razorpay_order_id || undefined,
    razorpayPaymentId: o.razorpay_payment_id || undefined,
    needsReview: Boolean(o.needs_review) || undefined,
    reviewReason: o.review_reason || undefined,
  };
}

/* ------------------------------------------------------------- JSON fallback */

export function getCustomOrders(): Order[] {
  try {
    const f = fileOf();
    if (!fs.existsSync(f)) return [];
    const list = JSON.parse(fs.readFileSync(f, "utf-8") || "[]");
    return Array.isArray(list) ? list : [];
  } catch (err: any) {
    console.error("Error reading orders file:", err?.message);
    return [];
  }
}

export function saveCustomOrders(orders: Order[]): void {
  const f = fileOf();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(orders, null, 2), "utf-8");
  fs.renameSync(tmp, f);
}

let fileLock: Promise<unknown> = Promise.resolve();
function withFileLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const run = fileLock.then(fn, fn);
  fileLock = run.catch(() => {});
  return run;
}

/** Sync list for older server code (JSON store only). */
export function getAllOrders(): Order[] {
  return getCustomOrders().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/* -------------------------------------------------------------------- reads */

export async function getOrdersFromDb(): Promise<Order[]> {
  const pool = getDbPool();
  if (pool) {
    const ordersRes = await pool.query("SELECT * FROM orders ORDER BY created_at DESC");
    const itemsRes = await pool.query("SELECT * FROM order_items ORDER BY id ASC");
    const byOrder: Record<string, any[]> = {};
    for (const it of itemsRes.rows) (byOrder[it.order_id] ||= []).push(it);
    return ordersRes.rows.map((row: any) => mapDbRowToOrder(row, byOrder[row.id] || []));
  }
  return getAllOrders();
}

export async function getOrderByIdFromDb(id: string): Promise<Order | null> {
  const clean = String(id || "").trim().replace(/^#/, "").toUpperCase();
  if (!clean) return null;
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT * FROM orders WHERE UPPER(id) = $1 LIMIT 1", [clean]);
    if (!res.rows[0]) return null;
    const items = await pool.query("SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC", [res.rows[0].id]);
    return mapDbRowToOrder(res.rows[0], items.rows);
  }
  return getCustomOrders().find((o) => o.id.replace(/^#/, "").toUpperCase() === clean) || null;
}

export async function getOrderByRazorpayId(razorpayOrderId: string): Promise<Order | null> {
  if (!razorpayOrderId) return null;
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT id FROM orders WHERE razorpay_order_id = $1 LIMIT 1", [razorpayOrderId]);
    return res.rows[0] ? getOrderByIdFromDb(res.rows[0].id) : null;
  }
  return getCustomOrders().find((o) => o.razorpayOrderId === razorpayOrderId) || null;
}

/* ------------------------------------------------------------------- writes */

export type NewOrder = Omit<Order, "id" | "date" | "createdAt"> & { id?: string };

/**
 * Inserts an order. When `razorpayOrderId` is set and an order for it already exists, nothing is inserted
 * and `{ created: false, order: existing }` is returned (idempotent per payment).
 */
export async function insertOrderOnce(data: NewOrder): Promise<{ created: boolean; order: Order }> {
  const id = data.id || newOrderId();
  const pool = getDbPool();
  if (pool) {
    const result = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO orders (
           id, customer_name, customer_email, customer_phone, shipping_address, shipping_state, shipping_city, shipping_pincode,
           subtotal, delivery_charge, discount, total_amount, payment_method, payment_status, order_status, notes,
           coupon_code, razorpay_order_id, razorpay_payment_id, needs_review, review_reason
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
         ON CONFLICT DO NOTHING
         RETURNING *`,
        [
          id,
          data.customer.fullName.trim(),
          data.customer.email?.trim() || null,
          data.customer.phone?.trim() || null,
          data.customer.address?.trim() || "",
          data.customer.state?.trim() || null,
          data.customer.city?.trim() || null,
          data.customer.pincode?.trim() || null,
          data.subtotal,
          data.deliveryCharge,
          data.discount,
          data.totalAmount,
          data.paymentMethod,
          data.paymentStatus,
          data.status,
          data.notes || null,
          data.couponCode || null,
          data.razorpayOrderId || null,
          data.razorpayPaymentId || null,
          Boolean(data.needsReview),
          data.reviewReason || null,
        ]
      );
      if (!res.rows[0]) return null; // conflict: this payment already has an order
      const items: any[] = [];
      for (const it of data.items) {
        const r = await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, weight, sku, price, quantity, image)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [id, it.id, it.name, it.weight || null, it.sku || null, it.price, it.quantity, it.image || null]
        );
        items.push(r.rows[0]);
      }
      return mapDbRowToOrder(res.rows[0], items);
    });
    if (result) return { created: true, order: result };
    const existing = data.razorpayOrderId ? await getOrderByRazorpayId(data.razorpayOrderId) : null;
    if (!existing) throw new Error("Order could not be saved (id conflict).");
    return { created: false, order: existing };
  }

  return withFileLock(() => {
    const all = getCustomOrders();
    if (data.razorpayOrderId) {
      const dup = all.find((o) => o.razorpayOrderId === data.razorpayOrderId);
      if (dup) return { created: false, order: dup };
    }
    const now = new Date();
    const order: Order = { ...data, id, date: fmtOrderDate(now), createdAt: now.getTime() } as Order;
    all.unshift(order);
    saveCustomOrders(all);
    return { created: true, order };
  });
}

/** Kept for older callers. */
export async function addOrderToDb(data: NewOrder): Promise<Order> {
  return (await insertOrderOnce(data)).order;
}

export async function updateOrderStatusInDb(
  id: string,
  status?: OrderStatus,
  paymentStatus?: PaymentStatus,
  tracking?: { trackingId?: string; trackingCourier?: string },
  extra?: { needsReview?: boolean; reviewReason?: string; notes?: string }
): Promise<Order | null> {
  if (status && !(ORDER_STATUSES as readonly string[]).includes(status)) throw new Error("Invalid order status.");
  if (paymentStatus && !(PAYMENT_STATUSES as readonly string[]).includes(paymentStatus)) throw new Error("Invalid payment status.");
  const existing = await getOrderByIdFromDb(id);
  if (!existing) return null;
  const pool = getDbPool();
  if (pool) {
    const sets: string[] = [];
    const values: any[] = [existing.id];
    const add = (col: string, v: any) => {
      values.push(v);
      sets.push(`${col} = $${values.length}`);
    };
    if (status) add("order_status", status);
    if (paymentStatus) add("payment_status", paymentStatus);
    if (tracking?.trackingId !== undefined) add("tracking_id", tracking.trackingId.trim().slice(0, 120) || null);
    if (tracking?.trackingCourier !== undefined) add("tracking_courier", tracking.trackingCourier.trim().slice(0, 80) || null);
    if (extra?.needsReview !== undefined) add("needs_review", extra.needsReview);
    if (extra?.reviewReason !== undefined) add("review_reason", extra.reviewReason || null);
    if (extra?.notes !== undefined) add("notes", extra.notes || null);
    if (!sets.length) return existing;
    await pool.query(`UPDATE orders SET ${sets.join(", ")}, updated_at = NOW() WHERE id = $1`, values);
    return getOrderByIdFromDb(existing.id);
  }
  return withFileLock(() => {
    const all = getCustomOrders();
    const i = all.findIndex((o) => o.id === existing.id);
    if (i < 0) return null;
    const o = { ...all[i] };
    if (status) o.status = status;
    if (paymentStatus) o.paymentStatus = paymentStatus;
    if (tracking?.trackingId !== undefined) o.trackingId = tracking.trackingId.trim() || undefined;
    if (tracking?.trackingCourier !== undefined) o.trackingCourier = tracking.trackingCourier.trim() || undefined;
    if (extra?.needsReview !== undefined) o.needsReview = extra.needsReview || undefined;
    if (extra?.reviewReason !== undefined) o.reviewReason = extra.reviewReason || undefined;
    if (extra?.notes !== undefined) o.notes = extra.notes || undefined;
    all[i] = o;
    saveCustomOrders(all);
    return o;
  });
}

/**
 * Atomic status transition: changes the status only if it is currently `from` (one of).
 * Returns the updated order, or null when another request changed it first.
 */
export async function transitionOrderStatus(id: string, from: OrderStatus[], to: OrderStatus): Promise<Order | null> {
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query(
      "UPDATE orders SET order_status = $2, updated_at = NOW() WHERE id = $1 AND order_status = ANY($3::text[]) RETURNING id",
      [id, to, from]
    );
    return res.rows[0] ? getOrderByIdFromDb(id) : null;
  }
  return withFileLock(() => {
    const all = getCustomOrders();
    const i = all.findIndex((o) => o.id === id);
    if (i < 0 || !from.includes(all[i].status)) return null;
    all[i] = { ...all[i], status: to };
    saveCustomOrders(all);
    return all[i];
  });
}

export async function deleteOrderFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    await pool.query("DELETE FROM order_items WHERE order_id = $1", [id]);
    const res = await pool.query("DELETE FROM orders WHERE id = $1 RETURNING id", [id]);
    return res.rows.length > 0;
  }
  return withFileLock(() => {
    const all = getCustomOrders();
    const next = all.filter((o) => o.id !== id);
    if (next.length === all.length) return false;
    saveCustomOrders(next);
    return true;
  });
}

/** Units sold per product id in the last `days` days (cancelled orders excluded). */
export async function getProductSalesCountMap(days = 7): Promise<Record<string, number>> {
  const map: Record<string, number> = {};
  const sinceMs = Date.now() - days * 86_400_000;
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT oi.product_id AS pid, SUM(oi.quantity) AS sold
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE o.created_at >= to_timestamp($1 / 1000.0) AND o.order_status <> 'Cancelled'
         GROUP BY oi.product_id`,
        [sinceMs]
      );
      for (const r of res.rows) if (r.pid) map[r.pid] = Number(r.sold) || 0;
      return map;
    } catch (err: any) {
      console.warn("sales count query failed:", err?.message);
      return map;
    }
  }
  for (const o of getCustomOrders()) {
    if (o.status === "Cancelled" || (o.createdAt || 0) < sinceMs) continue;
    for (const it of o.items || []) if (it.id) map[it.id] = (map[it.id] || 0) + (Number(it.quantity) || 1);
  }
  return map;
}
