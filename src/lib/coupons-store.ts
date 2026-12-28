import crypto from "crypto";
import type { PoolClient } from "pg";
import { getDbPool, withTransaction } from "./db";
import { kvGet, kvInsertIfAbsent, kvList, kvPut, kvDelete } from "./kv-store";
import { MAX_MONEY, parseMoney } from "./validation";

/** A rejected coupon input: the message is safe to show to the admin. */
export class CouponInputError extends Error {}

/**
 * Coupons. No coupon exists until the admin creates one (the client has not defined any offers).
 *  - PostgreSQL: `coupons` + `coupon_redemptions` tables (db/schema.sql).
 *  - No database: lk_kv JSON collections "coupons" / "coupon_redemptions" (dev only).
 *
 * Limits: usageLimit (total paid orders), perCustomerLimit (paid orders per phone/email).
 * Checked when pricing a cart, and enforced atomically when a PAID order is recorded (redeemCoupon).
 */
export interface Coupon {
  id: string;
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  expiresAt?: string;
  /** Category slugs this coupon is limited to. Empty/undefined = applies to the whole cart. */
  applicableCategories?: string[];
  status: "Active" | "Inactive";
  /** Max paid orders in total. null/undefined = unlimited. */
  usageLimit?: number | null;
  /** Max paid orders per customer (phone/email). null/undefined = unlimited. */
  perCustomerLimit?: number | null;
  usedCount?: number;
  createdAt: number;
  /** Listed publicly (GET /api/coupons without a code). Default false: codes stay private unless the admin opts in. */
  showOnSite?: boolean;
  /** Not valid before this moment. A date-only value ("YYYY-MM-DD") means 00:00 IST that day. */
  startsAt?: string;
  /** Demo row from `npm run db:seed-demo` (purged by `npm run db:purge-demo`). Never set on real data. */
  demo?: boolean;
}

export interface CouponLine {
  categorySlug?: string;
  lineTotal: number;
}

export type CouponCheck = { valid: boolean; discount: number; coupon?: Coupon; error?: string };

const C = "coupons";
const R = "coupon_redemptions";

/** Stable per-customer key: last 10 phone digits, else the lower-cased email. */
export function customerKey(phone?: string, email?: string): string {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length === 10) return `p:${digits}`;
  const e = String(email || "").trim().toLowerCase();
  return e ? `e:${e}` : "";
}

/** Both identity keys of a customer: a redemption counts against the phone AND the email. */
export function customerKeys(phone?: string, email?: string): { phoneKey: string; emailKey: string } {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  return { phoneKey: digits.length === 10 ? digits : "", emailKey: String(email || "").trim().toLowerCase().slice(0, 200) };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Coupon dates are entered as calendar days in India. "2026-12-16" as an expiry means the END of that day IST
 * (23:59:59.999 +05:30); as a start date it means the START of that day IST. Full timestamps are kept as given.
 */
export function couponDateMs(value: string | undefined | null, edge: "start" | "end"): number | null {
  const v = String(value || "").trim();
  if (!v) return null;
  const ms = DATE_ONLY.test(v) ? Date.parse(`${v}T${edge === "end" ? "23:59:59.999" : "00:00:00.000"}+05:30`) : Date.parse(v);
  return Number.isNaN(ms) ? null : ms;
}

/** Normalises an admin-entered date to an ISO timestamp (see couponDateMs). Empty -> undefined. */
export function normalizeCouponDate(value: unknown, edge: "start" | "end"): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const ms = couponDateMs(String(value), edge);
  return ms === null ? undefined : new Date(ms).toISOString();
}

const posIntOrNull = (v: unknown): number | null => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== "" && Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
};

/**
 * Pure coupon rule check. `usage` (optional) = how often it was already used in total / by this customer.
 */
export function evaluateCoupon(
  coupon: Coupon,
  subtotal: number,
  lines?: CouponLine[],
  usage?: { total: number; byCustomer: number }
): CouponCheck {
  if (coupon.status !== "Active") {
    return { valid: false, discount: 0, error: `Coupon '${coupon.code}' is no longer active.` };
  }
  const exp = couponDateMs(coupon.expiresAt, "end");
  if (exp !== null && exp < Date.now()) {
    return { valid: false, discount: 0, error: `Coupon '${coupon.code}' has expired.` };
  }
  const start = couponDateMs(coupon.startsAt, "start");
  if (start !== null && start > Date.now()) {
    return { valid: false, discount: 0, error: `Coupon '${coupon.code}' is not active yet.` };
  }
  const total = usage?.total ?? coupon.usedCount ?? 0;
  if (coupon.usageLimit && total >= coupon.usageLimit) {
    return { valid: false, discount: 0, error: `Coupon '${coupon.code}' has reached its usage limit.` };
  }
  if (coupon.perCustomerLimit && usage && usage.byCustomer >= coupon.perCustomerLimit) {
    return { valid: false, discount: 0, error: `You have already used coupon '${coupon.code}'.` };
  }
  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      discount: 0,
      error: `Coupon '${coupon.code}' needs a minimum order of ₹${coupon.minOrderValue} (add ₹${Math.ceil(coupon.minOrderValue - subtotal)} more).`,
    };
  }

  let base = subtotal;
  const scope = (coupon.applicableCategories || []).filter(Boolean);
  if (scope.length > 0) {
    base = (lines || []).filter((l) => l.categorySlug && scope.includes(l.categorySlug)).reduce((s, l) => s + l.lineTotal, 0);
    if (base <= 0) {
      return { valid: false, discount: 0, error: `Coupon '${coupon.code}' is only valid on selected categories.` };
    }
  }

  let discount = coupon.discountType === "fixed" ? coupon.discountValue : Math.round((base * coupon.discountValue) / 100);
  if (coupon.discountType === "percentage" && coupon.maxDiscount && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
  discount = Math.max(0, Math.min(base, Math.round(discount * 100) / 100));
  return { valid: true, discount, coupon };
}

export function mapDbRowToCoupon(row: any): Coupon {
  return {
    id: String(row.id),
    code: String(row.code).toUpperCase(),
    description: row.description || "",
    discountType: row.discount_type === "percentage" ? "percentage" : "fixed",
    discountValue: Number(row.discount_value) || 0,
    minOrderValue: Number(row.min_order_value) || 0,
    maxDiscount: row.max_discount ? Number(row.max_discount) : undefined,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : undefined,
    applicableCategories: Array.isArray(row.applicable_categories)
      ? row.applicable_categories
      : row.applicable_categories
      ? String(row.applicable_categories).split(",").map((c: string) => c.trim()).filter(Boolean)
      : undefined,
    status: row.status === "Inactive" ? "Inactive" : "Active",
    usageLimit: posIntOrNull(row.usage_limit),
    perCustomerLimit: posIntOrNull(row.per_customer_limit),
    usedCount: Number(row.used_count) || 0,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    showOnSite: row.show_on_site === true,
    startsAt: row.starts_at ? new Date(row.starts_at).toISOString() : undefined,
    ...(row.is_demo === true ? { demo: true } : {}),
  };
}

async function setCouponStartsAt(id: string, startsAt?: string): Promise<void> {
  const pool = getDbPool();
  if (pool) await pool.query("UPDATE coupons SET starts_at = $2 WHERE id = $1", [id, startsAt ?? null]);
}

export interface CouponInput {
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  expiresAt?: string;
  applicableCategories?: string[];
  status?: "Active" | "Inactive";
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
  showOnSite?: boolean;
  startsAt?: string;
}

const blank = (v: unknown) => v === undefined || v === null || v === "";

/**
 * Validates an admin coupon input. `partial` (updates) only checks the fields that were supplied; the update path then
 * re-validates the whole merged coupon (so changing only the type cannot turn a fixed 500 into 500%).
 * Returns a user-facing message, or null when fine.
 */
export function validateCouponInput(data: Partial<CouponInput>, partial = false): string | null {
  const d: any = data;
  if (!partial || d.code !== undefined) {
    const code = String(d.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return "Coupon code must be 3–30 letters, numbers, - or _.";
  }
  if (!blank(d.discountType) && d.discountType !== "fixed" && d.discountType !== "percentage") {
    return "Discount type must be a fixed amount or a percentage.";
  }
  if (!partial || d.discountValue !== undefined) {
    const v = parseMoney(d.discountValue);
    if (v === null || !(v > 0)) return `Discount value must be a number above zero and at most ${MAX_MONEY.toLocaleString("en-IN")}.`;
    if ((d.discountType || "fixed") === "percentage" && v > 100) return "Percentage discount cannot exceed 100%.";
  }
  if (!blank(d.minOrderValue) && parseMoney(d.minOrderValue) === null) return `Minimum order must be a number from 0 to ${MAX_MONEY.toLocaleString("en-IN")}.`;
  if (!blank(d.maxDiscount) && parseMoney(d.maxDiscount) === null) return `Maximum discount must be a number from 0 to ${MAX_MONEY.toLocaleString("en-IN")}.`;
  for (const [key, label] of [["usageLimit", "Usage limit"], ["perCustomerLimit", "Per-customer limit"]] as const) {
    if (blank(d[key])) continue;
    const n = Number(d[key]);
    if (!Number.isInteger(n) || n < 0 || n > MAX_MONEY) return `${label} must be a whole number (empty = unlimited).`;
  }
  const startMs = blank(d.startsAt) ? null : couponDateMs(String(d.startsAt), "start");
  const endMs = blank(d.expiresAt) ? null : couponDateMs(String(d.expiresAt), "end");
  if (!blank(d.startsAt) && startMs === null) return "Start date is not a valid date.";
  if (!blank(d.expiresAt) && endMs === null) return "Expiry date is not a valid date.";
  if (startMs !== null && endMs !== null && endMs < startMs) return "The expiry date is before the start date: the coupon could never be used.";
  return null;
}

/* ------------------------------------------------------------------ reads */

export async function getAllCouponsFromDb(): Promise<Coupon[]> {
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT * FROM coupons ORDER BY created_at DESC");
    return res.rows.map(mapDbRowToCoupon);
  }
  return (await kvList<any>(C)).map((c) => ({ ...c })).sort((a, b) => b.createdAt - a.createdAt) as Coupon[];
}

export async function getCouponByCode(code: string): Promise<Coupon | null> {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return null;
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT * FROM coupons WHERE UPPER(code) = $1", [normalized]);
    return res.rows[0] ? mapDbRowToCoupon(res.rows[0]) : null;
  }
  return ((await kvList<any>(C)).find((c) => c.code === normalized) as Coupon) || null;
}

type Keys = { phoneKey: string; emailKey: string };

const USAGE_SQL =
  "SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ($2 <> '' AND phone_key = $2) OR ($3 <> '' AND email_key = $3))::int AS mine FROM coupon_redemptions WHERE code = $1";

/** Keys of a stored JSON redemption (older entries only have `customerKey`). */
function keysOfRedemption(x: any): Keys {
  const legacy = String(x?.customerKey || "");
  return {
    phoneKey: x?.phoneKey ?? (legacy.startsWith("p:") ? legacy.slice(2) : ""),
    emailKey: x?.emailKey ?? (legacy.startsWith("e:") ? legacy.slice(2) : ""),
  };
}
const sameCustomer = (a: Keys, b: Keys) => (!!a.phoneKey && a.phoneKey === b.phoneKey) || (!!a.emailKey && a.emailKey === b.emailKey);

async function usageOf(code: string, keys: Keys): Promise<{ total: number; byCustomer: number }> {
  const pool = getDbPool();
  if (pool) {
    const r = await pool.query(USAGE_SQL, [code, keys.phoneKey, keys.emailKey]);
    return { total: r.rows[0]?.total || 0, byCustomer: r.rows[0]?.mine || 0 };
  }
  const all = (await kvList<any>(R)).filter((x) => x.code === code);
  return { total: all.length, byCustomer: all.filter((x) => sameCustomer(keysOfRedemption(x), keys)).length };
}

/** Validates a code for a cart (server prices). `customer` enables the per-customer limit. */
export async function validateCouponInDb(
  code: string,
  subtotal: number,
  lines?: CouponLine[],
  customer?: { phone?: string; email?: string }
): Promise<CouponCheck> {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return { valid: false, discount: 0, error: "Please enter a coupon code." };
  const coupon = await getCouponByCode(normalized);
  if (!coupon) return { valid: false, discount: 0, error: `Invalid coupon code '${normalized.length > 24 ? `${normalized.slice(0, 24)}…` : normalized}'.` };
  const usage = await usageOf(coupon.code, customerKeys(customer?.phone, customer?.email));
  return evaluateCoupon(coupon, subtotal, lines, usage);
}

/* ----------------------------------------------------------------- writes */

export async function addCouponToDb(data: CouponInput): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  const err = validateCouponInput(data);
  if (err) return { success: false, error: err };
  const coupon: Coupon = {
    id: `coup-${crypto.randomUUID()}`,
    code: data.code.trim().toUpperCase(),
    description: String(data.description || "").slice(0, 200),
    discountType: data.discountType === "percentage" ? "percentage" : "fixed",
    discountValue: Number(data.discountValue),
    minOrderValue: Number(data.minOrderValue) || 0,
    maxDiscount: Number(data.maxDiscount) > 0 ? Number(data.maxDiscount) : undefined,
    expiresAt: normalizeCouponDate(data.expiresAt, "end"),
    startsAt: normalizeCouponDate(data.startsAt, "start"),
    applicableCategories: (data.applicableCategories || []).filter(Boolean),
    status: data.status === "Inactive" ? "Inactive" : "Active",
    usageLimit: posIntOrNull(data.usageLimit),
    perCustomerLimit: posIntOrNull(data.perCustomerLimit),
    usedCount: 0,
    createdAt: Date.now(),
    showOnSite: data.showOnSite === true,
  };
  if (await getCouponByCode(coupon.code)) return { success: false, error: `Coupon code '${coupon.code}' already exists.` };
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, max_discount, expires_at,
         applicable_categories, status, usage_limit, per_customer_limit, used_count, show_on_site)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,0,$13) RETURNING *`,
      [
        coupon.id, coupon.code, coupon.description, coupon.discountType, coupon.discountValue, coupon.minOrderValue,
        coupon.maxDiscount ?? null, coupon.expiresAt ?? null,
        coupon.applicableCategories?.length ? coupon.applicableCategories.join(",") : null,
        coupon.status, coupon.usageLimit, coupon.perCustomerLimit, coupon.showOnSite === true,
      ]
    );
    const saved = mapDbRowToCoupon(res.rows[0]);
    if (coupon.startsAt) await setCouponStartsAt(saved.id, coupon.startsAt);
    return { success: true, coupon: { ...saved, startsAt: coupon.startsAt } };
  }
  await kvPut(C, coupon as any);
  return { success: true, coupon };
}

export async function updateCouponInDb(id: string, updates: Partial<Coupon>): Promise<Coupon | null> {
  const err = validateCouponInput(updates as any, true);
  if (err) throw new CouponInputError(err);
  const pool = getDbPool();
  const current = pool
    ? (await pool.query("SELECT * FROM coupons WHERE id = $1", [id])).rows.map(mapDbRowToCoupon)[0]
    : ((await kvGet<any>(C, id)) as Coupon | null);
  if (!current) return null;
  const next: Coupon = {
    ...current,
    code: updates.code !== undefined ? updates.code.trim().toUpperCase() : current.code,
    description: updates.description !== undefined ? String(updates.description).slice(0, 200) : current.description,
    discountType: updates.discountType ? (updates.discountType === "percentage" ? "percentage" : "fixed") : current.discountType,
    discountValue: updates.discountValue !== undefined ? Number(updates.discountValue) : current.discountValue,
    minOrderValue: updates.minOrderValue !== undefined ? Number(updates.minOrderValue) || 0 : current.minOrderValue,
    maxDiscount: updates.maxDiscount !== undefined ? (Number(updates.maxDiscount) > 0 ? Number(updates.maxDiscount) : undefined) : current.maxDiscount,
    expiresAt: updates.expiresAt !== undefined ? normalizeCouponDate(updates.expiresAt, "end") : current.expiresAt,
    startsAt: updates.startsAt !== undefined ? normalizeCouponDate(updates.startsAt, "start") : current.startsAt,
    showOnSite: updates.showOnSite !== undefined ? updates.showOnSite === true : current.showOnSite === true,
    applicableCategories: updates.applicableCategories !== undefined ? updates.applicableCategories.filter(Boolean) : current.applicableCategories,
    status: updates.status ? (updates.status === "Inactive" ? "Inactive" : "Active") : current.status,
    usageLimit: updates.usageLimit !== undefined ? posIntOrNull(updates.usageLimit) : current.usageLimit,
    perCustomerLimit: updates.perCustomerLimit !== undefined ? posIntOrNull(updates.perCustomerLimit) : current.perCustomerLimit,
  };
  // The merged result must be valid as a whole, and a rename must not collide with another coupon.
  const mergedErr = validateCouponInput(next);
  if (mergedErr) throw new CouponInputError(mergedErr);
  if (next.code !== current.code) {
    const clash = await getCouponByCode(next.code);
    if (clash && clash.id !== id) throw new CouponInputError(`Coupon code '${next.code}' already exists.`);
  }
  if (pool) {
    const res = await pool.query(
      `UPDATE coupons SET code=$2, description=$3, discount_type=$4, discount_value=$5, min_order_value=$6, max_discount=$7,
         expires_at=$8, applicable_categories=$9, status=$10, usage_limit=$11, per_customer_limit=$12, show_on_site=$13, updated_at=NOW()
       WHERE id=$1 RETURNING *`,
      [
        id, next.code, next.description, next.discountType, next.discountValue, next.minOrderValue, next.maxDiscount ?? null,
        next.expiresAt ?? null, next.applicableCategories?.length ? next.applicableCategories.join(",") : null,
        next.status, next.usageLimit ?? null, next.perCustomerLimit ?? null, next.showOnSite === true,
      ]
    );
    if (!res.rows[0]) return null;
    await setCouponStartsAt(id, next.startsAt);
    return { ...mapDbRowToCoupon(res.rows[0]), startsAt: next.startsAt };
  }
  await kvPut(C, next as any);
  return next;
}

export async function deleteCouponFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("DELETE FROM coupons WHERE id = $1", [id]);
    return (res.rowCount || 0) > 0;
  }
  return kvDelete(C, id);
}

/**
 * Records that a PAID order used a coupon. Atomic and idempotent per order:
 * Postgres locks the coupon row, re-checks the total and per-customer limits and inserts the redemption
 * (order_id is the primary key, so a retried webhook cannot count twice).
 * Returns ok:false with a reason when a limit was exceeded in the meantime (caller flags the order).
 */
export async function redeemCoupon(
  code: string,
  orderId: string,
  customer: { phone?: string; email?: string }
): Promise<{ ok: true; already?: boolean } | { ok: false; error: string }> {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return { ok: true };
  if (getDbPool()) {
    return withTransaction((client) => redeemCouponWithClient(client, normalized, orderId, customer));
  }
  const key = customerKey(customer.phone, customer.email);
  const keys = customerKeys(customer.phone, customer.email);
  // JSON (dev): single process, so check-then-insert is safe enough; the insert itself is first-wins per order.
  const coupon = await getCouponByCode(normalized);
  if (!coupon) return { ok: false, error: `Coupon ${normalized} no longer exists.` };
  if (await kvGet(R, orderId)) return { ok: true, already: true };
  const usage = await usageOf(coupon.code, keys);
  if (coupon.usageLimit && usage.total >= coupon.usageLimit) return { ok: false, error: `Coupon ${coupon.code} usage limit reached.` };
  if (coupon.perCustomerLimit && (keys.phoneKey || keys.emailKey) && usage.byCustomer >= coupon.perCustomerLimit) {
    return { ok: false, error: `Coupon ${coupon.code} already used by this customer.` };
  }
  const created = await kvInsertIfAbsent(R, { id: orderId, code: coupon.code, customerKey: key, ...keys, at: new Date().toISOString() });
  if (!created) return { ok: true, already: true };
  await kvPut(C, { ...(coupon as any), usedCount: (coupon.usedCount || 0) + 1 });
  return { ok: true };
}

/** Postgres redemption on an open transaction (coupon row locked FOR UPDATE). See redeemCoupon. */
export async function redeemCouponWithClient(
  client: PoolClient,
  code: string,
  orderId: string,
  customer: { phone?: string; email?: string }
): Promise<{ ok: true; already?: boolean } | { ok: false; error: string }> {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return { ok: true };
  const key = customerKey(customer.phone, customer.email);
  const keys = customerKeys(customer.phone, customer.email);
  const cr = await client.query("SELECT * FROM coupons WHERE UPPER(code) = $1 FOR UPDATE", [normalized]);
  if (!cr.rows[0]) return { ok: false as const, error: `Coupon ${normalized} no longer exists.` };
  const coupon = mapDbRowToCoupon(cr.rows[0]);
  const dup = await client.query("SELECT 1 FROM coupon_redemptions WHERE order_id = $1", [orderId]);
  if (dup.rows.length) return { ok: true as const, already: true };
  const u = await client.query(USAGE_SQL, [coupon.code, keys.phoneKey, keys.emailKey]);
  const total = u.rows[0]?.total || 0;
  const mine = u.rows[0]?.mine || 0;
  if (coupon.usageLimit && total >= coupon.usageLimit) return { ok: false as const, error: `Coupon ${coupon.code} usage limit reached.` };
  if (coupon.perCustomerLimit && (keys.phoneKey || keys.emailKey) && mine >= coupon.perCustomerLimit) {
    return { ok: false as const, error: `Coupon ${coupon.code} already used by this customer.` };
  }
  await client.query(
    "INSERT INTO coupon_redemptions (order_id, code, customer_key, phone_key, email_key) VALUES ($1, $2, $3, $4, $5)",
    [orderId, coupon.code, key, keys.phoneKey || null, keys.emailKey || null]
  );
  await client.query("UPDATE coupons SET used_count = used_count + 1, updated_at = NOW() WHERE id = $1", [coupon.id]);
  return { ok: true as const };
}

/**
 * Gives a coupon use back (the order was cancelled or deleted). Idempotent: only an existing redemption
 * for this order is removed, and the counter goes down once.
 */
export async function releaseCouponRedemption(orderId: string): Promise<boolean> {
  if (!orderId) return false;
  if (getDbPool()) {
    return withTransaction(async (client) => {
      const del = await client.query("DELETE FROM coupon_redemptions WHERE order_id = $1 RETURNING code", [orderId]);
      if (!del.rows[0]) return false;
      await client.query("UPDATE coupons SET used_count = GREATEST(used_count - 1, 0), updated_at = NOW() WHERE UPPER(code) = $1", [
        String(del.rows[0].code).toUpperCase(),
      ]);
      return true;
    });
  }
  const r = await kvGet<any>(R, orderId);
  if (!r) return false;
  if (!(await kvDelete(R, orderId))) return false;
  const coupon = await getCouponByCode(r.code);
  if (coupon) await kvPut(C, { ...(coupon as any), usedCount: Math.max(0, (coupon.usedCount || 0) - 1) });
  return true;
}
