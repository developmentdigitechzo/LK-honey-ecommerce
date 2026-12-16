import { getDbPool, withTransaction } from "./db";
import { kvGet, kvInsertIfAbsent, kvList, kvPut, kvDelete } from "./kv-store";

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
  if (coupon.expiresAt) {
    const exp = new Date(coupon.expiresAt).getTime();
    if (!Number.isNaN(exp) && exp < Date.now()) {
      return { valid: false, discount: 0, error: `Coupon '${coupon.code}' has expired.` };
    }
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
  };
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
}

export function validateCouponInput(data: Partial<CouponInput>, partial = false): string | null {
  if (!partial || data.code !== undefined) {
    const code = String(data.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return "Coupon code must be 3–30 letters, numbers, - or _.";
  }
  if (!partial || data.discountValue !== undefined) {
    const v = Number(data.discountValue);
    if (!(v > 0)) return "Discount value must be greater than zero.";
    if ((data.discountType || "fixed") === "percentage" && v > 100) return "Percentage discount cannot exceed 100%.";
  }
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

async function usageOf(code: string, key: string): Promise<{ total: number; byCustomer: number }> {
  const pool = getDbPool();
  if (pool) {
    const r = await pool.query(
      "SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE customer_key = $2 AND $2 <> '')::int AS mine FROM coupon_redemptions WHERE code = $1",
      [code, key]
    );
    return { total: r.rows[0]?.total || 0, byCustomer: r.rows[0]?.mine || 0 };
  }
  const all = (await kvList<any>(R)).filter((x) => x.code === code);
  return { total: all.length, byCustomer: key ? all.filter((x) => x.customerKey === key).length : 0 };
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
  if (!coupon) return { valid: false, discount: 0, error: `Invalid coupon code '${normalized}'.` };
  const usage = await usageOf(coupon.code, customerKey(customer?.phone, customer?.email));
  return evaluateCoupon(coupon, subtotal, lines, usage);
}

/* ----------------------------------------------------------------- writes */

export async function addCouponToDb(data: CouponInput): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  const err = validateCouponInput(data);
  if (err) return { success: false, error: err };
  const coupon: Coupon = {
    id: `coup-${Date.now().toString(36)}`,
    code: data.code.trim().toUpperCase(),
    description: String(data.description || "").slice(0, 200),
    discountType: data.discountType === "percentage" ? "percentage" : "fixed",
    discountValue: Number(data.discountValue),
    minOrderValue: Number(data.minOrderValue) || 0,
    maxDiscount: Number(data.maxDiscount) > 0 ? Number(data.maxDiscount) : undefined,
    expiresAt: data.expiresAt || undefined,
    applicableCategories: (data.applicableCategories || []).filter(Boolean),
    status: data.status === "Inactive" ? "Inactive" : "Active",
    usageLimit: posIntOrNull(data.usageLimit),
    perCustomerLimit: posIntOrNull(data.perCustomerLimit),
    usedCount: 0,
    createdAt: Date.now(),
  };
  if (await getCouponByCode(coupon.code)) return { success: false, error: `Coupon code '${coupon.code}' already exists.` };
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query(
      `INSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, max_discount, expires_at,
         applicable_categories, status, usage_limit, per_customer_limit, used_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,0) RETURNING *`,
      [
        coupon.id, coupon.code, coupon.description, coupon.discountType, coupon.discountValue, coupon.minOrderValue,
        coupon.maxDiscount ?? null, coupon.expiresAt ?? null,
        coupon.applicableCategories?.length ? coupon.applicableCategories.join(",") : null,
        coupon.status, coupon.usageLimit, coupon.perCustomerLimit,
      ]
    );
    return { success: true, coupon: mapDbRowToCoupon(res.rows[0]) };
  }
  await kvPut(C, coupon as any);
  return { success: true, coupon };
}

export async function updateCouponInDb(id: string, updates: Partial<Coupon>): Promise<Coupon | null> {
  const err = validateCouponInput(updates as any, true);
  if (err) throw new Error(err);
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
    expiresAt: updates.expiresAt !== undefined ? updates.expiresAt || undefined : current.expiresAt,
    applicableCategories: updates.applicableCategories !== undefined ? updates.applicableCategories.filter(Boolean) : current.applicableCategories,
    status: updates.status ? (updates.status === "Inactive" ? "Inactive" : "Active") : current.status,
    usageLimit: updates.usageLimit !== undefined ? posIntOrNull(updates.usageLimit) : current.usageLimit,
    perCustomerLimit: updates.perCustomerLimit !== undefined ? posIntOrNull(updates.perCustomerLimit) : current.perCustomerLimit,
  };
  if (pool) {
    const res = await pool.query(
      `UPDATE coupons SET code=$2, description=$3, discount_type=$4, discount_value=$5, min_order_value=$6, max_discount=$7,
         expires_at=$8, applicable_categories=$9, status=$10, usage_limit=$11, per_customer_limit=$12, updated_at=NOW()
       WHERE id=$1 RETURNING *`,
      [
        id, next.code, next.description, next.discountType, next.discountValue, next.minOrderValue, next.maxDiscount ?? null,
        next.expiresAt ?? null, next.applicableCategories?.length ? next.applicableCategories.join(",") : null,
        next.status, next.usageLimit ?? null, next.perCustomerLimit ?? null,
      ]
    );
    return res.rows[0] ? mapDbRowToCoupon(res.rows[0]) : null;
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
  const key = customerKey(customer.phone, customer.email);
  if (getDbPool()) {
    return withTransaction(async (client) => {
      const cr = await client.query("SELECT * FROM coupons WHERE UPPER(code) = $1 FOR UPDATE", [normalized]);
      if (!cr.rows[0]) return { ok: false as const, error: `Coupon ${normalized} no longer exists.` };
      const coupon = mapDbRowToCoupon(cr.rows[0]);
      const dup = await client.query("SELECT 1 FROM coupon_redemptions WHERE order_id = $1", [orderId]);
      if (dup.rows.length) return { ok: true as const, already: true };
      const u = await client.query(
        "SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE customer_key = $2 AND $2 <> '')::int AS mine FROM coupon_redemptions WHERE code = $1",
        [coupon.code, key]
      );
      const total = u.rows[0]?.total || 0;
      const mine = u.rows[0]?.mine || 0;
      if (coupon.usageLimit && total >= coupon.usageLimit) return { ok: false as const, error: `Coupon ${coupon.code} usage limit reached.` };
      if (coupon.perCustomerLimit && key && mine >= coupon.perCustomerLimit) {
        return { ok: false as const, error: `Coupon ${coupon.code} already used by this customer.` };
      }
      await client.query("INSERT INTO coupon_redemptions (order_id, code, customer_key) VALUES ($1, $2, $3)", [orderId, coupon.code, key]);
      await client.query("UPDATE coupons SET used_count = used_count + 1, updated_at = NOW() WHERE id = $1", [coupon.id]);
      return { ok: true as const };
    });
  }
  // JSON (dev): single process, so check-then-insert is safe enough; the insert itself is first-wins per order.
  const coupon = await getCouponByCode(normalized);
  if (!coupon) return { ok: false, error: `Coupon ${normalized} no longer exists.` };
  if (await kvGet(R, orderId)) return { ok: true, already: true };
  const usage = await usageOf(coupon.code, key);
  if (coupon.usageLimit && usage.total >= coupon.usageLimit) return { ok: false, error: `Coupon ${coupon.code} usage limit reached.` };
  if (coupon.perCustomerLimit && key && usage.byCustomer >= coupon.perCustomerLimit) {
    return { ok: false, error: `Coupon ${coupon.code} already used by this customer.` };
  }
  const created = await kvInsertIfAbsent(R, { id: orderId, code: coupon.code, customerKey: key, at: new Date().toISOString() });
  if (!created) return { ok: true, already: true };
  await kvPut(C, { ...(coupon as any), usedCount: (coupon.usedCount || 0) + 1 });
  return { ok: true };
}
