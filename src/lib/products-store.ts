import fs from "fs";
import path from "path";
import type { PoolClient } from "pg";
import type { Product, ProductPriceTier, ProductVariant } from "@/types";
import { getDbPool, withTransaction } from "./db";
import { dataDir, seedDir, assertFileStoreWritable } from "./data-dir";
import { readJsonFileStrict } from "./json-file";
import { cached, invalidateAndRevalidate, onStockChanged } from "./cache";

/**
 * Product catalogue store.
 *  - PostgreSQL (`products` table, see db/schema.sql) when DATABASE_URL is set.
 *  - Otherwise the JSON file src/data/custom-products.json (dev/demo only; the committed file is the LK seed).
 *
 * Stock: `stock` (product, used when there are no variants) and `variants[].stock` are either a number
 * (enforced) or null/undefined (not tracked). Stock changes only through decrementStockForItems /
 * incrementStockForItems, which are atomic (row lock in Postgres, in-process lock for the JSON file).
 */

const FILE = "custom-products.json";

/* ------------------------------------------------------------------ helpers */

const toNum = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
const money = (v: unknown): number => {
  const n = toNum(v);
  return n !== undefined && n > 0 ? Math.round(n * 100) / 100 : 0;
};
/** null/undefined/"" → null (not tracked); otherwise a whole number ≥ 0. */
const stockVal = (v: unknown): number | null => {
  const n = toNum(v);
  return n === undefined ? null : Math.max(0, Math.floor(n));
};
const posIntOrNull = (v: unknown): number | null => {
  const n = toNum(v);
  return n !== undefined && n > 0 ? Math.floor(n) : null;
};
const parseJson = <T>(v: unknown, fallback: T): T => {
  if (v === null || v === undefined) return fallback;
  if (typeof v !== "string") return v as T;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
};
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, 30) : [];

export function slugify(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

export function normalizeVariants(raw: unknown): ProductVariant[] {
  const list = parseJson<any[]>(raw, []);
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: ProductVariant[] = [];
  for (const v of list) {
    const size = String(v?.size ?? "").trim().slice(0, 60);
    if (!size || seen.has(size.toLowerCase())) continue;
    seen.add(size.toLowerCase());
    const variant: ProductVariant = { size };
    const price = money(v?.price);
    if (price > 0) variant.price = price;
    const mrp = money(v?.mrp);
    if (mrp > 0) variant.mrp = mrp;
    const stock = stockVal(v?.stock);
    if (stock !== null) variant.stock = stock;
    const max = posIntOrNull(v?.maxOrderQuantity);
    if (max !== null) variant.maxOrderQuantity = max;
    if (v?.sku) variant.sku = String(v.sku).trim().slice(0, 60);
    const grams = posIntOrNull(v?.weightGrams);
    if (grams !== null) variant.weightGrams = grams;
    if (toNum(v?.imageIndex) !== undefined) variant.imageIndex = Math.max(0, Math.floor(Number(v.imageIndex)));
    if (v?.color) variant.color = String(v.color).slice(0, 30);
    out.push(variant);
  }
  return out;
}

function normalizeTiers(raw: unknown): ProductPriceTier[] {
  const list = parseJson<any[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list
    .map((t) => ({
      minQty: Math.floor(Number(t?.minQty) || 0),
      price: money(t?.price),
      ...(typeof t?.size === "string" && t.size.trim() ? { size: String(t.size).trim().slice(0, 60) } : {}),
    }))
    .filter((t) => t.minQty >= 2 && t.price > 0)
    .sort((a, b) => a.minQty - b.minQty);
}

/**
 * Builds a clean Product from any input (admin form, JSON file, DB row already mapped).
 * Display fields `weight` / `price` / `mrp` mirror the first variant when variants exist.
 */
export function normalizeProduct(input: Partial<Product> & Record<string, any>, existing?: Product | null): Product {
  const merged: Record<string, any> = { ...(existing || {}), ...input };
  const variants = normalizeVariants(merged.variants);
  const first = variants[0];
  const name = String(merged.name || "").trim().slice(0, 160) || "Untitled product";
  const images = strList(merged.images);
  const image = String(merged.image || images[0] || "").trim();
  const status = ["Published", "Draft", "Unpublished"].includes(merged.status) ? merged.status : "Draft";

  return {
    id: String(merged.id || `prod-${Date.now().toString(36)}`),
    slug: slugify(merged.slug || name) || `product-${Date.now().toString(36)}`,
    name,
    weight: String(first?.size || merged.weight || "").trim(),
    price: first ? first.price || 0 : money(merged.price),
    originalPrice: first ? first.mrp || undefined : money(merged.originalPrice ?? merged.mrp) || undefined,
    mrp: first ? first.mrp || undefined : money(merged.mrp ?? merged.originalPrice) || undefined,
    image,
    images: images.length ? images : image ? [image] : [],
    category: String(merged.category || "").trim(),
    categorySlug: slugify(merged.categorySlug || merged.category || ""),
    // Ratings are never invented: they come only from approved reviews.
    rating: Math.max(0, Math.min(5, Number(merged.rating) || 0)),
    reviewCount: Math.max(0, Math.floor(Number(merged.reviewCount) || 0)),
    description: String(merged.description || "").slice(0, 10000),
    inStock: merged.inStock !== false,
    certification: merged.certification ? String(merged.certification).slice(0, 160) : undefined,
    badge: merged.badge ? String(merged.badge).slice(0, 40) : undefined,
    isFeatured: Boolean(merged.isFeatured),
    salesCountMode: merged.salesCountMode === "manual" ? "manual" : "website",
    manualSalesCount: Math.max(0, Math.floor(Number(merged.manualSalesCount) || 0)),
    benefits: strList(merged.benefits),
    highlights: strList(merged.highlights),
    nutrition: merged.nutrition && typeof merged.nutrition === "object" ? merged.nutrition : undefined,
    status,
    stock: variants.length ? null : stockVal(merged.stock),
    variants,
    weightGrams: posIntOrNull(merged.weightGrams) ?? undefined,
    maxOrderQuantity: posIntOrNull(merged.maxOrderQuantity),
    priceTiers: normalizeTiers(merged.priceTiers),
    hsnCode: merged.hsnCode ? String(merged.hsnCode).trim().slice(0, 20) : undefined,
    sortOrder: toNum(merged.sortOrder) !== undefined ? Math.floor(Number(merged.sortOrder)) : undefined,
    metaTitle: merged.metaTitle ? String(merged.metaTitle).slice(0, 160) : undefined,
    metaDescription: merged.metaDescription ? String(merged.metaDescription).slice(0, 320) : undefined,
    relatedIds: strList(parseJson<unknown>(merged.relatedIds, [])).map((x) => x.slice(0, 50)).slice(0, 12),
    tasteNote: merged.tasteNote ? String(merged.tasteNote).trim().slice(0, 200) : undefined,
    ...(merged.updatedAt ? { updatedAt: String(merged.updatedAt) } : {}),
  };
}

export function mapDbRowToProduct(row: any): Product {
  return normalizeProduct({
    id: String(row.id),
    slug: row.slug,
    name: row.name,
    weight: row.weight,
    price: row.price,
    originalPrice: row.original_price,
    mrp: row.mrp,
    image: row.image,
    images: parseJson<string[]>(row.images, []),
    category: row.category_name,
    categorySlug: row.category_slug,
    rating: row.rating,
    reviewCount: row.review_count,
    description: row.description,
    inStock: row.in_stock !== false,
    certification: row.certification,
    badge: row.badge,
    isFeatured: row.is_featured,
    salesCountMode: row.sales_count_mode,
    manualSalesCount: row.manual_sales_count,
    benefits: parseJson<string[]>(row.benefits, []),
    highlights: parseJson<string[]>(row.highlights, []),
    nutrition: parseJson<any>(row.nutrition, undefined),
    status: row.status,
    stock: row.stock,
    variants: parseJson<any[]>(row.variants, []),
    weightGrams: row.weight_grams,
    maxOrderQuantity: row.max_order_quantity,
    priceTiers: parseJson<any[]>(row.price_tiers, []),
    hsnCode: row.hsn_code,
    sortOrder: row.sort_order,
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    relatedIds: parseJson<string[]>(row.related_ids, []),
    tasteNote: row.taste_note,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
  } as any);
}

const COLUMNS = [
  "id", "slug", "name", "weight", "price", "original_price", "mrp", "image", "images", "category_name", "category_slug",
  "rating", "review_count", "description", "in_stock", "stock", "certification", "badge", "hsn_code", "is_featured",
  "benefits", "highlights", "nutrition", "variants", "status", "sales_count_mode", "manual_sales_count",
  "max_order_quantity", "price_tiers", "sort_order", "weight_grams", "meta_title", "meta_description",
  "related_ids", "taste_note",
] as const;

function productToRow(p: Product): any[] {
  return [
    p.id, p.slug, p.name, p.weight || null, p.price || 0, p.originalPrice || null, p.mrp || null, p.image || null,
    JSON.stringify(p.images || []), p.category || null, p.categorySlug || null, p.rating || 0, p.reviewCount || 0,
    p.description || "", p.inStock !== false, p.stock ?? null, p.certification || null, p.badge || null, p.hsnCode || null,
    Boolean(p.isFeatured), JSON.stringify(p.benefits || []), JSON.stringify(p.highlights || []),
    p.nutrition ? JSON.stringify(p.nutrition) : null, JSON.stringify(p.variants || []), p.status || "Draft",
    p.salesCountMode || "website", p.manualSalesCount || 0, p.maxOrderQuantity ?? null, JSON.stringify(p.priceTiers || []),
    p.sortOrder ?? null, p.weightGrams ?? null, p.metaTitle || null, p.metaDescription || null,
    JSON.stringify(p.relatedIds || []), p.tasteNote || null,
  ];
}

/** Drops cached reads (this process) and revalidates ISR pages after a catalogue write. */
function afterWrite<T>(value: T): T {
  invalidateAndRevalidate("products", "categories");
  return value;
}

async function upsertRow(p: Product): Promise<Product> {
  const pool = getDbPool()!;
  const placeholders = COLUMNS.map((_, i) => `$${i + 1}`).join(", ");
  const updates = COLUMNS.filter((c) => c !== "id").map((c) => `${c} = EXCLUDED.${c}`).join(", ");
  const res = await pool.query(
    `INSERT INTO products (${COLUMNS.join(", ")}) VALUES (${placeholders})
     ON CONFLICT (id) DO UPDATE SET ${updates}, updated_at = NOW() RETURNING *`,
    productToRow(p)
  );
  return mapDbRowToProduct(res.rows[0]);
}

/* ------------------------------------------------------------- JSON fallback */

/**
 * Runtime catalogue file (JSON mode). Lives in the git-ignored kv folder (LK_DATA_DIR/kv or src/data/kv),
 * never in the committed seed src/data/custom-products.json, which is only ever read.
 */
function jsonFile(): string {
  return dataDir("kv", FILE);
}

/** Reads the catalogue file; a missing runtime file falls back to the committed seed (read-only). */
export function getCustomProducts(): Product[] {
  const f = fs.existsSync(jsonFile()) ? jsonFile() : seedDir(FILE);
  const list = readJsonFileStrict<unknown>(f, []);
  return Array.isArray(list) ? list.map((p: any) => normalizeProduct(p)) : [];
}

export function saveCustomProducts(products: Product[]): void {
  assertFileStoreWritable();
  const f = jsonFile();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(products, null, 2), "utf-8");
  fs.renameSync(tmp, f);
  invalidateAndRevalidate("products", "categories");
}

/** Thrown when an admin save is based on an outdated copy of the product (optimistic concurrency). */
export class ProductConflictError extends Error {
  code = "conflict";
  constructor() {
    super("This product was changed (for example by a new order) since you opened it. Reload and try again.");
    this.name = "ProductConflictError";
  }
}

// Serialises read-modify-write of the JSON file inside this process.
let fileLock: Promise<unknown> = Promise.resolve();
function withFileLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const run = fileLock.then(fn, fn);
  fileLock = run.catch(() => {});
  return run;
}

/* ------------------------------------------------------------------- reads */

const sortProducts = (list: Product[]) =>
  [...list].sort(
    (a, b) =>
      (a.sortOrder ?? 1e9) - (b.sortOrder ?? 1e9) ||
      Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
      a.name.localeCompare(b.name)
  );

/** Reads options. `fresh` skips the in-process cache (admin screens and write paths must see the latest row). */
export interface ReadOpts {
  fresh?: boolean;
}
const PRODUCT_TTL_SECONDS = 15;

async function loadAllProducts(): Promise<Product[]> {
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("SELECT * FROM products");
    return res.rows.map(mapDbRowToProduct);
  }
  return getCustomProducts();
}

/** The whole catalogue (every status), cached: one DB query serves every list / detail read for the TTL. */
function allProducts(opts?: ReadOpts): Promise<Product[]> {
  return cached("products", "all", { ttlSeconds: PRODUCT_TTL_SECONDS, fresh: opts?.fresh }, loadAllProducts);
}

/**
 * All products; pass "published" for the storefront (Draft / Unpublished are hidden).
 * Served from a short in-process cache (invalidated by every write below); pass { fresh: true } to bypass it.
 */
export async function getProductsFromDb(status?: string, opts?: ReadOpts): Promise<Product[]> {
  let list = await allProducts(opts);
  if (status === "published") list = list.filter((p) => p.status === "Published");
  else if (status) list = list.filter((p) => String(p.status).toLowerCase() === status.toLowerCase());
  return sortProducts(list);
}

export async function getProductByIdFromDb(id: string, opts?: ReadOpts): Promise<Product | null> {
  if (opts?.fresh) {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      return res.rows[0] ? mapDbRowToProduct(res.rows[0]) : null;
    }
    return getCustomProducts().find((p) => p.id === id) || null;
  }
  return (await allProducts()).find((p) => p.id === id) || null;
}

export async function getProductBySlugFromDb(slug: string, opts?: ReadOpts): Promise<Product | null> {
  const clean = decodeURIComponent(String(slug || "")).toLowerCase().trim();
  if (!clean) return null;
  if (opts?.fresh) {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("SELECT * FROM products WHERE LOWER(slug) = $1 OR LOWER(id) = $1 LIMIT 1", [clean]);
      return res.rows[0] ? mapDbRowToProduct(res.rows[0]) : null;
    }
  }
  const list = await allProducts(opts);
  return list.find((p) => p.slug.toLowerCase() === clean || p.id.toLowerCase() === clean) || null;
}

/** Sync helpers kept for older server components (JSON catalogue only). */
export function getAllProducts(): Product[] {
  return getCustomProducts();
}
export function getPublishedProducts(): Product[] {
  return getCustomProducts().filter((p) => p.status === "Published");
}

/* ------------------------------------------------------------------ writes */

export async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const all = await getProductsFromDb(undefined, { fresh: true });
  return all.some((p) => p.slug === slug && p.id !== exceptId);
}

export async function addProductToDb(body: Partial<Product> & Record<string, any>): Promise<Product> {
  const product = normalizeProduct({ ...body, id: body.id || `prod-${Date.now().toString(36)}`, updatedAt: new Date().toISOString() });
  if (!product.name || product.name === "Untitled product") throw new Error("Product name is required.");
  if (await slugTaken(product.slug)) throw new Error(`Another product already uses the link "${product.slug}".`);
  if (getDbPool()) return afterWrite(await upsertRow(product));
  return withFileLock(() => {
    const all = getCustomProducts();
    if (all.some((p) => p.id === product.id)) throw new Error("A product with this id already exists.");
    all.unshift(product);
    saveCustomProducts(all);
    return product;
  });
}

/**
 * Stock is only changed by an update that explicitly carries it: a variant (matched by size) or the
 * product without a `stock` key keeps its current stock (so saving a price edit cannot undo sales).
 */
function keepStockUnlessGiven(updates: Record<string, any>, existing: Product): Record<string, any> {
  const out = { ...updates };
  if (Array.isArray(out.variants)) {
    out.variants = out.variants.map((v: any) => {
      if (v && typeof v === "object" && !("stock" in v)) {
        const cur = (existing.variants || []).find((x) => x.size.trim().toLowerCase() === String(v.size ?? "").trim().toLowerCase());
        if (cur && typeof cur.stock === "number") return { ...v, stock: cur.stock };
      }
      return v;
    });
  }
  return out;
}

/**
 * Updates a product. `updatedAt` in the update (the value the editor loaded) enables optimistic
 * concurrency: if the product changed since (another admin, or stock taken by an order), a
 * ProductConflictError is thrown and nothing is saved.
 */
export async function updateProductInDb(id: string, updates: Partial<Product> & Record<string, any>): Promise<Product | null> {
  const existing = await getProductByIdFromDb(id, { fresh: true });
  if (!existing) return null;
  const { id: _ignored, updatedAt: expected, ...rest } = updates;
  if (expected !== undefined && expected !== null && expected !== "" && String(expected) !== String(existing.updatedAt || "")) {
    throw new ProductConflictError();
  }
  const now = new Date().toISOString();
  const next = normalizeProduct({ ...keepStockUnlessGiven(rest, existing), id, updatedAt: now }, existing);
  if (next.slug !== existing.slug && (await slugTaken(next.slug, id))) {
    throw new Error(`Another product already uses the link "${next.slug}".`);
  }
  const pool = getDbPool();
  if (pool) {
    if (expected) {
      // Same check, atomically: only update when the row is still the version the editor loaded.
      const placeholders = COLUMNS.map((_, i) => `$${i + 1}`);
      const sets = COLUMNS.filter((c) => c !== "id").map((c) => `${c} = ${placeholders[COLUMNS.indexOf(c)]}`).join(", ");
      const res = await pool.query(
        `UPDATE products SET ${sets}, updated_at = NOW() WHERE id = $1 AND date_trunc('milliseconds', updated_at) = $${COLUMNS.length + 1}::timestamptz RETURNING *`,
        [...productToRow(next), String(expected)]
      );
      if (!res.rows[0]) throw new ProductConflictError();
      return afterWrite(mapDbRowToProduct(res.rows[0]));
    }
    return afterWrite(await upsertRow(next));
  }
  return withFileLock(() => {
    const all = getCustomProducts();
    const i = all.findIndex((p) => p.id === id);
    if (i < 0) return null;
    if (expected && String(expected) !== String(all[i].updatedAt || "")) throw new ProductConflictError();
    all[i] = next;
    saveCustomProducts(all);
    return next;
  });
}

export async function deleteProductFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    const res = await pool.query("DELETE FROM products WHERE id = $1 RETURNING id", [id]);
    invalidateAndRevalidate("products", "categories");
    return res.rows.length > 0;
  }
  return withFileLock(() => {
    const all = getCustomProducts();
    const next = all.filter((p) => p.id !== id);
    if (next.length === all.length) return false;
    saveCustomProducts(next);
    return true;
  });
}

/* ------------------------------------------------------------------- stock */

export interface StockLine {
  id: string;
  /** Variant size ("500 g"); ignored for products without variants. */
  weight?: string;
  quantity: number;
}
export interface StockShortage {
  id: string;
  weight?: string;
  requested: number;
  available: number;
}
export type StockResult = { ok: true } | { ok: false; shortages: StockShortage[] };

/**
 * Applies stock deltas to an in-memory product list. Pure: returns the changed products and any shortages.
 * delta < 0 = sale, delta > 0 = restock. Untracked stock (null/undefined) is never changed.
 */
export function applyStockDeltas(
  products: Product[],
  lines: StockLine[],
  direction: -1 | 1
): { changed: Map<string, Product>; shortages: StockShortage[]; backInStock: string[] } {
  const byId = new Map(products.map((p) => [p.id, JSON.parse(JSON.stringify(p)) as Product]));
  const changed = new Map<string, Product>();
  const shortages: StockShortage[] = [];
  const backInStock: string[] = [];
  for (const line of lines) {
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    const p = byId.get(line.id);
    if (!p || qty === 0) continue;
    const variants = p.variants || [];
    if (variants.length) {
      const want = String(line.weight || variants[0].size).trim().toLowerCase();
      const v = variants.find((x) => x.size.trim().toLowerCase() === want);
      if (!v || typeof v.stock !== "number") continue; // unknown pack or not tracked
      const next = v.stock + direction * qty;
      if (next < 0) {
        shortages.push({ id: p.id, weight: v.size, requested: qty, available: v.stock });
        continue;
      }
      if (direction === 1 && v.stock <= 0 && next > 0) backInStock.push(p.id);
      v.stock = next;
    } else {
      if (typeof p.stock !== "number") continue;
      const next = p.stock + direction * qty;
      if (next < 0) {
        shortages.push({ id: p.id, requested: qty, available: p.stock });
        continue;
      }
      if (direction === 1 && p.stock <= 0 && next > 0) backInStock.push(p.id);
      p.stock = next;
    }
    changed.set(p.id, p);
  }
  return { changed, shortages, backInStock };
}

async function lockedProducts(client: PoolClient, ids: string[]): Promise<Product[]> {
  const res = await client.query("SELECT * FROM products WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE", [ids]);
  return res.rows.map(mapDbRowToProduct);
}

/**
 * Removes sold units, all-or-nothing: if ANY tracked line lacks stock, nothing changes and the shortages
 * are returned (the caller flags the paid order for review / refund instead of overselling silently).
 * Postgres: rows are locked with SELECT … FOR UPDATE inside one transaction, so two concurrent orders
 * can never both take the last unit.
 */
/** Postgres stock decrement on an open transaction (rows locked FOR UPDATE). All-or-nothing. */
export async function decrementStockWithClient(client: PoolClient, lines: StockLine[]): Promise<StockResult> {
  const ids = Array.from(new Set(lines.map((l) => l.id)));
  if (!ids.length) return { ok: true };
  const products = await lockedProducts(client, ids);
  const { changed, shortages } = applyStockDeltas(products, lines, -1);
  if (shortages.length) return { ok: false as const, shortages };
  for (const p of Array.from(changed.values())) {
    await client.query("UPDATE products SET stock = $2, variants = $3, updated_at = NOW() WHERE id = $1", [
      p.id,
      p.stock ?? null,
      JSON.stringify(p.variants || []),
    ]);
  }
  // The caller commits after this returns: onStockChanged() re-invalidates shortly after, covering the commit.
  if (changed.size) onStockChanged();
  return { ok: true as const };
}

export async function decrementStockForItems(lines: StockLine[]): Promise<StockResult> {
  const ids = Array.from(new Set(lines.map((l) => l.id)));
  if (!ids.length) return { ok: true };
  if (getDbPool()) {
    const r = await withTransaction((client) => decrementStockWithClient(client, lines));
    if (r.ok) onStockChanged(0); // committed now: drop immediately
    return r;
  }
  return withFileLock(() => {
    const all = getCustomProducts();
    const { changed, shortages } = applyStockDeltas(all, lines, -1);
    if (shortages.length) return { ok: false as const, shortages };
    const now = new Date().toISOString();
    if (changed.size) saveCustomProducts(all.map((p) => (changed.has(p.id) ? { ...changed.get(p.id)!, updatedAt: now } : p)));
    return { ok: true as const };
  });
}

/** Puts units back (cancelled order). Returns the ids of products that went from 0 to in stock. */
export async function incrementStockForItems(lines: StockLine[]): Promise<{ backInStock: string[] }> {
  const ids = Array.from(new Set(lines.map((l) => l.id)));
  if (!ids.length) return { backInStock: [] };
  if (getDbPool()) {
    const out = await withTransaction(async (client) => {
      const products = await lockedProducts(client, ids);
      const { changed, backInStock } = applyStockDeltas(products, lines, 1);
      for (const p of Array.from(changed.values())) {
        await client.query("UPDATE products SET stock = $2, variants = $3, updated_at = NOW() WHERE id = $1", [
          p.id,
          p.stock ?? null,
          JSON.stringify(p.variants || []),
        ]);
      }
      return { backInStock };
    });
    onStockChanged(0);
    return out;
  }
  return withFileLock(() => {
    const all = getCustomProducts();
    const { changed, backInStock } = applyStockDeltas(all, lines, 1);
    const now = new Date().toISOString();
    if (changed.size) saveCustomProducts(all.map((p) => (changed.has(p.id) ? { ...changed.get(p.id)!, updatedAt: now } : p)));
    return { backInStock };
  });
}

/** Category slug for a category name (falls back to a slug of the name). */
export function getCategorySlugByName(name: string): string {
  try {
    const f = fs.existsSync(dataDir("custom-categories.json")) ? dataDir("custom-categories.json") : seedDir("custom-categories.json");
    if (fs.existsSync(f)) {
      const cats = JSON.parse(fs.readFileSync(f, "utf-8") || "[]");
      const found = cats.find((c: any) => String(c.name || "").toLowerCase() === String(name || "").toLowerCase());
      if (found?.slug) return found.slug;
    }
  } catch {}
  return slugify(name);
}
