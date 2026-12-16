import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export interface ComboItem {
  id: string;
  title: string;
  slug: string;
  badge?: string;
  description: string;
  includedItems: string;
  price: number;
  mrp: number;
  image: string;
  images?: string[];
  inStock: boolean;
  status: "Published" | "Unpublished" | "active" | "draft";
  featured?: boolean;
  stock?: number;
  hsnCode?: string;
  benefits?: string[];
  updatedAt?: string;
}

/** Max combos that can be shown on the homepage. */
export const MAX_FEATURED_COMBOS = 4;

// Zuhi starter gift sets (same as src/data/combos.json) – used only when nothing is saved yet
export const DEFAULT_COMBOS: ComboItem[] = [
  {
    "id": "combo-everyday-trio",
    "title": "Everyday Essentials Trio",
    "slug": "everyday-essentials-trio",
    "badge": "Save ₹348 • Best Value",
    "description": "Three go-to jersey and modal hijabs in neutral shades that match almost everything in your wardrobe.",
    "includedItems": "Dusty Rose Jersey + Midnight Black Jersey + Mauve Modal",
    "price": 1099,
    "mrp": 1447,
    "image": "/images/combos/combo_everyday_trio.png",
    "inStock": true,
    "status": "active",
    "featured": true,
    "stock": 25
  },
  {
    "id": "combo-eid-hamper",
    "title": "Eid Glow Gift Hamper",
    "slug": "eid-glow-gift-hamper",
    "badge": "Festive Gifting",
    "description": "A champagne satin hijab, a blush chiffon and a pearl pin set — wrapped in a keepsake box, ready to gift.",
    "includedItems": "Champagne Satin Silk + Blush Chiffon + Pearl Pin Set",
    "price": 1299,
    "mrp": 1647,
    "image": "/images/combos/combo_eid_glow.png",
    "inStock": true,
    "status": "active",
    "featured": true,
    "stock": 20
  },
  {
    "id": "combo-bridal-luxe",
    "title": "Bridal Luxe Box",
    "slug": "bridal-luxe-box",
    "badge": "Premium",
    "description": "Our most elegant satin and silk pieces with magnetic pins and an underscarf for the big day and every function after.",
    "includedItems": "Champagne Satin + Berry Wine Silk + Magnetic Pins + Tube Underscarf",
    "price": 1799,
    "mrp": 2296,
    "image": "/images/combos/combo_bridal_luxe.png",
    "inStock": true,
    "status": "active",
    "featured": true,
    "stock": 10
  }
];

const JSON_PATH = path.join(process.cwd(), "src", "data", "combos.json");

function readJsonCombos(): ComboItem[] {
  try {
    if (fs.existsSync(JSON_PATH)) {
      const raw = fs.readFileSync(JSON_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.error("Error reading combos.json:", err);
  }
  return DEFAULT_COMBOS;
}

function writeJsonCombos(combos: ComboItem[]) {
  try {
    const dir = path.dirname(JSON_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(JSON_PATH, JSON.stringify(combos, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing combos.json:", err);
  }
}

let tableEnsured = false;
async function ensureCombosTable(pool: any) {
  if (tableEnsured) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_combos (
        id VARCHAR(100) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(150) NOT NULL,
        badge VARCHAR(100),
        description TEXT,
        included_items TEXT,
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        mrp NUMERIC(10,2) NOT NULL DEFAULT 0,
        image VARCHAR(255),
        in_stock BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(20) NOT NULL DEFAULT 'Published',
        featured BOOLEAN NOT NULL DEFAULT FALSE,
        images JSONB DEFAULT '[]'::jsonb,
        stock INTEGER DEFAULT 50,
        hsn_code VARCHAR(50),
        benefits JSONB DEFAULT '[]'::jsonb,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE product_combos ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE product_combos ADD COLUMN IF NOT EXISTS stock INTEGER DEFAULT 50;
      ALTER TABLE product_combos ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(50);
      ALTER TABLE product_combos ADD COLUMN IF NOT EXISTS benefits JSONB DEFAULT '[]'::jsonb;
    `);
    tableEnsured = true;
  } catch (err) {
    // If table creation fails due to permissions, log and fallback to json
    console.warn("Combos table check/create warning:", err);
  }
}

export async function getCombosFromDb(onlyActive = false): Promise<ComboItem[]> {
  const pool = getDbPool();
  if (pool) {
    try {
      await ensureCombosTable(pool);
      let query = "SELECT * FROM product_combos ORDER BY featured DESC, updated_at DESC";
      if (onlyActive) {
        query = "SELECT * FROM product_combos WHERE status IN ('Published', 'active') ORDER BY featured DESC, updated_at DESC";
      }
      const res = await pool.query(query);
      if (res.rows && res.rows.length > 0) {
        return res.rows.map((r: any) => {
          let parsedImages: string[] = [];
          if (Array.isArray(r.images)) {
            parsedImages = r.images;
          } else if (typeof r.images === "string") {
            try {
              const p = JSON.parse(r.images);
              if (Array.isArray(p)) parsedImages = p;
            } catch {}
          }
          if (parsedImages.length === 0 && r.image) {
            parsedImages = [r.image];
          }

          let parsedBenefits: string[] = [];
          if (Array.isArray(r.benefits)) {
            parsedBenefits = r.benefits;
          } else if (typeof r.benefits === "string") {
            try {
              const b = JSON.parse(r.benefits);
              if (Array.isArray(b)) parsedBenefits = b;
            } catch {}
          }
          if (parsedBenefits.length === 0 && r.included_items) {
            parsedBenefits = r.included_items.split("+").map((s: string) => s.trim()).filter(Boolean);
          }

          const stockNum = r.stock !== undefined && r.stock !== null ? Number(r.stock) : 50;
          const statusNorm: "Published" | "Unpublished" =
            r.status === "Unpublished" || r.status === "draft" ? "Unpublished" : "Published";

          return {
            id: r.id,
            title: r.title,
            slug: r.slug,
            badge: r.badge || "",
            description: r.description || "",
            includedItems: r.included_items || "",
            price: Number(r.price) || 0,
            mrp: Number(r.mrp) || 0,
            image: r.image || parsedImages[0] || "/images/zuhi/cat-modal-hijabs.svg",
            images: parsedImages,
            inStock: stockNum > 0 && r.in_stock !== false,
            stock: stockNum,
            hsnCode: r.hsn_code || "",
            benefits: parsedBenefits,
            status: statusNorm,
            featured: Boolean(r.featured),
            updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
          };
        });
      }

      // If database table is empty, seed with current local combos from JSON or DEFAULT_COMBOS
      const localCombos = readJsonCombos();
      for (const c of localCombos) {
        const seedBenefits = c.benefits && c.benefits.length > 0
          ? c.benefits
          : (c.includedItems ? c.includedItems.split("+").map((s) => s.trim()).filter(Boolean) : []);
        const seedImages = c.images && c.images.length > 0 ? c.images : [c.image || "/images/zuhi/cat-modal-hijabs.svg"];
        const seedStock = c.stock !== undefined ? c.stock : 50;
        await pool.query(
          `INSERT INTO product_combos (id, title, slug, badge, description, included_items, price, mrp, image, images, in_stock, status, featured, stock, hsn_code, benefits)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
           ON CONFLICT (id) DO UPDATE SET
             title = EXCLUDED.title,
             slug = EXCLUDED.slug,
             badge = EXCLUDED.badge,
             description = EXCLUDED.description,
             included_items = EXCLUDED.included_items,
             price = EXCLUDED.price,
             mrp = EXCLUDED.mrp,
             image = EXCLUDED.image,
             images = EXCLUDED.images,
             stock = EXCLUDED.stock,
             benefits = EXCLUDED.benefits`,
          [
            c.id,
            c.title,
            c.slug,
            c.badge || "",
            c.description || "",
            c.includedItems || "",
            c.price || 0,
            c.mrp || 0,
            c.image || seedImages[0],
            JSON.stringify(seedImages),
            c.inStock !== false,
            c.status === "Unpublished" ? "Unpublished" : "Published",
            c.featured !== false,
            seedStock,
            c.hsnCode || "",
            JSON.stringify(seedBenefits)
          ]
        );
      }
      return localCombos;
    } catch (err) {
      console.error("DB error fetching combos, falling back to JSON:", err);
    }
  }
  const fileCombos = readJsonCombos();
  return onlyActive ? fileCombos.filter((c) => c.status === "active" || c.status === "Published") : fileCombos;
}

/** Published combos currently marked "featured" (homepage), optionally ignoring one id. */
export async function countFeaturedCombos(excludeId?: string): Promise<number> {
  const all = await getCombosFromDb(true);
  return all.filter((c) => c.featured && c.id !== excludeId).length;
}

export async function saveComboToDb(combo: ComboItem): Promise<ComboItem> {
  const pool = getDbPool();
  const comboImages = Array.isArray(combo.images) && combo.images.length > 0
    ? combo.images
    : (combo.image ? [combo.image] : ["/images/zuhi/cat-modal-hijabs.svg"]);
  const primaryImage = comboImages[0] || combo.image || "/images/zuhi/cat-modal-hijabs.svg";
  combo.image = primaryImage;
  combo.images = comboImages;

  const stockNum = combo.stock !== undefined ? Math.max(0, Number(combo.stock)) : 50;
  const inStockVal = stockNum > 0 && combo.inStock !== false;
  const statusNorm: "Published" | "Unpublished" =
    combo.status === "Unpublished" || combo.status === "draft" ? "Unpublished" : "Published";
  const hsnVal = combo.hsnCode || "";

  const cleanBenefits = Array.isArray(combo.benefits)
    ? combo.benefits.map((b) => b.trim()).filter(Boolean)
    : (combo.includedItems ? combo.includedItems.split("+").map((s) => s.trim()).filter(Boolean) : []);

  combo.stock = stockNum;
  combo.inStock = inStockVal;
  combo.status = statusNorm;
  combo.hsnCode = hsnVal;
  combo.benefits = cleanBenefits;
  // Only combos the admin marked "featured" appear on the homepage (and only while published)
  combo.featured = Boolean(combo.featured) && statusNorm === "Published";

  if (pool) {
    try {
      await ensureCombosTable(pool);
      await pool.query(
        `INSERT INTO product_combos (id, title, slug, badge, description, included_items, price, mrp, image, images, in_stock, status, featured, stock, hsn_code, benefits, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           slug = EXCLUDED.slug,
           badge = EXCLUDED.badge,
           description = EXCLUDED.description,
           included_items = EXCLUDED.included_items,
           price = EXCLUDED.price,
           mrp = EXCLUDED.mrp,
           image = EXCLUDED.image,
           images = EXCLUDED.images,
           in_stock = EXCLUDED.in_stock,
           status = EXCLUDED.status,
           featured = EXCLUDED.featured,
           stock = EXCLUDED.stock,
           hsn_code = EXCLUDED.hsn_code,
           benefits = EXCLUDED.benefits,
           updated_at = CURRENT_TIMESTAMP`,
        [
          combo.id,
          combo.title,
          combo.slug,
          combo.badge || "",
          combo.description || "",
          combo.includedItems || "",
          combo.price,
          combo.mrp,
          primaryImage,
          JSON.stringify(comboImages),
          inStockVal,
          statusNorm,
          combo.featured,
          stockNum,
          hsnVal,
          JSON.stringify(cleanBenefits),
        ]
      );
    } catch (err) {
      console.error("DB error saving combo:", err);
    }
  }

  // Always update JSON backup
  const all = readJsonCombos();
  const idx = all.findIndex((c) => c.id === combo.id);
  if (idx >= 0) {
    all[idx] = { ...combo, updatedAt: new Date().toISOString() };
  } else {
    all.unshift({ ...combo, updatedAt: new Date().toISOString() });
  }
  writeJsonCombos(all);
  return combo;
}

export async function deleteComboFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      await ensureCombosTable(pool);
      await pool.query("DELETE FROM product_combos WHERE id = $1", [id]);
    } catch (err) {
      console.error("DB error deleting combo:", err);
    }
  }

  const all = readJsonCombos();
  const filtered = all.filter((c) => c.id !== id);
  writeJsonCombos(filtered);
  return true;
}

export async function decrementComboStockInDb(
  comboIdOrSlugOrTitle: string,
  quantity: number
): Promise<boolean> {
  const qty = Math.max(1, Number(quantity) || 1);
  const target = String(comboIdOrSlugOrTitle || "").trim();
  if (!target) return false;

  const pool = getDbPool();
  if (pool) {
    try {
      await ensureCombosTable(pool);
      const res = await pool.query(
        `UPDATE product_combos
         SET stock = GREATEST(0, stock - $1),
             in_stock = (GREATEST(0, stock - $1) > 0),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 OR slug = $2 OR LOWER(TRIM(title)) = LOWER(TRIM($2))
         RETURNING id, title, stock, in_stock;`,
        [qty, target]
      );
      if (res.rows.length > 0) {
        console.log(`Decremented combo "${res.rows[0].title}" by ${qty}. New stock: ${res.rows[0].stock}`);
      }
    } catch (err: any) {
      console.error("decrementComboStockInDb error:", err.message);
    }
  }

  // Update in combos.json backup as well
  try {
    const all = readJsonCombos();
    const idx = all.findIndex(
      (c) =>
        c.id === target ||
        c.slug === target ||
        c.title.toLowerCase().trim() === target.toLowerCase().trim()
    );
    if (idx >= 0) {
      const currentStock = all[idx].stock !== undefined ? all[idx].stock : 50;
      const newStock = Math.max(0, currentStock - qty);
      all[idx].stock = newStock;
      all[idx].inStock = newStock > 0;
      all[idx].updatedAt = new Date().toISOString();
      writeJsonCombos(all);
    }
  } catch (err) {
    console.error("decrementComboStockInJson error:", err);
  }

  return true;
}

/** Puts gift-set stock back (cancelled order). Postgres + combos.json, like the decrement. */
export async function incrementComboStockInDb(comboId: string, quantity: number): Promise<void> {
  const qty = Math.max(1, Number(quantity) || 1);
  const target = String(comboId || "").trim();
  if (!target) return;
  const pool = getDbPool();
  if (pool) {
    try {
      await ensureCombosTable(pool);
      await pool.query(
        `UPDATE product_combos SET stock = stock + $1, in_stock = true, updated_at = CURRENT_TIMESTAMP
         WHERE (id = $2 OR slug = $2) AND stock IS NOT NULL;`,
        [qty, target]
      );
    } catch (err: any) {
      console.error("incrementComboStockInDb error:", err.message);
    }
  }
  try {
    const all = readJsonCombos();
    const idx = all.findIndex((c) => c.id === target || c.slug === target);
    if (idx >= 0 && all[idx].stock !== undefined && all[idx].stock !== null) {
      all[idx].stock = (Number(all[idx].stock) || 0) + qty;
      all[idx].inStock = true;
      all[idx].updatedAt = new Date().toISOString();
      writeJsonCombos(all);
    }
  } catch (err) {
    console.error("incrementComboStockInJson error:", err);
  }
}
