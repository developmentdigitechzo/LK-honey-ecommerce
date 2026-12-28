import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { Order, OrderStatus, PaymentStatus } from "@/types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/types";
import type { PoolClient } from "pg";
import { getDbPool, withTransaction } from "./db";
import { dataDir, assertFileStoreWritable } from "./data-dir";
import { readJsonFileStrict } from "./json-file";
import { kvGet, kvPut } from "./kv-store";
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
    ...(o.customer_id ? { customerId: String(o.customer_id) } : {}),
    ...(o.stock_deducted === true || o.stock_deducted === false ? { stockDeducted: o.stock_deducted } : {}),
    ...(o.idempotency_key ? { idempotencyKey: String(o.idempotency_key) } : {}),
    ...(o.is_demo === true ? { demo: true } : {}),
  };
}

/* ------------------------------------------------------------- JSON fallback */

/** Reads the JSON order file. A corrupted file throws (never treated as empty, so it is never overwritten). */
export function getCustomOrders(): Order[] {
  const list = readJsonFileStrict<unknown>(fileOf(), []);
  if (!Array.isArray(list)) throw new Error(`Orders file ${fileOf()} does not contain a list.`);
  return list as Order[];
}

export function saveCustomOrders(orders: Order[]): void {
  assertFileStoreWritable();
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

/**
 * Orders of one customer account: matched by customer id, and ALSO by email when `verifiedEmail` is given (exact,
 * case-insensitive). Pass only an email the account has proven (see verifiedEmailOf in customers-store): an
 * unverified password sign-up must never see someone else's guest orders just because it typed their email.
 */
export async function getOrdersForCustomer(customerId: string, verifiedEmail: string = ""): Promise<Order[]> {
  const e = String(verifiedEmail || "").trim().toLowerCase();
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query(
      "SELECT * FROM orders WHERE customer_id = $1 OR ($2 <> '' AND LOWER(customer_email) = $2) ORDER BY created_at DESC LIMIT 200",
      [customerId, e]
    );
    if (!res.rows.length) return [];
    const ids = res.rows.map((r: any) => r.id);
    const items = await pool.query("SELECT * FROM order_items WHERE order_id = ANY($1::text[]) ORDER BY id ASC", [ids]);
    const byOrder: Record<string, any[]> = {};
    for (const it of items.rows) (byOrder[it.order_id] ||= []).push(it);
    return res.rows.map((row: any) => mapDbRowToOrder(row, byOrder[row.id] || []));
  }
  return getAllOrders().filter(
    (o) => (o.customerId && o.customerId === customerId) || (!!e && (o.customer?.email || "").trim().toLowerCase() === e)
  );
}

export async function getOrderByIdempotencyKey(key: string): Promise<Order | null> {
  if (!key) return null;
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT id FROM orders WHERE idempotency_key = $1 LIMIT 1", [key]);
    return res.rows[0] ? getOrderByIdFromDb(res.rows[0].id) : null;
  }
  return getCustomOrders().find((o) => o.idempotencyKey === key) || null;
}

/** Cash-on-delivery orders of this phone (last 10 digits) that are still open and unpaid. */
export async function countOpenUnpaidCodOrders(phone: string): Promise<number> {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return 0;
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query(
      `SELECT COUNT(*)::int AS n FROM orders
       WHERE RIGHT(REGEXP_REPLACE(COALESCE(customer_phone, ''), '\\D', '', 'g'), 10) = $1
         AND payment_method = 'Cash on Delivery' AND payment_status = 'Pending'
         AND order_status NOT IN ('Delivered', 'Cancelled')`,
      [digits]
    );
    return res.rows[0]?.n || 0;
  }
  return getCustomOrders().filter(
    (o) =>
      (o.customer?.phone || "").replace(/\D/g, "").slice(-10) === digits &&
      o.paymentMethod === "Cash on Delivery" &&
      o.paymentStatus === "Pending" &&
      o.status !== "Delivered" &&
      o.status !== "Cancelled"
  ).length;
}

/* ------------------------------------------------------------- tombstones */
// An order deleted by an admin must never be re-created by a late webhook / verify-payment retry.
const TOMBSTONES = "deleted_orders";

export async function isRazorpayOrderTombstoned(razorpayOrderId: string): Promise<boolean> {
  if (!razorpayOrderId) return false;
  return !!(await kvGet(TOMBSTONES, `rzp:${razorpayOrderId}`.slice(0, 120)));
}

async function writeTombstone(order: Order): Promise<void> {
  const at = new Date().toISOString();
  await kvPut(TOMBSTONES, { id: `order:${order.id}`.slice(0, 120), orderId: order.id, at });
  if (order.razorpayOrderId) {
    await kvPut(TOMBSTONES, { id: `rzp:${order.razorpayOrderId}`.slice(0, 120), orderId: order.id, at });
  }
}

/* ------------------------------------------------------------------- writes */

export type NewOrder = Omit<Order, "id" | "date" | "createdAt"> & { id?: string };

/**
 * Inserts an order. When `razorpayOrderId` is set and an order for it already exists, nothing is inserted
 * and `{ created: false, order: existing }` is returned (idempotent per payment).
 */
/**
 * Postgres insert of one order + items on the given transaction client.
 * Returns null on a conflict (same Razorpay order id or idempotency key already has an order).
 */
export async function insertOrderRow(client: PoolClient, id: string, data: NewOrder): Promise<Order | null> {
  const res = await client.query(
        `INSERT INTO orders (
           id, customer_name, customer_email, customer_phone, shipping_address, shipping_state, shipping_city, shipping_pincode,
           subtotal, delivery_charge, discount, total_amount, payment_method, payment_status, order_status, notes,
           coupon_code, razorpay_order_id, razorpay_payment_id, needs_review, review_reason,
           customer_id, stock_deducted, idempotency_key
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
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
          data.customerId || null,
          typeof data.stockDeducted === "boolean" ? data.stockDeducted : null,
          data.idempotencyKey || null,
        ]
      );
      if (!res.rows[0]) return null; // conflict: this payment / idempotency key already has an order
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
}

/** The order that already holds this Razorpay order id / idempotency key (after an insert conflict). */
export async function findConflictingOrder(data: NewOrder): Promise<Order | null> {
  return (
    (data.razorpayOrderId ? await getOrderByRazorpayId(data.razorpayOrderId) : null) ||
    (data.idempotencyKey ? await getOrderByIdempotencyKey(data.idempotencyKey) : null)
  );
}

export async function insertOrderOnce(data: NewOrder): Promise<{ created: boolean; order: Order }> {
  const id = data.id || newOrderId();
  const pool = getDbPool();
  if (pool) {
    const result = await withTransaction((client) => insertOrderRow(client, id, data));
    if (result) return { created: true, order: result };
    const existing = await findConflictingOrder(data);
    if (!existing) throw new Error("Order could not be saved (id conflict).");
    return { created: false, order: existing };
  }

  return withFileLock(() => {
    const all = getCustomOrders();
    const dup = all.find(
      (o) =>
        (data.razorpayOrderId && o.razorpayOrderId === data.razorpayOrderId) ||
        (data.idempotencyKey && o.idempotencyKey === data.idempotencyKey)
    );
    if (dup) return { created: false, order: dup };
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
  extra?: { needsReview?: boolean; reviewReason?: string; notes?: string; stockDeducted?: boolean; sideEffectsDone?: boolean }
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
    if (extra?.stockDeducted !== undefined) add("stock_deducted", extra.stockDeducted);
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
    if (extra?.stockDeducted !== undefined) o.stockDeducted = extra.stockDeducted;
    if (extra?.sideEffectsDone !== undefined) o.sideEffectsDone = extra.sideEffectsDone;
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
  const existing = await getOrderByIdFromDb(id);
  if (existing) await writeTombstone(existing);
  if (existing) id = existing.id;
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

/** Demo orders (npm run db:seed-demo) use this id prefix; they never count towards anything shown on the storefront. */
export const DEMO_ORDER_PREFIX = "DEMO-";
export const isDemoOrderId = (id: unknown) => String(id || "").toUpperCase().startsWith(DEMO_ORDER_PREFIX);

/**
 * Units sold per product id in the last `days` days (cancelled orders and demo orders excluded).
 * `settledOnly` counts only orders that really happened: payment Paid, or fulfilment Delivered (a COD order that was
 * delivered). Unpaid COD orders and failed / pending online payments never count (used for the "most ordered" label).
 */
export async function getProductSalesCountMap(days = 7, opts: { settledOnly?: boolean } = {}): Promise<Record<string, number>> {
  const map: Record<string, number> = {};
  const sinceMs = Date.now() - days * 86_400_000;
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT oi.product_id AS pid, SUM(oi.quantity) AS sold
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE o.created_at >= to_timestamp($1 / 1000.0) AND o.order_status <> 'Cancelled' AND UPPER(o.id) NOT LIKE 'DEMO-%'
           ${opts.settledOnly ? "AND (o.payment_status = 'Paid' OR o.order_status = 'Delivered')" : ""}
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
    if (o.status === "Cancelled" || (o.createdAt || 0) < sinceMs || o.demo || isDemoOrderId(o.id)) continue;
    if (opts.settledOnly && o.paymentStatus !== "Paid" && o.status !== "Delivered") continue;
    for (const it of o.items || []) if (it.id) map[it.id] = (map[it.id] || 0) + (Number(it.quantity) || 1);
  }
  return map;
}
