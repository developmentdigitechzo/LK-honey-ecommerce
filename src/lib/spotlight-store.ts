import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export interface SpotlightVariant {
  size: string;
  colorName?: string;
  colorHex?: string;
  image?: string;
  price: number;
  mrp?: number;
  isPopular?: boolean;
}

export interface SpotlightFeature {
  title: string;
  icon?: string;
}

export interface SpotlightProductData {
  enabled: boolean;
  badge: string;
  title: string;
  description: string;
  image: string;
  rating?: number;
  reviewCount?: number;
  features: SpotlightFeature[];
  variants: SpotlightVariant[];
  trustBadges?: {
    securePackagingText: string;
    freshDeliveryText: string;
  };
}

const DATA_FILE = path.join(process.cwd(), "src", "data", "spotlight-product.json");

const DEFAULT_SPOTLIGHT: SpotlightProductData = {
  "enabled": true,
  "badge": "WEBSITE EXCLUSIVE • LIMITED EDITION",
  "title": "Zuhi Luxe Structured Handbag",
  "description": "Crafted from ultra-soft premium vegan leather with elegant gold-tone accents. Designed with spacious compartments and a detachable strap — exclusively available on our website.",
  "image": "/images/zuhi/signature-handbag.jpg",
  "rating": 4.9,
  "reviewCount": 86,
  "features": [
    {
      "title": "Vegan Leather",
      "icon": "sparkles"
    },
    {
      "title": "Website Exclusive",
      "icon": "award"
    },
    {
      "title": "Dual Strap & Structured",
      "icon": "heart"
    }
  ],
  "variants": [
    {
      "size": "Mauve Blush",
      "colorName": "Mauve Blush",
      "colorHex": "#c28ba3",
      "image": "/images/zuhi/signature-handbag.jpg",
      "price": 1299,
      "mrp": 1899,
      "isPopular": true
    },
    {
      "size": "Pastel Sky Blue",
      "colorName": "Pastel Sky Blue",
      "colorHex": "#8eaec4",
      "image": "/images/zuhi/signature-handbag-blue.jpg",
      "price": 1299,
      "mrp": 1899,
      "isPopular": false
    },
    {
      "size": "Midnight Black",
      "colorName": "Midnight Black",
      "colorHex": "#1f1f23",
      "image": "/images/zuhi/signature-handbag-black.jpg",
      "price": 1299,
      "mrp": 1899,
      "isPopular": false
    }
  ],
  "trustBadges": {
    "securePackagingText": "Dust bag & Gift box included",
    "freshDeliveryText": "Fast dispatch"
  }
};

export function mapDbRowToSpotlight(row: any): SpotlightProductData {
  let features = DEFAULT_SPOTLIGHT.features;
  if (Array.isArray(row.features_json)) {
    features = row.features_json;
  } else if (typeof row.features_json === "string") {
    try {
      features = JSON.parse(row.features_json);
    } catch {}
  }

  let variants = DEFAULT_SPOTLIGHT.variants;
  if (Array.isArray(row.variants_json)) {
    variants = row.variants_json;
  } else if (typeof row.variants_json === "string") {
    try {
      variants = JSON.parse(row.variants_json);
    } catch {}
  }

  let trustBadges = DEFAULT_SPOTLIGHT.trustBadges;
  if (row.trust_badges_json && typeof row.trust_badges_json === "object") {
    trustBadges = row.trust_badges_json;
  } else if (typeof row.trust_badges_json === "string") {
    try {
      trustBadges = JSON.parse(row.trust_badges_json);
    } catch {}
  }

  return {
    enabled: row.enabled !== false,
    badge: row.badge || "OUR SIGNATURE PRODUCT",
    title: row.title || "Zuhi Signature Modal Hijab",
    description: row.description || "",
    image: row.image || "/images/zuhi/cat-modal-hijabs.svg",
    rating: Number(row.rating) || 4.9,
    reviewCount: Number(row.review_count) || 200,
    features,
    variants,
    trustBadges,
  };
}

export async function getSpotlightProductFromDb(): Promise<SpotlightProductData> {
  try {
    const pool = getDbPool();
    if (pool) {
      const res = await pool.query("SELECT * FROM spotlight_product WHERE id = 1 LIMIT 1");
      if (res.rows.length > 0) {
        return mapDbRowToSpotlight(res.rows[0]);
      }
    }
  } catch (err: any) {
    console.error("spotlight-store getSpotlightProductFromDb error:", err.message);
  }

  return getSpotlightProduct();
}

export async function saveSpotlightProductToDb(data: Partial<SpotlightProductData>): Promise<SpotlightProductData> {
  try {
    const pool = getDbPool();
    if (pool) {
      const current = await getSpotlightProductFromDb();
      const updated: SpotlightProductData = {
        ...current,
        ...data,
        features: data.features ?? current.features,
        variants: data.variants ?? current.variants,
        trustBadges: {
          securePackagingText:
            data.trustBadges?.securePackagingText ??
            current.trustBadges?.securePackagingText ??
            "Secure Packaging",
          freshDeliveryText:
            data.trustBadges?.freshDeliveryText ??
            current.trustBadges?.freshDeliveryText ??
            "Fresh delivery",
        },
      };

      await pool.query(
        `INSERT INTO spotlight_product (id, enabled, badge, title, description, image, rating, review_count, features_json, variants_json, trust_badges_json, updated_at)
         VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           enabled = EXCLUDED.enabled,
           badge = EXCLUDED.badge,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           image = EXCLUDED.image,
           rating = EXCLUDED.rating,
           review_count = EXCLUDED.review_count,
           features_json = EXCLUDED.features_json,
           variants_json = EXCLUDED.variants_json,
           trust_badges_json = EXCLUDED.trust_badges_json,
           updated_at = CURRENT_TIMESTAMP`,
        [
          updated.enabled,
          updated.badge,
          updated.title,
          updated.description,
          updated.image,
          updated.rating || 4.9,
          updated.reviewCount || 200,
          JSON.stringify(updated.features),
          JSON.stringify(updated.variants),
          JSON.stringify(updated.trustBadges),
        ]
      );

      return updated;
    }
  } catch (err: any) {
    console.error("spotlight-store saveSpotlightProductToDb error:", err.message);
  }

  return saveSpotlightProduct(data);
}

// ================= Legacy File Helpers (Fallback Only) =================
export function getSpotlightProduct(): SpotlightProductData {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return DEFAULT_SPOTLIGHT;
    }
    const content = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(content || "{}");
    return { ...DEFAULT_SPOTLIGHT, ...parsed };
  } catch (err) {
    console.error("Error reading spotlight data file:", err);
    return DEFAULT_SPOTLIGHT;
  }
}

export function saveSpotlightProduct(data: Partial<SpotlightProductData>): SpotlightProductData {
  try {
    const current = getSpotlightProduct();
    const updated: SpotlightProductData = {
      ...current,
      ...data,
      features: data.features ?? current.features,
      variants: data.variants ?? current.variants,
      trustBadges: {
        securePackagingText:
          data.trustBadges?.securePackagingText ??
          current.trustBadges?.securePackagingText ??
          "Secure Packaging",
        freshDeliveryText:
          data.trustBadges?.freshDeliveryText ??
          current.trustBadges?.freshDeliveryText ??
          "Fresh delivery",
      },
    };

    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(updated, null, 2), "utf-8");
    return updated;
  } catch (err) {
    console.error("Error writing spotlight data file:", err);
    throw new Error("Failed to save spotlight product data");
  }
}
