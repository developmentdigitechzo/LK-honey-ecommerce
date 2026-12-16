import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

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
  createdAt: number;
}

/** Cart line used for category-restricted coupons. */
export interface CouponLine {
  categorySlug?: string;
  lineTotal: number;
}

/**
 * Pure coupon rule check, shared by the DB and file code paths.
 * `lines` is optional: without it a category-restricted coupon is checked against the whole subtotal.
 */
export function evaluateCoupon(
  coupon: Coupon,
  subtotal: number,
  lines?: CouponLine[]
): { valid: boolean; discount: number; coupon?: Coupon; error?: string } {
  if (coupon.status !== "Active") {
    return { valid: false, discount: 0, error: `Coupon '${coupon.code}' is no longer active.` };
  }

  if (coupon.expiresAt) {
    const exp = new Date(coupon.expiresAt).getTime();
    if (!Number.isNaN(exp) && exp < Date.now()) {
      return { valid: false, discount: 0, error: `Coupon '${coupon.code}' has expired.` };
    }
  }

  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      discount: 0,
      error: `Coupon '${coupon.code}' requires a minimum order of ₹${coupon.minOrderValue} (Add ₹${Math.ceil(coupon.minOrderValue - subtotal)} more to apply).`,
    };
  }

  // Discount base: whole cart, or only the lines in the coupon's categories
  let base = subtotal;
  const scope = (coupon.applicableCategories || []).filter(Boolean);
  if (scope.length > 0 && lines) {
    base = lines
      .filter((l) => l.categorySlug && scope.includes(l.categorySlug))
      .reduce((sum, l) => sum + l.lineTotal, 0);
    if (base <= 0) {
      return {
        valid: false,
        discount: 0,
        error: `Coupon '${coupon.code}' is only valid on selected categories (${scope.map((c) => c.replace(/-/g, " ")).join(", ")}).`,
      };
    }
  }

  let discount = 0;
  if (coupon.discountType === "fixed") {
    discount = Math.min(base, coupon.discountValue);
  } else {
    discount = Math.round((base * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
  }

  return { valid: true, discount, coupon };
}

const COUPONS_FILE = path.join(process.cwd(), "src", "data", "custom-coupons.json");

export function mapDbRowToCoupon(row: any): Coupon {
  return {
    id: String(row.id),
    code: String(row.code).toUpperCase(),
    description: row.description || "",
    discountType: row.discount_type === "percentage" ? "percentage" : "fixed",
    discountValue: Number(row.discount_value) || 0,
    minOrderValue: Number(row.min_order_value) || 0,
    maxDiscount: row.max_discount ? Number(row.max_discount) : undefined,
    expiresAt: row.expires_at || undefined,
    applicableCategories: row.applicable_categories
      ? String(row.applicable_categories).split(",").map((c: string) => c.trim()).filter(Boolean)
      : undefined,
    status: row.status === "Inactive" ? "Inactive" : "Active",
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}

export const DEFAULT_FALLBACK_COUPONS: Coupon[] = [
  {
    id: "coup-1",
    code: "ZUHI50",
    description: "Flat ₹50 OFF on orders above ₹299",
    discountType: "fixed",
    discountValue: 50,
    minOrderValue: 299,
    status: "Active",
    createdAt: 1791965000000,
  },
  {
    id: "coup-2",
    code: "MODEST10",
    description: "10% OFF on modal & satin hijabs",
    discountType: "percentage",
    discountValue: 10,
    minOrderValue: 499,
    maxDiscount: 150,
    applicableCategories: ["cotton-collection", "satin-collection"],
    status: "Active",
    createdAt: 1791965000000,
  },
  {
    id: "coup-3",
    code: "FESTIVE100",
    description: "Flat ₹100 OFF on orders above ₹999",
    discountType: "fixed",
    discountValue: 100,
    minOrderValue: 999,
    status: "Active",
    createdAt: 1791965000000,
  },
];

/** Adds the optional coupon columns once (safe to call repeatedly). */
let couponColumnsReady = false;
async function ensureCouponColumns(pool: any): Promise<void> {
  if (couponColumnsReady) return;
  await pool.query("ALTER TABLE coupons ADD COLUMN IF NOT EXISTS max_discount NUMERIC(10,2)");
  await pool.query("ALTER TABLE coupons ADD COLUMN IF NOT EXISTS expires_at VARCHAR(40)");
  await pool.query("ALTER TABLE coupons ADD COLUMN IF NOT EXISTS applicable_categories TEXT");
  // The seeded MODEST10 covers modal & satin hijabs with a Rs.150 cap
  await pool.query(
    "UPDATE coupons SET applicable_categories = 'cotton-collection,satin-collection', max_discount = COALESCE(max_discount, 150) " +
      "WHERE UPPER(code) = 'MODEST10' AND applicable_categories IS NULL"
  );
  couponColumnsReady = true;
}

export async function getAllCouponsFromDb(): Promise<Coupon[]> {
  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS coupons (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) UNIQUE NOT NULL,
          description TEXT,
          discount_type VARCHAR(20) NOT NULL DEFAULT 'fixed',
          discount_value NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
          min_order_value NUMERIC(10, 2) DEFAULT 0.00,
          status VARCHAR(20) NOT NULL DEFAULT 'Active',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await ensureCouponColumns(pool);
      const res = await pool.query("SELECT * FROM coupons ORDER BY created_at DESC");
      if (res.rows.length === 0) {
        await pool.query(`
          INSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, status) VALUES
          ('coup-1', 'ZUHI50', 'Flat ₹50 OFF on orders above ₹299', 'fixed', 50.00, 299.00, 'Active'),
          ('coup-2', 'MODEST10', '10% OFF on modal & satin hijabs', 'percentage', 10.00, 499.00, 'Active'),
          ('coup-3', 'FESTIVE100', 'Flat ₹100 OFF on orders above ₹999', 'fixed', 100.00, 999.00, 'Active')
          ON CONFLICT (code) DO NOTHING;
        `);
        const seededRes = await pool.query("SELECT * FROM coupons ORDER BY created_at DESC");
        return seededRes.rows.map(mapDbRowToCoupon);
      }
      return res.rows.map(mapDbRowToCoupon);
    }
  } catch (err: any) {
    console.error("coupons-store getAllCouponsFromDb error:", err.message);
  }
  return getAllCoupons();
}

export async function addCouponToDb(data: {
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  expiresAt?: string;
  applicableCategories?: string[];
  status?: "Active" | "Inactive";
}): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  const normalizedCode = data.code.trim().toUpperCase();

  if (!normalizedCode) {
    return { success: false, error: "Coupon code is required." };
  }

  if (Number(data.discountValue) <= 0) {
    return { success: false, error: "Discount value must be greater than zero." };
  }

  if (data.discountType === "percentage" && Number(data.discountValue) > 100) {
    return { success: false, error: "Percentage discount cannot exceed 100%." };
  }

  const id = `coup-${Date.now()}`;
  const status = data.status || "Active";
  const discountType = data.discountType || "fixed";
  const discountValue = Number(data.discountValue);
  const minOrderValue = data.minOrderValue ? Number(data.minOrderValue) : 0;
  const description = data.description || "";

  try {
    const pool = getDbPool();
    if (pool) {
      // Check existing code
      const checkRes = await pool.query("SELECT id FROM coupons WHERE UPPER(code) = $1", [normalizedCode]);
      if (checkRes.rows.length > 0) {
        return { success: false, error: `Coupon code '${normalizedCode}' already exists.` };
      }

      await ensureCouponColumns(pool);
      const res = await pool.query(
        `INSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, status, max_discount, expires_at, applicable_categories)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [
          id,
          normalizedCode,
          description,
          discountType,
          discountValue,
          minOrderValue,
          status,
          data.maxDiscount ? Number(data.maxDiscount) : null,
          data.expiresAt || null,
          data.applicableCategories && data.applicableCategories.length ? data.applicableCategories.join(",") : null,
        ]
      );

      return { success: true, coupon: mapDbRowToCoupon(res.rows[0]) };
    }
  } catch (err: any) {
    console.error("coupons-store addCouponToDb error:", err.message);
  }

  return addCoupon(data);
}

export async function updateCouponInDb(id: string, updates: Partial<Coupon>): Promise<Coupon | null> {
  try {
    const pool = getDbPool();
    if (pool) {
      const setClauses: string[] = [];
      const values: any[] = [];
      let idx = 1;

      if (updates.code !== undefined) {
        setClauses.push(`code = $${idx++}`);
        values.push(updates.code.trim().toUpperCase());
      }
      if (updates.description !== undefined) {
        setClauses.push(`description = $${idx++}`);
        values.push(updates.description);
      }
      if (updates.discountType !== undefined) {
        setClauses.push(`discount_type = $${idx++}`);
        values.push(updates.discountType);
      }
      if (updates.discountValue !== undefined) {
        setClauses.push(`discount_value = $${idx++}`);
        values.push(Number(updates.discountValue));
      }
      if (updates.minOrderValue !== undefined) {
        setClauses.push(`min_order_value = $${idx++}`);
        values.push(Number(updates.minOrderValue));
      }
      if (updates.status !== undefined) {
        setClauses.push(`status = $${idx++}`);
        values.push(updates.status);
      }
      if (updates.maxDiscount !== undefined) {
        await ensureCouponColumns(pool);
        setClauses.push(`max_discount = $${idx++}`);
        values.push(updates.maxDiscount ? Number(updates.maxDiscount) : null);
      }
      if (updates.expiresAt !== undefined) {
        await ensureCouponColumns(pool);
        setClauses.push(`expires_at = $${idx++}`);
        values.push(updates.expiresAt || null);
      }
      if (updates.applicableCategories !== undefined) {
        await ensureCouponColumns(pool);
        setClauses.push(`applicable_categories = $${idx++}`);
        values.push(updates.applicableCategories.length ? updates.applicableCategories.join(",") : null);
      }

      if (setClauses.length > 0) {
        setClauses.push(`updated_at = CURRENT_TIMESTAMP`);
        values.push(id);
        const query = `UPDATE coupons SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`;
        const res = await pool.query(query, values);
        if (res.rows.length > 0) {
          return mapDbRowToCoupon(res.rows[0]);
        }
      }
    }
  } catch (err: any) {
    console.error("coupons-store updateCouponInDb error:", err.message);
  }

  return updateCoupon(id, updates);
}

export async function deleteCouponFromDb(id: string): Promise<boolean> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("DELETE FROM coupons WHERE id = $1", [id]);
      return (res.rowCount || 0) > 0;
    }
  } catch (err: any) {
    console.error("coupons-store deleteCouponFromDb error:", err.message);
  }

  return deleteCoupon(id);
}

export async function validateCouponInDb(
  code: string,
  subtotal: number,
  lines?: CouponLine[]
): Promise<{
  valid: boolean;
  discount: number;
  coupon?: Coupon;
  error?: string;
}> {
  const normalized = (code || "").trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discount: 0, error: "Please enter a coupon code." };
  }

  try {
    const pool = getDbPool();
    if (pool) {
      await ensureCouponColumns(pool);
      const res = await pool.query("SELECT * FROM coupons WHERE UPPER(code) = $1", [normalized]);
      if (res.rows.length === 0) {
        return { valid: false, discount: 0, error: `Invalid coupon code '${normalized}'.` };
      }
      return evaluateCoupon(mapDbRowToCoupon(res.rows[0]), subtotal, lines);
    }
  } catch (err: any) {
    console.error("coupons-store validateCouponInDb error:", err.message);
  }

  return validateCoupon(code, subtotal, lines);
}

// ================= Legacy File Helpers (Fallback Only) =================
function ensureCouponsFile(): void {
  const dir = path.dirname(COUPONS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(COUPONS_FILE)) {
    fs.writeFileSync(COUPONS_FILE, "[]", "utf-8");
  }
}

export function getAllCoupons(): Coupon[] {
  ensureCouponsFile();
  try {
    const raw = fs.readFileSync(COUPONS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {}
  return DEFAULT_FALLBACK_COUPONS;
}

function saveCoupons(coupons: Coupon[]): void {
  ensureCouponsFile();
  fs.writeFileSync(COUPONS_FILE, JSON.stringify(coupons, null, 2), "utf-8");
}

export function addCoupon(data: {
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  expiresAt?: string;
  status?: "Active" | "Inactive";
}): { success: boolean; coupon?: Coupon; error?: string } {
  const coupons = getAllCoupons();
  const normalizedCode = data.code.trim().toUpperCase();

  if (!normalizedCode) {
    return { success: false, error: "Coupon code is required." };
  }

  const exists = coupons.some((c) => c.code.toUpperCase() === normalizedCode);
  if (exists) {
    return { success: false, error: `Coupon code '${normalizedCode}' already exists.` };
  }

  if (data.discountValue <= 0) {
    return { success: false, error: "Discount value must be greater than zero." };
  }

  if (data.discountType === "percentage" && data.discountValue > 100) {
    return { success: false, error: "Percentage discount cannot exceed 100%." };
  }

  const newCoupon: Coupon = {
    id: `coup-${Date.now()}`,
    code: normalizedCode,
    description: data.description || "",
    discountType: data.discountType || "fixed",
    discountValue: Number(data.discountValue),
    minOrderValue: data.minOrderValue ? Number(data.minOrderValue) : 0,
    maxDiscount: data.maxDiscount ? Number(data.maxDiscount) : undefined,
    expiresAt: data.expiresAt || "",
    status: data.status || "Active",
    createdAt: Date.now(),
  };

  coupons.unshift(newCoupon);
  saveCoupons(coupons);
  return { success: true, coupon: newCoupon };
}

export function updateCoupon(id: string, updates: Partial<Coupon>): Coupon | null {
  const coupons = getAllCoupons();
  const index = coupons.findIndex((c) => c.id === id);
  if (index === -1) return null;

  if (updates.code) {
    updates.code = updates.code.trim().toUpperCase();
  }

  const updated: Coupon = {
    ...coupons[index],
    ...updates,
  };

  coupons[index] = updated;
  saveCoupons(coupons);
  return updated;
}

export function deleteCoupon(id: string): boolean {
  const coupons = getAllCoupons();
  const filtered = coupons.filter((c) => c.id !== id);
  if (filtered.length === coupons.length) return false;

  saveCoupons(filtered);
  return true;
}

export function validateCoupon(
  code: string,
  subtotal: number,
  lines?: CouponLine[]
): {
  valid: boolean;
  discount: number;
  coupon?: Coupon;
  error?: string;
} {
  const normalized = (code || "").trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discount: 0, error: "Please enter a coupon code." };
  }

  const coupon = getAllCoupons().find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) {
    return { valid: false, discount: 0, error: `Invalid coupon code '${normalized}'.` };
  }
  return evaluateCoupon(coupon, subtotal, lines);
}
