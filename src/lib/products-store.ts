import fs from "fs";
import path from "path";
import { Product } from "@/types";
import { getDbPool } from "./db";

const DATA_FILE = path.join(process.cwd(), "src", "data", "custom-products.json");

let hasImagesColumnCache: boolean | null = null;
let hasMaxOrderQtyColumnCache: boolean | null = null;
let hasPriceTiersColumnCache: boolean | null = null;

async function checkHasPriceTiersColumn(pool: any): Promise<boolean> {
  if (hasPriceTiersColumnCache !== null) return hasPriceTiersColumnCache;
  if (!pool) return false;
  try {
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS price_tiers JSONB DEFAULT '[]'::jsonb;`).catch(() => {});
    const res = await pool.query(`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'products' AND column_name = 'price_tiers'
      LIMIT 1;
    `);
    hasPriceTiersColumnCache = res.rows.length > 0;
    return hasPriceTiersColumnCache;
  } catch {
    return false;
  }
}

async function checkHasMaxOrderQtyColumn(pool: any): Promise<boolean> {
  if (hasMaxOrderQtyColumnCache !== null) return hasMaxOrderQtyColumnCache;
  if (!pool) return false;
  try {
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS max_order_quantity INT DEFAULT NULL;`).catch(() => {});
    const res = await pool.query(`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'products' AND column_name = 'max_order_quantity'
      LIMIT 1;
    `);
    hasMaxOrderQtyColumnCache = res.rows.length > 0;
    return hasMaxOrderQtyColumnCache;
  } catch {
    return false;
  }
}

async function checkHasImagesColumn(pool: any): Promise<boolean> {
  if (hasImagesColumnCache !== null) return hasImagesColumnCache;
  if (!pool) return false;
  try {
    // Attempt auto-migration if user has ALTER TABLE privileges
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;`).catch(() => {});
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS sales_count_mode VARCHAR(20) DEFAULT 'website';`).catch(() => {});
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS manual_sales_count INT DEFAULT 0;`).catch(() => {});
    await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS max_order_quantity INT DEFAULT NULL;`).catch(() => {});

    // Check whether the column exists in information_schema
    const res = await pool.query(`
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'products' AND column_name = 'images'
      LIMIT 1;
    `);
    hasImagesColumnCache = res.rows.length > 0;
    return hasImagesColumnCache;
  } catch (err: any) {
    console.warn("Could not check if images column exists:", err.message);
    return false;
  }
}

function safeJsonParam(val: any): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val === "string") {
    if (!val.trim()) return null;
    try {
      JSON.parse(val);
      return val;
    } catch {
      return JSON.stringify(val);
    }
  }
  return JSON.stringify(val);
}

export function syncProductToPostgres(p: Product): void {
  try {
    const pool = getDbPool();
    if (!pool) return;

    checkHasImagesColumn(pool).then((hasImages) => {
      const imagesArr = Array.isArray(p.images) && p.images.length > 0
        ? p.images
        : (p.image ? [p.image] : ["/images/zuhi/cat-modal-hijabs.svg"]);

      let query = "";
      let values: any[] = [];

      if (hasImages) {
        query = `
          INSERT INTO products (
            id, slug, name, weight, price, original_price, mrp, image,
            category_name, category_slug, rating, review_count, description,
            in_stock, stock, organic_cert, badge, hsn_code, is_featured,
            benefits, nutrition, variants, status, images, meta_title, meta_description,
            sales_count_mode, manual_sales_count
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26,
            $27, $28
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            name = EXCLUDED.name,
            weight = EXCLUDED.weight,
            price = EXCLUDED.price,
            original_price = EXCLUDED.original_price,
            mrp = EXCLUDED.mrp,
            image = EXCLUDED.image,
            category_name = EXCLUDED.category_name,
            category_slug = EXCLUDED.category_slug,
            rating = EXCLUDED.rating,
            review_count = EXCLUDED.review_count,
            description = EXCLUDED.description,
            in_stock = EXCLUDED.in_stock,
            stock = EXCLUDED.stock,
            organic_cert = EXCLUDED.organic_cert,
            badge = EXCLUDED.badge,
            hsn_code = EXCLUDED.hsn_code,
            is_featured = EXCLUDED.is_featured,
            benefits = EXCLUDED.benefits,
            nutrition = EXCLUDED.nutrition,
            variants = EXCLUDED.variants,
            status = EXCLUDED.status,
            images = EXCLUDED.images,
            meta_title = EXCLUDED.meta_title,
            meta_description = EXCLUDED.meta_description,
            sales_count_mode = EXCLUDED.sales_count_mode,
            manual_sales_count = EXCLUDED.manual_sales_count,
            updated_at = CURRENT_TIMESTAMP;
        `;
        values = [
          p.id,
          p.slug,
          p.name,
          p.weight || null,
          p.price || 0,
          p.originalPrice || p.price || 0,
          p.mrp || p.originalPrice || p.price || 0,
          p.image || imagesArr[0] || null,
          p.category || null,
          p.categorySlug || null,
          p.rating || 5.0,
          p.reviewCount || 0,
          p.description || null,
          p.inStock !== false,
          p.stock !== undefined ? p.stock : 50,
          p.organicCert || null,
          p.badge || null,
          p.hsnCode || null,
          Boolean(p.isFeatured),
          p.benefits ? JSON.stringify(p.benefits) : null,
          p.nutrition ? JSON.stringify(p.nutrition) : null,
          p.variants ? JSON.stringify(p.variants) : null,
          p.status || "Published",
          JSON.stringify(imagesArr),
          p.metaTitle || p.name || null,
          p.metaDescription || p.description || null,
          p.salesCountMode || "website",
          p.manualSalesCount !== undefined ? Math.max(0, Number(p.manualSalesCount)) : 0,
        ];
      } else {
        query = `
          INSERT INTO products (
            id, slug, name, weight, price, original_price, mrp, image,
            category_name, category_slug, rating, review_count, description,
            in_stock, stock, organic_cert, badge, hsn_code, is_featured,
            benefits, nutrition, variants, status, meta_title, meta_description,
            sales_count_mode, manual_sales_count
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
            $26, $27
          )
          ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            name = EXCLUDED.name,
            weight = EXCLUDED.weight,
            price = EXCLUDED.price,
            original_price = EXCLUDED.original_price,
            mrp = EXCLUDED.mrp,
            image = EXCLUDED.image,
            category_name = EXCLUDED.category_name,
            category_slug = EXCLUDED.category_slug,
            rating = EXCLUDED.rating,
            review_count = EXCLUDED.review_count,
            description = EXCLUDED.description,
            in_stock = EXCLUDED.in_stock,
            stock = EXCLUDED.stock,
            organic_cert = EXCLUDED.organic_cert,
            badge = EXCLUDED.badge,
            hsn_code = EXCLUDED.hsn_code,
            is_featured = EXCLUDED.is_featured,
            benefits = EXCLUDED.benefits,
            nutrition = EXCLUDED.nutrition,
            variants = EXCLUDED.variants,
            status = EXCLUDED.status,
            meta_title = EXCLUDED.meta_title,
            meta_description = EXCLUDED.meta_description,
            sales_count_mode = EXCLUDED.sales_count_mode,
            manual_sales_count = EXCLUDED.manual_sales_count,
            updated_at = CURRENT_TIMESTAMP;
        `;
        values = [
          p.id,
          p.slug,
          p.name,
          p.weight || null,
          p.price || 0,
          p.originalPrice || p.price || 0,
          p.mrp || p.originalPrice || p.price || 0,
          p.image || imagesArr[0] || null,
          p.category || null,
          p.categorySlug || null,
          p.rating || 5.0,
          p.reviewCount || 0,
          p.description || null,
          p.inStock !== false,
          p.stock !== undefined ? p.stock : 50,
          p.organicCert || null,
          p.badge || null,
          p.hsnCode || null,
          Boolean(p.isFeatured),
          p.benefits ? JSON.stringify(p.benefits) : null,
          p.nutrition ? JSON.stringify(p.nutrition) : null,
          p.variants ? JSON.stringify(p.variants) : null,
          p.status || "Published",
          p.metaTitle || p.name || null,
          p.metaDescription || p.description || null,
          p.salesCountMode || "website",
          p.manualSalesCount !== undefined ? Math.max(0, Number(p.manualSalesCount)) : 0,
        ];
      }

      pool.query(query, values).catch((err) => {
        console.error("Failed to sync product to PostgreSQL:", err.message);
      });
    }).catch(() => {});
  } catch (err: any) {
    console.error("Error in syncProductToPostgres:", err.message);
  }
}

export function mapDbRowToProduct(row: any): Product {
  let images: string[] = [];
  if (Array.isArray(row.images)) {
    images = row.images;
  } else if (typeof row.images === "string") {
    try {
      const parsed = JSON.parse(row.images);
      if (Array.isArray(parsed)) {
        images = parsed;
      } else if (typeof parsed === "string") {
        images = [parsed];
      }
    } catch {
      if (row.images.startsWith("/") || row.images.startsWith("http")) {
        images = [row.images];
      }
    }
  }

  if (images.length === 0 && row.image) {
    images = [row.image];
  }
  if (images.length === 0) {
    images = ["/images/zuhi/cat-modal-hijabs.svg"];
  }

  const primaryImage = images[0] || row.image || "/images/zuhi/cat-modal-hijabs.svg";

  return {
    id: String(row.id),
    slug: String(row.slug || ""),
    name: String(row.name || "Untitled Product"),
    weight: row.weight || undefined,
    price: Number(row.price) || 0,
    originalPrice: row.original_price && Number(row.original_price) > 0 ? Number(row.original_price) : undefined,
    mrp: row.mrp && Number(row.mrp) > 0 ? Number(row.mrp) : undefined,
    image: primaryImage,
    images,
    category: row.category_name || "Jersey Hijabs",
    categorySlug: row.category_slug || "cotton-collection",
    rating: Number(row.rating) || 5.0,
    reviewCount: Number(row.review_count) || 0,
    description: row.description || "",
    inStock: row.stock !== undefined && row.stock !== null ? Number(row.stock) > 0 : Boolean(row.in_stock),
    stock: Math.max(0, Number(row.stock) || 0),
    organicCert: row.organic_cert || undefined,
    badge: row.badge || undefined,
    hsnCode: row.hsn_code || undefined,
    isFeatured: Boolean(row.is_featured),
    benefits: Array.isArray(row.benefits)
      ? row.benefits
      : typeof row.benefits === "string"
      ? (() => { try { return JSON.parse(row.benefits); } catch { return []; } })()
      : [],
    nutrition: row.nutrition || undefined,
    variants: Array.isArray(row.variants)
      ? row.variants
      : typeof row.variants === "string"
      ? (() => { try { return JSON.parse(row.variants); } catch { return []; } })()
      : [],
    status: row.status || "Published",
    salesCountMode: (row.sales_count_mode === "manual" ? "manual" : "website") as "website" | "manual",
    manualSalesCount: Number(row.manual_sales_count) || 0,
    maxOrderQuantity:
      row.max_order_quantity !== null && row.max_order_quantity !== undefined && Number(row.max_order_quantity) > 0
        ? Math.floor(Number(row.max_order_quantity))
        : null,
    priceTiers: Array.isArray(row.price_tiers)
      ? row.price_tiers
      : typeof row.price_tiers === "string"
      ? (() => { try { return JSON.parse(row.price_tiers); } catch { return []; } })()
      : [],
    metaTitle: row.meta_title || row.name || undefined,
    metaDescription: row.meta_description || row.description || undefined,
  };
}

export async function getProductsFromDb(status?: string): Promise<Product[]> {
  const pool = getDbPool();
  if (pool) {
    try {
      await checkHasImagesColumn(pool);
      // One-time catalogue top-up (Handbags Collection + the Signature handbag product)
      await import("./seed-sync").then((m) => m.ensureStarterSeeds()).catch(() => {});
      // Auto-heal any products where stock was refilled (> 0) but in_stock was stuck as false
      await pool.query("UPDATE products SET in_stock = true WHERE stock > 0 AND in_stock = false;").catch(() => {});
      await pool.query("UPDATE products SET in_stock = false WHERE stock = 0 AND in_stock = true;").catch(() => {});

      const res = await pool.query(
        "SELECT * FROM products ORDER BY is_featured DESC, created_at DESC, id ASC"
      );
      const prods = res.rows.map(mapDbRowToProduct);
      if (status === "published") {
        return prods.filter((p) => p.status !== "Unpublished");
      }
      return prods;
    } catch (err: any) {
      console.error("Error fetching products from DB:", err.message);
    }
  }
  return status === "published" ? getPublishedProducts() : getAllProducts();
}

export async function getProductByIdFromDb(id: string): Promise<Product | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      await checkHasImagesColumn(pool);
      // Auto-heal any products where stock was refilled (> 0) but in_stock was stuck as false
      await pool.query("UPDATE products SET in_stock = true WHERE stock > 0 AND in_stock = false;").catch(() => {});
      await pool.query("UPDATE products SET in_stock = false WHERE stock = 0 AND in_stock = true;").catch(() => {});

      const res = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      if (res.rows.length > 0) return mapDbRowToProduct(res.rows[0]);
      return null;
    } catch (err: any) {
      console.error("Error fetching product by id from DB:", err.message);
    }
  }
  return getProductById(id) || null;
}

export async function getProductBySlugFromDb(slug: string): Promise<Product | null> {
  const clean = decodeURIComponent(slug).toLowerCase().trim();
  const pool = getDbPool();
  if (pool) {
    try {
      await checkHasImagesColumn(pool);
      // Auto-heal any products where stock was refilled (> 0) but in_stock was stuck as false
      await pool.query("UPDATE products SET in_stock = true WHERE stock > 0 AND in_stock = false;").catch(() => {});
      await pool.query("UPDATE products SET in_stock = false WHERE stock = 0 AND in_stock = true;").catch(() => {});

      const res = await pool.query(
        "SELECT * FROM products WHERE LOWER(TRIM(slug)) = $1 OR LOWER(TRIM(id)) = $1 LIMIT 1",
        [clean]
      );
      if (res.rows.length > 0) return mapDbRowToProduct(res.rows[0]);
    } catch (err: any) {
      console.error("Error fetching product by slug from DB:", err.message);
    }
  }
  return getProductBySlug(slug) || null;
}

export async function addProductToDb(body: any): Promise<Product> {
  const pool = getDbPool();
  const id = body.id || `prod-${Date.now()}`;
  const slug =
    body.slug ||
    (body.name || "new-product")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const categoryName = body.category || "Jersey Hijabs";
  const categorySlug = body.categorySlug || getCategorySlugByName(categoryName);
  const mainVariant = body.variants && body.variants.length > 0 ? body.variants[0] : null;
  const finalWeight = body.weight || mainVariant?.size || "Standard";
  const finalPrice = Number(body.price) || Number(mainVariant?.price) || 0;
  const finalMrp =
    Number(body.mrp) > 0
      ? Number(body.mrp)
      : Number(mainVariant?.mrp) > 0
      ? Number(mainVariant?.mrp)
      : Number(body.originalPrice) > 0
      ? Number(body.originalPrice)
      : 0;
  const fallbackImage = body.image || body.images?.[0] || "/images/zuhi/cat-modal-hijabs.svg";

  const stockQty = body.stock !== undefined ? Math.max(0, Number(body.stock)) : 50;
  const inStockVal = stockQty > 0 && body.inStock !== false;

  const imagesArr = Array.isArray(body.images) && body.images.length > 0
    ? body.images
    : (body.image ? [body.image] : [fallbackImage]);

  if (pool) {
    try {
      const hasImages = await checkHasImagesColumn(pool);
      let query = "";
      let values: any[] = [];

      if (hasImages) {
        query = `
          INSERT INTO products (
            id, slug, name, weight, price, original_price, mrp, image,
            category_name, category_slug, rating, review_count, description,
            in_stock, stock, organic_cert, badge, hsn_code, is_featured,
            benefits, nutrition, variants, status, images, meta_title, meta_description
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26
          ) RETURNING *;
        `;
        values = [
          id,
          slug,
          body.name.trim(),
          finalWeight,
          finalPrice,
          finalMrp,
          finalMrp,
          imagesArr[0] || fallbackImage,
          categoryName,
          categorySlug,
          body.rating || 5.0,
          body.reviewCount || 0,
          body.description || "",
          inStockVal,
          stockQty,
          body.organicCert || null,
          body.badge || null,
          body.hsnCode || null,
          Boolean(body.isFeatured),
          body.benefits ? JSON.stringify(body.benefits) : JSON.stringify([]),
          body.nutrition ? JSON.stringify(body.nutrition) : null,
          body.variants ? JSON.stringify(body.variants) : JSON.stringify([]),
          body.status || "Published",
          JSON.stringify(imagesArr),
          body.metaTitle || body.name.trim(),
          body.metaDescription || body.description || "",
        ];
      } else {
        query = `
          INSERT INTO products (
            id, slug, name, weight, price, original_price, mrp, image,
            category_name, category_slug, rating, review_count, description,
            in_stock, stock, organic_cert, badge, hsn_code, is_featured,
            benefits, nutrition, variants, status, meta_title, meta_description
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25
          ) RETURNING *;
        `;
        values = [
          id,
          slug,
          body.name.trim(),
          finalWeight,
          finalPrice,
          finalMrp,
          finalMrp,
          imagesArr[0] || fallbackImage,
          categoryName,
          categorySlug,
          body.rating || 5.0,
          body.reviewCount || 0,
          body.description || "",
          inStockVal,
          stockQty,
          body.organicCert || null,
          body.badge || null,
          body.hsnCode || null,
          Boolean(body.isFeatured),
          body.benefits ? JSON.stringify(body.benefits) : JSON.stringify([]),
          body.nutrition ? JSON.stringify(body.nutrition) : null,
          body.variants ? JSON.stringify(body.variants) : JSON.stringify([]),
          body.status || "Published",
          body.metaTitle || body.name.trim(),
          body.metaDescription || body.description || "",
        ];
      }

      const res = await pool.query(query, values);
      let finalRow = res.rows[0];
      if (await checkHasMaxOrderQtyColumn(pool)) {
        const limitVal =
          body.maxOrderQuantity !== undefined && body.maxOrderQuantity !== null && Number(body.maxOrderQuantity) > 0
            ? Math.floor(Number(body.maxOrderQuantity))
            : null;
        const limitRes = await pool.query(
          "UPDATE products SET max_order_quantity = $2 WHERE id = $1 RETURNING *",
          [finalRow.id, limitVal]
        );
        if (limitRes.rows[0]) finalRow = limitRes.rows[0];
      }
      if (Array.isArray(body.priceTiers) && (await checkHasPriceTiersColumn(pool))) {
        const tiersRes = await pool.query(
          "UPDATE products SET price_tiers = $2 WHERE id = $1 RETURNING *",
          [finalRow.id, JSON.stringify(body.priceTiers)]
        );
        if (tiersRes.rows[0]) finalRow = tiersRes.rows[0];
      }
      return mapDbRowToProduct(finalRow);
    } catch (err: any) {
      console.error("Error inserting product into DB:", err.message);
      throw err;
    }
  }
  return addProduct(body);
}

export async function updateProductInDb(id: string, updates: Partial<Product>): Promise<Product | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const existingRes = await pool.query("SELECT * FROM products WHERE id = $1", [id]);
      if (existingRes.rows.length === 0) return null;
      const existing = existingRes.rows[0];

      const categoryName = updates.category !== undefined ? updates.category : existing.category_name;
      const categorySlug = updates.categorySlug || (updates.category ? getCategorySlugByName(updates.category) : existing.category_slug);
      const mainVariant = updates.variants && updates.variants.length > 0 ? updates.variants[0] : null;
      const finalWeight = updates.weight !== undefined ? updates.weight : (mainVariant?.size || existing.weight);
      const finalPrice = updates.price !== undefined ? Number(updates.price) : (mainVariant?.price !== undefined ? Number(mainVariant.price) : Number(existing.price));
      const finalMrp = updates.mrp !== undefined
        ? Number(updates.mrp)
        : (updates.originalPrice !== undefined
            ? Number(updates.originalPrice)
            : (mainVariant?.mrp !== undefined
                ? Number(mainVariant.mrp)
                : (existing.mrp !== null && existing.mrp !== undefined ? Number(existing.mrp) : (existing.original_price ? Number(existing.original_price) : finalPrice))));
      const finalStock = updates.stock !== undefined ? Math.max(0, Number(updates.stock)) : Math.max(0, Number(existing.stock) || 0);
      const finalInStock = updates.inStock !== undefined
        ? (Boolean(updates.inStock) && finalStock > 0)
        : finalStock > 0;

      let existingImages: string[] = [];
      if (Array.isArray(existing.images)) {
        existingImages = existing.images;
      } else if (typeof existing.images === "string") {
        try {
          const parsed = JSON.parse(existing.images);
          if (Array.isArray(parsed)) existingImages = parsed;
        } catch {}
      }
      if (existingImages.length === 0 && existing.image) {
        existingImages = [existing.image];
      }

      const finalImages = updates.images !== undefined
        ? updates.images
        : existingImages;

      const finalImage = (finalImages && finalImages.length > 0)
        ? finalImages[0]
        : (updates.image || existing.image || "/images/zuhi/cat-modal-hijabs.svg");

      const finalFeatured = updates.isFeatured !== undefined ? Boolean(updates.isFeatured) : Boolean(existing.is_featured);

      const hasImages = await checkHasImagesColumn(pool);
      let query = "";
      let values: any[] = [];

      if (hasImages) {
        query = `
          UPDATE products SET
            name = COALESCE($2, name),
            slug = COALESCE($3, slug),
            weight = $4,
            price = $5,
            original_price = $6,
            mrp = $7,
            image = $8,
            category_name = $9,
            category_slug = $10,
            in_stock = $11,
            stock = $12,
            status = COALESCE($13, status),
            hsn_code = $14,
            is_featured = $15,
            benefits = COALESCE($16, benefits),
            variants = COALESCE($17, variants),
            description = COALESCE($18, description),
            images = COALESCE($19, images),
            meta_title = COALESCE($20, meta_title),
            meta_description = COALESCE($21, meta_description),
            sales_count_mode = COALESCE($22, sales_count_mode),
            manual_sales_count = COALESCE($23, manual_sales_count),
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING *;
        `;
        values = [
          id,
          updates.name !== undefined ? updates.name.trim() : null,
          updates.slug !== undefined ? updates.slug.trim() : null,
          finalWeight,
          finalPrice,
          finalMrp,
          finalMrp,
          finalImage,
          categoryName,
          categorySlug,
          finalInStock,
          finalStock,
          updates.status || null,
          updates.hsnCode !== undefined ? String(updates.hsnCode).trim() : existing.hsn_code,
          finalFeatured,
          updates.benefits !== undefined ? safeJsonParam(updates.benefits) : null,
          updates.variants !== undefined ? safeJsonParam(updates.variants) : null,
          updates.description !== undefined ? updates.description : null,
          updates.images !== undefined ? safeJsonParam(updates.images) : null,
          updates.metaTitle !== undefined ? updates.metaTitle : null,
          updates.metaDescription !== undefined ? updates.metaDescription : null,
          updates.salesCountMode !== undefined ? updates.salesCountMode : null,
          updates.manualSalesCount !== undefined ? Math.max(0, Number(updates.manualSalesCount)) : null,
        ];
      } else {
        query = `
          UPDATE products SET
            name = COALESCE($2, name),
            slug = COALESCE($3, slug),
            weight = $4,
            price = $5,
            original_price = $6,
            mrp = $7,
            image = $8,
            category_name = $9,
            category_slug = $10,
            in_stock = $11,
            stock = $12,
            status = COALESCE($13, status),
            hsn_code = $14,
            is_featured = $15,
            benefits = COALESCE($16, benefits),
            variants = COALESCE($17, variants),
            description = COALESCE($18, description),
            meta_title = COALESCE($19, meta_title),
            meta_description = COALESCE($20, meta_description),
            sales_count_mode = COALESCE($21, sales_count_mode),
            manual_sales_count = COALESCE($22, manual_sales_count),
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING *;
        `;
        values = [
          id,
          updates.name !== undefined ? updates.name.trim() : null,
          updates.slug !== undefined ? updates.slug.trim() : null,
          finalWeight,
          finalPrice,
          finalMrp,
          finalMrp,
          finalImage,
          categoryName,
          categorySlug,
          finalInStock,
          finalStock,
          updates.status || null,
          updates.hsnCode !== undefined ? String(updates.hsnCode).trim() : existing.hsn_code,
          finalFeatured,
          updates.benefits !== undefined ? safeJsonParam(updates.benefits) : null,
          updates.variants !== undefined ? safeJsonParam(updates.variants) : null,
          updates.description !== undefined ? updates.description : null,
          updates.metaTitle !== undefined ? updates.metaTitle : null,
          updates.metaDescription !== undefined ? updates.metaDescription : null,
          updates.salesCountMode !== undefined ? updates.salesCountMode : null,
          updates.manualSalesCount !== undefined ? Math.max(0, Number(updates.manualSalesCount)) : null,
        ];
      }

      const res = await pool.query(query, values);
      let updatedRow = res.rows[0];
      if (updates.maxOrderQuantity !== undefined && (await checkHasMaxOrderQtyColumn(pool))) {
        const limitVal =
          updates.maxOrderQuantity !== null && Number(updates.maxOrderQuantity) > 0
            ? Math.floor(Number(updates.maxOrderQuantity))
            : null;
        const limitRes = await pool.query(
          "UPDATE products SET max_order_quantity = $2 WHERE id = $1 RETURNING *",
          [id, limitVal]
        );
        if (limitRes.rows[0]) updatedRow = limitRes.rows[0];
      }
      if (updates.priceTiers !== undefined && (await checkHasPriceTiersColumn(pool))) {
        const tiersRes = await pool.query(
          "UPDATE products SET price_tiers = $2 WHERE id = $1 RETURNING *",
          [id, JSON.stringify(Array.isArray(updates.priceTiers) ? updates.priceTiers : [])]
        );
        if (tiersRes.rows[0]) updatedRow = tiersRes.rows[0];
      }
      return mapDbRowToProduct(updatedRow);
    } catch (err: any) {
      console.error("Error updating product in DB:", err.message);
      throw err;
    }
  }
  return updateProduct(id, updates);
}

export async function deleteProductFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("DELETE FROM products WHERE id = $1 RETURNING id", [id]);
      return res.rows.length > 0;
    } catch (err: any) {
      console.error("Error deleting product from DB:", err.message);
    }
  }
  return deleteProduct(id);
}

export const CATEGORY_MAP: Record<string, string> = {
  "Chiffon Collection": "chiffon-collection",
  "Shimmer Organza Collection": "shimmer-organza-collection",
  "Satin Collection": "satin-collection",
  "Cotton Collection": "cotton-collection",
  "Stonework Collection": "stonework-collection",
  "Luxury Collection": "luxury-collection",
  "Head Caps": "head-caps",
  "Hijab Essentials": "hijab-essentials",
  "Handbags Collection": "handbags-collection",
  // older names (before Nov 2026) still map correctly
  "Jersey Hijabs": "cotton-collection",
  "Premium Modal Hijabs": "cotton-collection",
  "Chiffon & Georgette": "chiffon-collection",
  "Satin & Silk Hijabs": "satin-collection",
  "Instant Hijabs": "cotton-collection",
  "Printed & Floral": "chiffon-collection",
  "Pins & Accessories": "hijab-essentials",
  "Gift Hampers": "luxury-collection",
};

const CATEGORIES_FILE = path.join(process.cwd(), "src", "data", "custom-categories.json");

export function getCategorySlugByName(name: string): string {
  try {
    if (fs.existsSync(CATEGORIES_FILE)) {
      const cats = JSON.parse(fs.readFileSync(CATEGORIES_FILE, "utf-8") || "[]");
      const found = cats.find((c: any) => c.name?.toLowerCase() === name.toLowerCase());
      if (found && found.slug) return found.slug;
    }
  } catch {}
  return (
    CATEGORY_MAP[name] ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

export function getCustomProducts(): Product[] {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, "[]", "utf-8");
      return [];
    }
    const content = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(content || "[]");
  } catch (err) {
    console.error("Error reading products DB:", err);
    return [];
  }
}

export function saveCustomProducts(products: Product[]): void {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(products, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving products DB:", err);
  }
}

export function decrementProductStockInJson(target: string, quantity: number): void {
  try {
    const products = getCustomProducts();
    const clean = target.toLowerCase().trim();
    const p = products.find(
      (prod) =>
        prod.id.toLowerCase() === clean ||
        prod.slug.toLowerCase() === clean ||
        prod.name.toLowerCase() === clean
    );
    if (p) {
      p.stock = Math.max(0, (Number(p.stock) || 0) - quantity);
      p.inStock = p.stock > 0;
      saveCustomProducts(products);
    }
  } catch (err) {
    console.error("decrementProductStockInJson error:", err);
  }
}

export async function decrementProductStockInDb(
  productIdOrSlugOrName: string,
  quantity: number,
  variantSize?: string
): Promise<boolean> {
  const qty = Math.max(1, Number(quantity) || 1);
  const target = String(productIdOrSlugOrName || "").trim();
  if (!target) return false;

  const pool = getDbPool();
  if (pool) {
    try {
      const existingRes = await pool.query(
        `SELECT id, stock, variants FROM products
         WHERE id = $1 OR slug = $1 OR LOWER(TRIM(name)) = LOWER(TRIM($1))
         LIMIT 1;`,
        [target]
      );
      if (existingRes.rows.length > 0) {
        const row = existingRes.rows[0];
        let variantsArr: any[] = [];
        try {
          variantsArr = Array.isArray(row.variants)
            ? row.variants
            : typeof row.variants === "string"
            ? JSON.parse(row.variants)
            : [];
        } catch {
          variantsArr = [];
        }

        const matchedIdx = variantSize
          ? variantsArr.findIndex((v) => String(v?.size || "").trim() === variantSize.trim())
          : -1;

        if (matchedIdx >= 0 && typeof variantsArr[matchedIdx]?.stock === "number") {
          variantsArr[matchedIdx] = {
            ...variantsArr[matchedIdx],
            stock: Math.max(0, Number(variantsArr[matchedIdx].stock) - qty),
          };
          const hasAllOrAny = variantsArr.some((v) => typeof v?.stock === "number");
          const newTotalStock = hasAllOrAny
            ? variantsArr.reduce((sum, v) => sum + (typeof v?.stock === "number" ? Math.max(0, Number(v.stock)) : 0), 0)
            : Math.max(0, (Number(row.stock) || 0) - qty);
          await pool.query(
            `UPDATE products
             SET variants = $2, stock = $3, in_stock = ($3 > 0), updated_at = CURRENT_TIMESTAMP
             WHERE id = $1;`,
            [row.id, JSON.stringify(variantsArr), newTotalStock]
          );
          return true;
        }

        await pool.query(
          `UPDATE products
           SET stock = GREATEST(0, stock - $1),
               in_stock = (GREATEST(0, stock - $1) > 0),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2;`,
          [qty, row.id]
        );
        return true;
      }
    } catch (err: any) {
      console.error("decrementProductStockInDb error:", err.message);
    }
  }

  decrementProductStockInJson(target, qty);
  return true;
}

// All products from Database for Admin / CRM (shows both Published and Unpublished)
export function getAllProducts(): Product[] {
  return getCustomProducts();
}

// Only Published products for Storefront / Shop (Unpublished are hidden)
export function getPublishedProducts(): Product[] {
  const all = getAllProducts();
  return all.filter((p) => p.status !== "Unpublished");
}

export function getProductBySlug(slug: string): Product | undefined {
  if (!slug) return undefined;
  const cleanSlug = decodeURIComponent(slug).toLowerCase().trim();
  const all = getAllProducts();
  return all.find(
    (p) =>
      p.slug?.toLowerCase().trim() === cleanSlug ||
      p.id?.toLowerCase().trim() === cleanSlug
  );
}

export function getProductById(id: string): Product | undefined {
  const all = getAllProducts();
  return all.find((p) => p.id === id);
}

export function getProductsByCategory(categorySlug: string): Product[] {
  if (!categorySlug) return [];
  const cleanCatSlug = decodeURIComponent(categorySlug).toLowerCase().trim();
  return getPublishedProducts().filter(
    (p) => p.categorySlug?.toLowerCase().trim() === cleanCatSlug
  );
}

export function getFeaturedProducts(): Product[] {
  const published = getPublishedProducts();
  const featured = published.filter((p) => p.isFeatured);
  return featured.length > 0 ? featured : published.slice(0, 4);
}

export function addProduct(product: Partial<Product>): Product {
  const custom = getCustomProducts();

  const categoryName = product.category || "Jersey Hijabs";
  const categorySlug = product.categorySlug || getCategorySlugByName(categoryName);

  const fallbackImage =
    product.image ||
    product.images?.[0] ||
    "/images/zuhi/cat-modal-hijabs.svg";

  // If variants exist, use the first variant's size & price as the main display values
  const mainVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;
  const finalWeight = product.weight || mainVariant?.size || "500g";
  const finalPrice = Number(product.price) || Number(mainVariant?.price) || 0;
  const finalMrp = Number(product.mrp) || Number(mainVariant?.mrp) || Number(product.originalPrice) || finalPrice;

  const newProduct: Product = {
    id: product.id || `custom-${Date.now()}`,
    slug:
      product.slug ||
      (product.name || "new-product")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    name: product.name || "Untitled Product",
    weight: finalWeight,
    price: finalPrice,
    originalPrice: finalMrp,
    mrp: finalMrp,
    image: fallbackImage,
    images: product.images && product.images.length > 0 ? product.images : [fallbackImage],
    category: categoryName,
    categorySlug: categorySlug,
    rating: product.rating || 5.0,
    reviewCount: product.reviewCount || 0,
    description: product.description || "",
    inStock: product.inStock !== undefined ? product.inStock : (Number(product.stock) > 0 || true),
    stock: product.stock !== undefined ? Number(product.stock) : 50,
    status: product.status || "Published",
    variants: product.variants || [],
    organicCert: product.organicCert || "100% Certified Organic",
    badge: product.badge || "New",
    isFeatured: Boolean(product.isFeatured),
    salesCountMode: product.salesCountMode || "website",
    manualSalesCount: product.manualSalesCount !== undefined ? Math.max(0, Number(product.manualSalesCount)) : 0,
    benefits: Array.isArray(product.benefits)
      ? product.benefits.map((b) => String(b).trim()).filter(Boolean)
      : [],
    shippingAmount: product.shippingAmount !== undefined ? Number(product.shippingAmount) : 40,
    maxOrderQuantity:
      product.maxOrderQuantity !== undefined && product.maxOrderQuantity !== null && Number(product.maxOrderQuantity) > 0
        ? Math.floor(Number(product.maxOrderQuantity))
        : null,
    priceTiers: Array.isArray(product.priceTiers) ? product.priceTiers : [],
    hsnCode: product.hsnCode !== undefined ? String(product.hsnCode).trim() : "",
    nutrition: product.nutrition || undefined,
    metaTitle: product.metaTitle || product.name || undefined,
    metaDescription: product.metaDescription || product.description || undefined,
  };

  // Add to the front of DB list
  custom.unshift(newProduct);
  saveCustomProducts(custom);
  syncProductToPostgres(newProduct);

  return newProduct;
}

export function updateProduct(id: string, updates: Partial<Product>): Product | null {
  const custom = getCustomProducts();
  const index = custom.findIndex((p) => p.id === id);

  if (index === -1) {
    return null;
  }

  const categoryName = updates.category;
  const categorySlug = categoryName ? (updates.categorySlug || getCategorySlugByName(categoryName)) : undefined;

  const mainVariant = updates.variants && updates.variants.length > 0 ? updates.variants[0] : null;
  const finalWeight = updates.weight || mainVariant?.size;
  const finalPrice = updates.price !== undefined ? Number(updates.price) : (mainVariant?.price !== undefined ? Number(mainVariant.price) : undefined);
  const finalMrp = updates.mrp !== undefined ? Number(updates.mrp) : (mainVariant?.mrp !== undefined ? Number(mainVariant.mrp) : undefined);

  const existing = custom[index];
  const updated: Product = {
    ...existing,
    ...updates,
    category: categoryName || existing.category,
    categorySlug: categorySlug || existing.categorySlug,
    weight: finalWeight || existing.weight,
    price: finalPrice !== undefined ? finalPrice : existing.price,
    originalPrice: finalMrp !== undefined ? finalMrp : (existing.originalPrice || existing.price),
    mrp: finalMrp !== undefined ? finalMrp : (existing.mrp || existing.price),
    stock: updates.stock !== undefined ? Number(updates.stock) : existing.stock,
    inStock: updates.stock !== undefined ? Number(updates.stock) > 0 : existing.inStock,
    status: updates.status || existing.status || "Published",
    variants: updates.variants || existing.variants || [],
    benefits: updates.benefits !== undefined
      ? (Array.isArray(updates.benefits) ? updates.benefits.map((b) => String(b).trim()).filter(Boolean) : [])
      : existing.benefits || [],
    images: updates.images || existing.images || [existing.image],
    image: updates.image || (updates.images && updates.images[0]) || existing.image,
    hsnCode: updates.hsnCode !== undefined ? String(updates.hsnCode).trim() : (existing.hsnCode || ""),
    maxOrderQuantity:
      updates.maxOrderQuantity !== undefined
        ? (updates.maxOrderQuantity !== null && Number(updates.maxOrderQuantity) > 0 ? Math.floor(Number(updates.maxOrderQuantity)) : null)
        : (existing.maxOrderQuantity ?? null),
    priceTiers: updates.priceTiers !== undefined
      ? (Array.isArray(updates.priceTiers) ? updates.priceTiers : [])
      : (existing.priceTiers || []),
    isFeatured: updates.isFeatured !== undefined ? Boolean(updates.isFeatured) : Boolean(existing.isFeatured),
    salesCountMode: updates.salesCountMode !== undefined ? updates.salesCountMode : (existing.salesCountMode || "website"),
    manualSalesCount: updates.manualSalesCount !== undefined ? Math.max(0, Number(updates.manualSalesCount)) : (existing.manualSalesCount || 0),
    metaTitle: updates.metaTitle !== undefined ? updates.metaTitle : existing.metaTitle,
    metaDescription: updates.metaDescription !== undefined ? updates.metaDescription : existing.metaDescription,
  };

  custom[index] = updated;
  saveCustomProducts(custom);
  syncProductToPostgres(updated);
  return updated;
}

export function deleteProduct(id: string): boolean {
  const custom = getCustomProducts();
  const filtered = custom.filter((p) => p.id !== id);
  if (filtered.length !== custom.length) {
    saveCustomProducts(filtered);
    deleteProductFromDb(id).catch(() => {});
    return true;
  }
  return false;
}

/**
 * Puts stock back (e.g. a cancelled order). Atomic in Postgres, JSON fallback like the decrement.
 * Returns whether the product was found and whether it was out of stock before.
 */
export async function incrementProductStockInDb(productId: string, quantity: number): Promise<{ found: boolean; wasOut: boolean }> {
  const qty = Math.max(1, Number(quantity) || 1);
  const target = String(productId || "").trim();
  if (!target) return { found: false, wasOut: false };
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(
        `UPDATE products SET stock = stock + $1, in_stock = true, updated_at = CURRENT_TIMESTAMP
         WHERE (id = $2 OR slug = $2) AND stock IS NOT NULL
         RETURNING stock;`,
        [qty, target]
      );
      if (res.rows.length > 0) return { found: true, wasOut: Number(res.rows[0].stock) - qty <= 0 };
    } catch (err: any) {
      console.error("incrementProductStockInDb error:", err.message);
    }
  }
  try {
    const products = getCustomProducts();
    const p = products.find((x) => x.id === target || x.slug === target);
    if (!p || p.stock === undefined || p.stock === null) return { found: !!p, wasOut: false };
    const wasOut = (Number(p.stock) || 0) <= 0;
    p.stock = (Number(p.stock) || 0) + qty;
    p.inStock = true;
    saveCustomProducts(products);
    return { found: true, wasOut };
  } catch (err) {
    console.error("incrementProductStockInJson error:", err);
    return { found: false, wasOut: false };
  }
}
