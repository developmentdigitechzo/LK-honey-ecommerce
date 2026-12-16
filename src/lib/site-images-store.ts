import fs from "fs";
import path from "path";
import { getDbPool } from "./db";
import { dataDir } from "./data-dir";

/**
 * Editable site images (Admin → Site images). No photos are shipped with the code yet:
 * every default is "" and the storefront shows its own placeholder until the owner uploads
 * real LK Honey photos. Keys are kept stable because pages read them by name.
 */
export const DEFAULT_SITE_IMAGES: Record<string, string> = Object.fromEntries(
  [
    "home_hero_blush",
    "home_hero_plum",
    "home_hero_navy",
    "home_hero_mauve",
    "home_bundle_box",
    "home_story_image",
    "home_brand_promise",
    "home_lifestyle_family",
    "home_community_bg",
    "story_banner",
    "story_chapter_1",
    "story_chapter_2",
    "story_chapter_3",
    "shop_banner",
    "category_banner",
    "category_bottom_banner",
    "blog_banner",
    "contact_banner",
    "contact_products_card",
    "login_card_image",
    "login_bg_banner",
  ].map((k) => [k, ""])
);

const IMAGES_FILE = dataDir("site-images.json");

export function getSiteImagesFromFile(): Record<string, string> {
  try {
    if (fs.existsSync(IMAGES_FILE)) {
      const raw = fs.readFileSync(IMAGES_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SITE_IMAGES, ...parsed };
    }
  } catch (err) {
    console.error("Error reading site-images.json:", err);
  }
  return { ...DEFAULT_SITE_IMAGES };
}

export function saveSiteImagesToFile(data: Record<string, string>): void {
  try {
    const dir = path.dirname(IMAGES_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(IMAGES_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing site-images.json:", err);
  }
}

export async function getSiteImagesFromDb(): Promise<Record<string, string>> {
  const fileData = getSiteImagesFromFile();
  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS site_images (
          image_key VARCHAR(100) PRIMARY KEY,
          url TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `).catch(() => {});

      const res = await pool.query("SELECT image_key, url FROM site_images");
      if (res && res.rows && res.rows.length > 0) {
        const dbData: Record<string, string> = {};
        for (const row of res.rows) {
          if (row.image_key && row.url) {
            dbData[row.image_key] = row.url;
          }
        }
        return { ...fileData, ...dbData };
      }
    }
  } catch (err: any) {
    console.error("site-images getSiteImagesFromDb error:", err.message);
  }
  return fileData;
}

export async function updateSiteImagesInDb(updates: Record<string, string>): Promise<Record<string, string>> {
  const current = await getSiteImagesFromDb();
  const merged = { ...current, ...updates };

  // Always update JSON file
  saveSiteImagesToFile(merged);

  try {
    const pool = getDbPool();
    if (pool) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS site_images (
          image_key VARCHAR(100) PRIMARY KEY,
          url TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `).catch(() => {});

      for (const [key, url] of Object.entries(updates)) {
        if (!key || typeof url !== "string") continue;
        await pool.query(
          `INSERT INTO site_images (image_key, url, updated_at)
           VALUES ($1, $2, CURRENT_TIMESTAMP)
           ON CONFLICT (image_key)
           DO UPDATE SET url = EXCLUDED.url, updated_at = CURRENT_TIMESTAMP`,
          [key, url]
        );
      }
    }
  } catch (err: any) {
    console.error("site-images updateSiteImagesInDb error:", err.message);
  }

  return merged;
}
