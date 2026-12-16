import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Category } from "@/types";
import { getAllProducts, getCustomProducts, saveCustomProducts } from "@/lib/products-store";
import { getDbPool } from "./db";
import { cached, invalidateAndRevalidate } from "./cache";
import { dataDir, seedDir, assertFileStoreWritable } from "./data-dir";

/** A category that cannot be saved (message is safe to show to the admin). */
export class CategoryInputError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** URL slug of a category name. Same rule everywhere (empty when the name has no letters or numbers). */
export const categorySlugOf = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
/** Ids are random (the old cat-<Date.now()> collided when two categories were created in the same millisecond). */
export const newCategoryId = () => `cat-${crypto.randomUUID()}`;

const dataFile = () => dataDir("custom-categories.json");

export function mapDbRowToCategory(row: any): Category {
  return {
    id: String(row.id),
    slug: String(row.slug || ""),
    name: String(row.name || "Untitled Category"),
    image: row.image || "",
    description: row.description || "",
    itemCount: row.live_count !== undefined ? Number(row.live_count) : Number(row.item_count) || 0,
    status: row.status || "Published",
    sortOrder: row.sort_order ?? undefined,
  };
}

export async function getCategoriesFromDb(status?: string, opts?: { fresh?: boolean }): Promise<Category[]> {
  // One cached read of every category (with live product counts); the "published" view is a cheap filter on it.
  const cats = await cached("categories", "all", { ttlSeconds: 30, fresh: opts?.fresh }, loadAllCategories);
  return status === "published" ? cats.filter((c) => c.status !== "Unpublished") : cats;
}

async function loadAllCategories(): Promise<Category[]> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(`
        SELECT c.*,
               (
                 SELECT COUNT(*)
                 FROM products p
                 WHERE (
                   LOWER(TRIM(p.category_slug)) = LOWER(TRIM(c.slug))
                   OR LOWER(TRIM(p.category_name)) = LOWER(TRIM(c.name))
                 )
                 AND p.status = 'Published'
               ) as live_count
        FROM categories c
        ORDER BY c.sort_order ASC NULLS LAST, c.name ASC;
      `);
      return res.rows.map(mapDbRowToCategory);
    } catch (err: any) {
      console.error("Error fetching categories from DB:", err.message);
    }
  }
  return getAllCategories();
}

export async function getCategoryByIdFromDb(id: string): Promise<Category | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("SELECT * FROM categories WHERE id = $1", [id]);
      if (res.rows.length > 0) return mapDbRowToCategory(res.rows[0]);
      return null;
    } catch (err: any) {
      console.error("Error fetching category by id from DB:", err.message);
    }
  }
  return getAllCategories().find((c) => c.id === id) || null;
}

export async function getCategoryBySlugFromDb(slug: string): Promise<Category | null> {
  const clean = decodeURIComponent(slug).toLowerCase().trim();
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(
        "SELECT * FROM categories WHERE LOWER(TRIM(slug)) = $1 OR LOWER(TRIM(id)) = $1 LIMIT 1",
        [clean]
      );
      if (res.rows.length > 0) return mapDbRowToCategory(res.rows[0]);
    } catch (err: any) {
      console.error("Error fetching category by slug from DB:", err.message);
    }
  }
  return getCategoryBySlug(slug) || null;
}

export async function addCategoryToDb(data: Partial<Category>): Promise<Category> {
  const pool = getDbPool();
  const name = data.name?.trim() || "New Category";
  const slug = categorySlugOf(data.slug?.trim() || name);
  if (!slug) throw new CategoryInputError("The category name needs at least one letter or number.");
  if (await categorySlugTaken(slug)) throw new CategoryInputError(`A category with the URL "/category/${slug}" already exists. Choose a different name.`, 409);
  const id = newCategoryId();
  const image = data.image?.trim() || "";
  const description = data.description?.trim() || "";
  const status = data.status || "Published";

  if (pool) {
    try {
      const query = `
        INSERT INTO categories (id, slug, name, image, description, item_count, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *;
      `;
      const res = await pool.query(query, [id, slug, name, image, description, 0, status]);
      invalidateAndRevalidate("categories");
      return mapDbRowToCategory(res.rows[0]);
    } catch (err: any) {
      console.error("Error adding category to DB:", err.message);
    }
  }
  return addCategory(data);
}

/** Is this URL slug already used by a different category? */
export async function categorySlugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return false;
  const pool = getDbPool();
  if (pool) {
    try {
      const r = await pool.query("SELECT 1 FROM categories WHERE LOWER(TRIM(slug)) = $1 AND id <> $2 LIMIT 1", [clean, exceptId || ""]);
      return r.rows.length > 0;
    } catch {}
  }
  return getCustomCategories().some((c) => c.slug?.trim().toLowerCase() === clean && c.id !== exceptId);
}

/** Products keep pointing at the category after its name / URL changes. */
function relinkProductsJson(oldSlug: string, oldName: string, slug: string, name: string) {
  try {
    const products = getCustomProducts();
    let changed = false;
    for (const p of products) {
      if (p.categorySlug?.trim().toLowerCase() === oldSlug.trim().toLowerCase() || p.category?.trim().toLowerCase() === oldName.trim().toLowerCase()) {
        p.categorySlug = slug;
        p.category = name;
        changed = true;
      }
    }
    if (changed) saveCustomProducts(products);
  } catch {}
}

export async function updateCategoryInDb(id: string, updates: Partial<Category>): Promise<Category | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const existingRes = await pool.query("SELECT * FROM categories WHERE id = $1", [id]);
      if (existingRes.rows.length === 0) return null;
      const existing = existingRes.rows[0];

      const name = updates.name !== undefined ? updates.name.trim() : existing.name;
      const slug = updates.slug !== undefined ? updates.slug.trim() : existing.slug;
      const image = updates.image !== undefined ? updates.image.trim() : existing.image;
      const description = updates.description !== undefined ? updates.description.trim() : existing.description;
      const status = updates.status || existing.status;

      const query = `
        UPDATE categories SET
          name = $2,
          slug = $3,
          image = $4,
          description = $5,
          status = $6,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *;
      `;
      const res = await pool.query(query, [id, name, slug, image, description, status]);

      // the name / URL changed: move this category's products along with it
      if (slug !== existing.slug || name !== existing.name) {
        await pool
          .query(
            `UPDATE products SET category_slug = $1, category_name = $2
             WHERE LOWER(TRIM(category_slug)) = LOWER(TRIM($3)) OR LOWER(TRIM(category_name)) = LOWER(TRIM($4))`,
            [slug, name, existing.slug, existing.name]
          )
          .catch((e: any) => console.error("Could not relink products to the renamed category:", e.message));
      }
      invalidateAndRevalidate("categories", "products");
      return mapDbRowToCategory(res.rows[0]);
    } catch (err: any) {
      console.error("Error updating category in DB:", err.message);
    }
  }
  return updateCategory(id, updates);
}

export async function deleteCategoryFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("DELETE FROM categories WHERE id = $1 RETURNING id", [id]);
      invalidateAndRevalidate("categories");
      return res.rows.length > 0;
    } catch (err: any) {
      console.error("Error deleting category from DB:", err.message);
    }
  }
  return deleteCategory(id);
}

export function getCustomCategories(): Category[] {
  try {
    const f = fs.existsSync(dataFile()) ? dataFile() : seedDir("custom-categories.json");
    if (!fs.existsSync(f)) return [];
    const content = fs.readFileSync(f, "utf-8");
    return JSON.parse(content || "[]");
  } catch (err) {
    console.error("Error reading categories DB:", err);
    return [];
  }
}

export function saveCustomCategories(categories: Category[]): void {
  assertFileStoreWritable();
  try {
    const f = dataFile();
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(categories, null, 2), "utf-8");
    invalidateAndRevalidate("categories");
  } catch (err) {
    console.error("Error saving categories:", err);
  }
}


// Attach live product count to each category
function attachLiveItemCount(categories: Category[]): Category[] {
  try {
    const allProducts = getAllProducts();
    const countMap: Record<string, number> = {};
    for (const p of allProducts) {
      if (p.categorySlug && p.status === "Published") {
        countMap[p.categorySlug] = (countMap[p.categorySlug] || 0) + 1;
      }
    }
    return categories.map((c) => ({
      ...c,
      itemCount: countMap[c.slug] !== undefined ? countMap[c.slug] : (c.itemCount || 0),
    }));
  } catch {
    return categories;
  }
}

// All categories for Admin / CRM
export function getAllCategories(): Category[] {
  const cats = getCustomCategories();
  return attachLiveItemCount(cats);
}

// Only published categories for Customer Frontend
export function getPublishedCategories(): Category[] {
  const all = getAllCategories();
  return all.filter((c) => c.status !== "Unpublished");
}

export function getCategoryBySlug(slug: string): Category | undefined {
  if (!slug) return undefined;
  const clean = decodeURIComponent(slug).toLowerCase().trim();
  const all = getAllCategories();
  return all.find((c) => c.slug?.toLowerCase().trim() === clean || c.id?.toLowerCase().trim() === clean);
}

export function addCategory(data: Partial<Category>): Category {
  const categories = getCustomCategories();

  const name = data.name?.trim() || "New Category";
  const slug = categorySlugOf(data.slug?.trim() || name);
  if (!slug) throw new CategoryInputError("The category name needs at least one letter or number.");
  // checked in the same synchronous step as the write, so two concurrent creates cannot both pass
  if (categories.some((c) => c.slug?.trim().toLowerCase() === slug)) {
    throw new CategoryInputError(`A category with the URL "/category/${slug}" already exists. Choose a different name.`, 409);
  }

  const newCategory: Category = {
    id: newCategoryId(),
    slug: slug,
    name: name,
    image: data.image?.trim() || "",
    description: data.description?.trim() || "",
    itemCount: 0,
    status: data.status || "Published",
  };

  categories.unshift(newCategory);
  saveCustomCategories(categories);
  return newCategory;
}

export function updateCategory(id: string, updates: Partial<Category>): Category | null {
  const categories = getCustomCategories();
  const index = categories.findIndex((c) => c.id === id);

  if (index === -1) {
    return null;
  }

  const existing = categories[index];
  const updated: Category = {
    ...existing,
    ...updates,
    name: updates.name?.trim() || existing.name,
    slug: updates.slug?.trim() || existing.slug,
    image: updates.image?.trim() || existing.image,
    description: updates.description !== undefined ? updates.description.trim() : existing.description,
    status: updates.status || existing.status || "Published",
  };

  categories[index] = updated;
  saveCustomCategories(categories);
  if (updated.slug !== existing.slug || updated.name !== existing.name) {
    relinkProductsJson(existing.slug, existing.name, updated.slug, updated.name);
  }
  return updated;
}

export function deleteCategory(id: string): boolean {
  const categories = getCustomCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length !== categories.length) {
    saveCustomCategories(filtered);
    return true;
  }
  return false;
}
