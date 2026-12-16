import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export const DEFAULT_SITE_IMAGES: Record<string, string> = {
  // Home Page (8 Images: 4 Hero Shades + Story + Promise + Lifestyle + Community)
  home_hero_blush: "/images/zuhi/hero/hero-blush.webp",
  home_hero_plum: "/images/zuhi/hero/hero-plum.webp",
  home_hero_navy: "/images/zuhi/hero/hero-navy.webp",
  home_hero_mauve: "/images/zuhi/hero/hero-mauve.webp",
  home_bundle_box: "/images/zuhi/bundle/bundle-box.webp",
  home_story_image: "/images/zuhi/story/story-model.webp",
  home_brand_promise: "/images/zuhi-promise-model.jpg",
  home_lifestyle_family: "/images/lifestyle-banner-bg.jpg",
  home_community_bg: "/images/banners/banner_community.jpg",

  // Our Story Page (4 Images: 1 Banner + 3 Chapters)
  story_banner: "/images/about-banner.jpg",
  story_chapter_1: "/images/story-chapter-1-v2.jpg",
  story_chapter_2: "/images/story-chapter-2.jpg",
  story_chapter_3: "/images/story-chapter-3.jpg",

  // Shop Page (1 Banner)
  shop_banner: "/images/banners/banner_shop.png",

  // Categories Page (2 Banners)
  category_banner: "/images/banners/banner_categories.png",
  category_bottom_banner: "/images/banners/category_drape_occasion.jpg",

  // Blog Page (1 Banner)
  blog_banner: "/images/banners/banner_blog.png",

  // Contact Page (2 Images)
  contact_banner: "/images/banners/banner_contact.png",
  contact_products_card: "/images/banners/contact_products_card.jpg",

  // Login Page (2 Images)
  login_card_image: "/images/banners/login_card.jpg",
  login_bg_banner: "/images/banners/banner_login.jpg",
};

const IMAGES_FILE = path.join(process.cwd(), "src", "data", "site-images.json");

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
