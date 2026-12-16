import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export interface HijabBundleItem {
  id: string;
  title: string;
  slug: string;
  badge?: string;
  packCount?: string;
  shadesIncluded: string;
  description: string;
  price: number;
  mrp: number;
  image: string;
  images?: string[];
  stock: number;
  inStock: boolean;
  status: "Published" | "Unpublished";
  featured?: boolean;
  maxOrderQuantity?: number | null;
  cardLimits?: Record<string, number | null>;
  updatedAt?: string;
}

/**
 * Parse `shadesIncluded` supporting both per-card format:
 *   "Card A: Beige, Chocolate\nCard B: Blue, Ice Mint"
 * and legacy flat comma-separated format:
 *   "Beige, Chocolate, Blue"
 */
export function parseBundleCardShades(raw?: string): Record<string, string[]> {
  const text = String(raw || "").trim();
  if (!text) return {};
  const lines = text
    .split(/\r?\n|\|/)
    .map((l) => l.trim())
    .filter(Boolean);
  const result: Record<string, string[]> = {};
  let hasCardPrefix = false;
  for (const line of lines) {
    const m = line.match(/^(Card\s+[A-Z0-9]+|Main)\s*:\s*(.+)$/i);
    if (m) {
      hasCardPrefix = true;
      const key = m[1].replace(/\s+/g, " ").replace(/^card/i, "Card").trim();
      const shades = m[2]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (shades.length > 0) result[key] = shades;
    }
  }
  if (hasCardPrefix) return result;
  const flat = text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (flat.length > 0) result._default = flat;
  return result;
}

export function getBundleAllShades(raw?: string): string[] {
  const parsed = parseBundleCardShades(raw);
  const seen = new Set<string>();
  const all: string[] = [];
  for (const list of Object.values(parsed)) {
    for (const s of list) {
      if (!seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        all.push(s);
      }
    }
  }
  return all;
}

export const DEFAULT_BUNDLES: HijabBundleItem[] = [
  {
    id: "bundle-special-edition-10",
    title: "Special Edition Shades — 10 Hijab Box",
    slug: "special-edition-shades-10-hijab-box",
    badge: "10 Hijabs Box • Chart B",
    packCount: "10 Hijabs",
    shadesIncluded:
      "Dusty Blue, Pearl Grey, Plum, Orchid Pink, Mauve, Wine, Aubergine, Taupe, Rose Pink, Lilac Grey",
    description:
      "Buy the complete Special Edition 10-shade hijab box together. Handpicked everyday and festive tones packed in a neat keepsake presentation box.",
    price: 3499,
    mrp: 4990,
    image: "/images/bundles/special-edition-shades.jpg",
    images: ["/images/bundles/special-edition-shades.jpg"],
    stock: 20,
    inStock: true,
    status: "Published",
    featured: true,
  },
];

const JSON_PATH = path.join(process.cwd(), "src", "data", "bundles.json");

function readJsonBundles(): HijabBundleItem[] {
  try {
    if (fs.existsSync(JSON_PATH)) {
      const raw = fs.readFileSync(JSON_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.error("Error reading bundles.json:", err);
  }
  return DEFAULT_BUNDLES;
}

function writeJsonBundles(items: HijabBundleItem[]): void {
  try {
    const dir = path.dirname(JSON_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(JSON_PATH, JSON.stringify(items, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing bundles.json:", err);
  }
}

async function ensureBundlesTable(): Promise<boolean> {
  const pool = getDbPool();
  if (!pool) return false;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bundles (
        id VARCHAR(120) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) UNIQUE NOT NULL,
        badge VARCHAR(120),
        pack_count VARCHAR(80),
        shades_included TEXT,
        description TEXT,
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        mrp NUMERIC(10,2) NOT NULL DEFAULT 0,
        image TEXT,
        images JSONB DEFAULT '[]'::jsonb,
        stock INTEGER DEFAULT 20,
        in_stock BOOLEAN DEFAULT TRUE,
        status VARCHAR(40) DEFAULT 'Published',
        featured BOOLEAN DEFAULT FALSE,
        max_order_quantity INTEGER,
        card_limits JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await pool.query(`ALTER TABLE bundles ADD COLUMN IF NOT EXISTS max_order_quantity INTEGER;`);
    await pool.query(`ALTER TABLE bundles ADD COLUMN IF NOT EXISTS card_limits JSONB DEFAULT '{}'::jsonb;`);
    const countRes = await pool.query("SELECT COUNT(*) FROM bundles");
    if (Number(countRes.rows[0]?.count || 0) === 0) {
      const seed = readJsonBundles();
      for (const b of seed) {
        await pool.query(
          `INSERT INTO bundles (id, title, slug, badge, pack_count, shades_included, description, price, mrp, image, images, stock, in_stock, status, featured)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15)
           ON CONFLICT (id) DO NOTHING`,
          [
            b.id,
            b.title,
            b.slug,
            b.badge || "",
            b.packCount || "",
            b.shadesIncluded || "",
            b.description || "",
            Number(b.price) || 0,
            Number(b.mrp) || 0,
            b.image || "",
            JSON.stringify(b.images || (b.image ? [b.image] : [])),
            Number(b.stock ?? 20),
            b.inStock !== false,
            b.status || "Published",
            Boolean(b.featured),
          ]
        );
      }
    }
    return true;
  } catch (err) {
    console.error("ensureBundlesTable error:", err);
    return false;
  }
}

function mapRow(row: any): HijabBundleItem {
  const imgs = Array.isArray(row.images) ? row.images : [];
  const mainImg = row.image || imgs[0] || "/images/bundles/special-edition-shades.jpg";
  const rawLimits =
    row.card_limits && typeof row.card_limits === "object" && !Array.isArray(row.card_limits)
      ? row.card_limits
      : {};
  const maxQty =
    row.max_order_quantity !== null && row.max_order_quantity !== undefined && Number(row.max_order_quantity) > 0
      ? Math.floor(Number(row.max_order_quantity))
      : null;
  return {
    id: String(row.id),
    title: String(row.title || "Untitled Bundle"),
    slug: String(row.slug || ""),
    badge: row.badge || "",
    packCount: row.pack_count || "",
    shadesIncluded: row.shades_included || "",
    description: row.description || "",
    price: Number(row.price) || 0,
    mrp: Number(row.mrp) || Number(row.price) || 0,
    image: mainImg,
    images: imgs.length ? imgs : [mainImg],
    stock: Number(row.stock ?? 20),
    inStock: row.in_stock !== false && Number(row.stock ?? 20) > 0,
    status: row.status === "Unpublished" ? "Unpublished" : "Published",
    featured: Boolean(row.featured),
    maxOrderQuantity: maxQty,
    cardLimits: rawLimits,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
  };
}

export async function getBundlesFromDb(onlyPublished = false): Promise<HijabBundleItem[]> {
  const pool = getDbPool();
  if (pool && (await ensureBundlesTable())) {
    try {
      const res = await pool.query(
        onlyPublished
          ? "SELECT * FROM bundles WHERE status = 'Published' ORDER BY featured DESC, created_at DESC"
          : "SELECT * FROM bundles ORDER BY created_at DESC"
      );
      return res.rows.map(mapRow);
    } catch (err) {
      console.error("getBundlesFromDb error:", err);
    }
  }
  const all = readJsonBundles();
  return onlyPublished ? all.filter((b) => b.status === "Published") : all;
}

export async function saveBundleToDb(input: Partial<HijabBundleItem>): Promise<HijabBundleItem> {
  const title = String(input.title || "Hijab Bundle").trim();
  const baseSlug =
    String(input.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const id = input.id?.trim() || `bundle-${Date.now()}`;
  const slug = input.id ? baseSlug : `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  const image = String(input.image || "/images/bundles/special-edition-shades.jpg").trim();
  const images = Array.isArray(input.images) && input.images.length ? input.images : [image];
  const stock = Math.max(0, Number(input.stock ?? 20));
  const rawMax = input.maxOrderQuantity;
  const maxOrderQuantity =
    rawMax !== null && rawMax !== undefined && Number(rawMax) > 0
      ? Math.floor(Number(rawMax))
      : null;
  const cardLimits: Record<string, number | null> = {};
  if (input.cardLimits && typeof input.cardLimits === "object") {
    for (const [k, v] of Object.entries(input.cardLimits)) {
      if (v !== null && v !== undefined && Number(v) > 0) {
        cardLimits[k] = Math.floor(Number(v));
      }
    }
  }
  const item: HijabBundleItem = {
    id,
    title,
    slug: input.slug?.trim() || slug,
    badge: String(input.badge || "").trim(),
    packCount: String(input.packCount || "").trim(),
    shadesIncluded: String(input.shadesIncluded || "").trim(),
    description: String(input.description || "").trim(),
    price: Math.max(0, Number(input.price) || 0),
    mrp: Math.max(0, Number(input.mrp) || Number(input.price) || 0),
    image,
    images,
    stock,
    inStock: stock > 0 && input.inStock !== false,
    status: input.status === "Unpublished" ? "Unpublished" : "Published",
    featured: Boolean(input.featured),
    maxOrderQuantity,
    cardLimits,
    updatedAt: new Date().toISOString(),
  };

  const pool = getDbPool();
  if (pool && (await ensureBundlesTable())) {
    await pool.query(
      `INSERT INTO bundles (id, title, slug, badge, pack_count, shades_included, description, price, mrp, image, images, stock, in_stock, status, featured, max_order_quantity, card_limits, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17::jsonb,CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         slug = EXCLUDED.slug,
         badge = EXCLUDED.badge,
         pack_count = EXCLUDED.pack_count,
         shades_included = EXCLUDED.shades_included,
         description = EXCLUDED.description,
         price = EXCLUDED.price,
         mrp = EXCLUDED.mrp,
         image = EXCLUDED.image,
         images = EXCLUDED.images,
         stock = EXCLUDED.stock,
         in_stock = EXCLUDED.in_stock,
         status = EXCLUDED.status,
         featured = EXCLUDED.featured,
         max_order_quantity = EXCLUDED.max_order_quantity,
         card_limits = EXCLUDED.card_limits,
         updated_at = CURRENT_TIMESTAMP`,
      [
        item.id,
        item.title,
        item.slug,
        item.badge,
        item.packCount,
        item.shadesIncluded,
        item.description,
        item.price,
        item.mrp,
        item.image,
        JSON.stringify(item.images),
        item.stock,
        item.inStock,
        item.status,
        item.featured,
        item.maxOrderQuantity ?? null,
        JSON.stringify(item.cardLimits || {}),
      ]
    );
  }

  const all = readJsonBundles();
  const idx = all.findIndex((b) => b.id === item.id);
  if (idx >= 0) all[idx] = item;
  else all.unshift(item);
  writeJsonBundles(all);

  return item;
}

export async function deleteBundleFromDb(id: string): Promise<void> {
  const pool = getDbPool();
  if (pool && (await ensureBundlesTable())) {
    await pool.query("DELETE FROM bundles WHERE id = $1", [id]);
  }
  const all = readJsonBundles().filter((b) => b.id !== id);
  writeJsonBundles(all);
}
