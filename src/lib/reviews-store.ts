import { dataDir, assertFileStoreWritable } from "./data-dir";
import fs from "fs";
import path from "path";
import { getDbPool } from "./db";
import { newId } from "./kv-store";
import { readJsonFileStrict } from "./json-file";

export interface ReviewItem {
  id: string;
  name: string;
  location?: string;
  rating: number;
  title?: string;
  comment: string;
  productName?: string;
  date: string;
  verified: boolean;
  status: "approved" | "pending";
  /** Admin-entered reviews only: where the review came from (WhatsApp, phone, in person...). */
  source?: string;
  addedByAdmin?: boolean;
}

/* Admin-entered review details live in the kv store (no schema change): { id: reviewId, source, addedByAdmin, orderId } */
const META = "review_meta";
export type ReviewMeta = { id: string; source: string; addedByAdmin: true; orderId?: string };

export async function setReviewMeta(meta: ReviewMeta): Promise<void> {
  const { kvPut } = await import("./kv-store");
  await kvPut(META, meta);
}

/** Adds source / addedByAdmin to the reviews that have it (admin list only). */
export async function withReviewMeta(reviews: ReviewItem[]): Promise<ReviewItem[]> {
  try {
    const { kvList } = await import("./kv-store");
    const metas = await kvList<ReviewMeta>(META);
    const byId = new Map(metas.map((m) => [m.id, m]));
    return reviews.map((r) => {
      const m = byId.get(r.id);
      return m ? { ...r, source: m.source, addedByAdmin: true } : r;
    });
  } catch {
    return reviews;
  }
}

const DATA_FILE = dataDir("reviews.json");

export function mapDbRowToReview(row: any): ReviewItem {
  return {
    id: String(row.id),
    name: row.name || "Customer",
    rating: Number(row.rating) || 5,
    comment: row.comment || "",
    productName: row.product_name || undefined,
    date: row.date_formatted || (row.created_at ? new Date(row.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Just now"),
    verified: row.is_verified !== false,
    status: row.status === "pending" ? "pending" : "approved",
  };
}

export async function getReviewsFromDb(statusFilter?: string): Promise<ReviewItem[]> {
  try {
    const pool = getDbPool();
    if (pool) {
      let query = "SELECT * FROM reviews";
      const params: any[] = [];

      if (statusFilter === "approved") {
        query += " WHERE status = 'approved'";
      } else if (statusFilter === "pending" || statusFilter === "hidden") {
        query += " WHERE status != 'approved'";
      } else if (statusFilter) {
        params.push(statusFilter);
        query += " WHERE status = $1";
      }

      query += " ORDER BY created_at DESC";
      const res = await pool.query(query, params);
      const rows = res.rows.map(mapDbRowToReview);
      if (rows.length > 0) {
        return rows;
      }

      // A brand-new database gets the starter reviews ONCE. After that an empty table stays empty,
      // so reviews the admin deleted never come back.
      const { kvGet, kvPut } = await import("./kv-store");
      const seeded = await kvGet<{ id: string }>("site_settings", "reviews_seeded").catch(() => null);
      const fallbackReviews = seeded ? [] : getReviews(); // all starter reviews, any status
      if (!seeded) await kvPut("site_settings", { id: "reviews_seeded", at: new Date().toISOString() }).catch(() => {});
      if (fallbackReviews.length > 0) {
        for (const rev of fallbackReviews) {
          try {
            await pool.query(
              `INSERT INTO reviews (id, product_name, name, rating, comment, is_verified, status, date_formatted)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT (id) DO NOTHING`,
              [rev.id, rev.productName || "", rev.name, rev.rating, rev.comment, rev.verified, rev.status, rev.date]
            );
          } catch {}
        }
        return getReviews(statusFilter);
      }
      return rows; // empty table after the one-time seed stays empty
    }
  } catch (err: any) {
    console.error("reviews-store getReviewsFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }
  return getReviews(statusFilter);
}

export async function getApprovedReviewsFromDb(): Promise<ReviewItem[]> {
  return getReviewsFromDb("approved");
}

export async function addReviewToDb(newRev: Omit<ReviewItem, "id" | "date"> & { date?: string }): Promise<ReviewItem> {
  const id = newId("rev-");
  const date = newRev.date || "Just now";
  const status = newRev.status || "approved";
  const verified = newRev.verified === true;
  const rating = Number(newRev.rating) || 5;
  const productName = newRev.productName && newRev.productName.trim() ? newRev.productName.trim() : "";

  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(
        `INSERT INTO reviews (id, product_name, name, rating, comment, is_verified, status, date_formatted)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, productName, newRev.name, rating, newRev.comment, verified, status, date]
      );
      return {
        id,
        name: newRev.name,
        rating,
        comment: newRev.comment,
        productName,
        date,
        verified,
        status,
        location: newRev.location,
        title: newRev.title,
      };
    }
  } catch (err: any) {
    console.error("reviews-store addReviewToDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  // Fallback to local json only if DB unreachable
  return addReview(newRev);
}

export async function updateReviewInDb(id: string, updates: Partial<ReviewItem>): Promise<ReviewItem | null> {
  try {
    const pool = getDbPool();
    if (pool) {
      const setClauses: string[] = [];
      const values: any[] = [];
      let idx = 1;

      if (updates.name !== undefined) {
        setClauses.push(`name = $${idx++}`);
        values.push(updates.name);
      }
      if (updates.productName !== undefined) {
        setClauses.push(`product_name = $${idx++}`);
        values.push(updates.productName);
      }
      if (updates.rating !== undefined) {
        setClauses.push(`rating = $${idx++}`);
        values.push(updates.rating);
      }
      if (updates.comment !== undefined) {
        setClauses.push(`comment = $${idx++}`);
        values.push(updates.comment);
      }
      if (updates.verified !== undefined) {
        setClauses.push(`is_verified = $${idx++}`);
        values.push(updates.verified);
      }
      if (updates.status !== undefined) {
        setClauses.push(`status = $${idx++}`);
        values.push(updates.status);
      }
      if (updates.date !== undefined) {
        setClauses.push(`date_formatted = $${idx++}`);
        values.push(updates.date);
      }

      if (setClauses.length > 0) {
        values.push(id);
        const query = `UPDATE reviews SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`;
        const res = await pool.query(query, values);
        return res.rows.length > 0 ? mapDbRowToReview(res.rows[0]) : null;
      }
      const cur = await pool.query("SELECT * FROM reviews WHERE id = $1", [id]);
      return cur.rows[0] ? mapDbRowToReview(cur.rows[0]) : null;
    }
  } catch (err: any) {
    console.error("reviews-store updateReviewInDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  return updateReview(id, updates);
}

export async function deleteReviewFromDb(id: string): Promise<boolean> {
  import("./kv-store").then((k) => k.kvDelete(META, id)).catch(() => {});
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("DELETE FROM reviews WHERE id = $1", [id]);
      return (res.rowCount || 0) > 0;
    }
  } catch (err: any) {
    console.error("reviews-store deleteReviewFromDb error:", err.message);
    throw err; // a configured database is the source of truth: never fall back to local files
  }

  return deleteReview(id);
}

// ================= Legacy File Helpers (Fallback Only) =================
export function getReviews(statusFilter?: string): ReviewItem[] {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }
    let reviews = readJsonFileStrict<ReviewItem[]>(DATA_FILE, []);
    if (statusFilter === "approved") {
      reviews = reviews.filter((r) => r.status === "approved");
    } else if (statusFilter === "pending" || statusFilter === "hidden") {
      reviews = reviews.filter((r) => r.status !== "approved");
    } else if (statusFilter) {
      reviews = reviews.filter((r) => r.status === statusFilter);
    }
    return reviews;
  } catch (error) {
    console.error("Failed to read reviews data:", error);
    throw error; // never treat a corrupted file as empty (the next write would wipe it)
  }
}

export function getApprovedReviews(): ReviewItem[] {
  return getReviews("approved");
}

export function saveReviews(reviews: ReviewItem[]): boolean {
  assertFileStoreWritable();
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(reviews, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Failed to save reviews data:", error);
    return false;
  }
}

export function addReview(newRev: Omit<ReviewItem, "id" | "date"> & { date?: string }): ReviewItem {
  const reviews = getReviews();
  const id = newId("rev-");
  const date = newRev.date || "Just now";
  const item: ReviewItem = {
    ...newRev,
    id,
    date,
    verified: newRev.verified === true,
    status: newRev.status ?? "approved",
  };
  reviews.unshift(item);
  saveReviews(reviews);
  return item;
}

export function deleteReview(id: string): boolean {
  const reviews = getReviews();
  const filtered = reviews.filter((r) => r.id !== id);
  if (filtered.length === reviews.length) return false;
  return saveReviews(filtered);
}

export function updateReview(id: string, updates: Partial<ReviewItem>): ReviewItem | null {
  const reviews = getReviews();
  const index = reviews.findIndex((r) => r.id === id);
  if (index === -1) return null;
  reviews[index] = { ...reviews[index], ...updates };
  saveReviews(reviews);
  return reviews[index];
}
