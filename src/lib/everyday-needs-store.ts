import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export interface EverydayNeedItem {
  id: string;
  title: string;
  subtitle?: string;
  image: string;
  iconName: string;
  href: string;
  productId?: string;
  /** Products shown on this card's /occasion/<id> page (ticked per product in Admin → Products). */
  productIds?: string[];
}

export interface EverydayNeedsData {
  sectionHeading: string;
  sectionSubtitle: string;
  items: EverydayNeedItem[];
}

const DATA_FILE = path.join(process.cwd(), "src", "data", "everyday-needs.json");

const DEFAULT_DATA: EverydayNeedsData = {
  sectionHeading: "Shop by Occasion",
  sectionSubtitle: "Find the perfect drape for every moment of your day",
  items: [
    {
      id: "need_1",
      title: "Everyday, Casual & College Look",
      subtitle: "Your everyday favourites, designed for effortless styling, comfort and elegance.",
      image: "/images/occasions/occasion_college_days.png",
      iconName: "graduation-cap",
      href: "/occasion/need_1",
      productIds: ["zh-malaysian-heavy-chiffon-2m"],
    },
    {
      id: "need_2",
      title: "Office & Professional Looks",
      subtitle: "Polished, graceful drapes for work days",
      image: "/images/occasions/occasion_everyday_office.png",
      iconName: "briefcase",
      href: "/occasion/need_2",
      productIds: ["zh-malaysian-georgette-earthy", "prod-1796033476891"],
    },
    {
      id: "need_3",
      title: "Party & Occasion Wear",
      subtitle: "Shimmer, dual-tone & stone organza",
      image: "/images/occasions/occasion_weddings_functions.png",
      iconName: "sparkles",
      href: "/occasion/need_3",
      productIds: ["prod-1796296121695", "zh-premium-organza-shimmer-2tone", "zh-yusraa-organza-shimmer-stone-t00813"],
    },
    {
      id: "need_4",
      title: "Cotton Collection",
      subtitle: "Breathable cotton for all-day comfort",
      image: "/images/occasions/occasion_extra_sage.png",
      iconName: "leaf",
      href: "/occasion/need_4",
      productIds: ["zh-premium-turkish-cotton-shimmer", "zh-premium-modal-cotton-48", "zh-premium-malaysian-crinkle-cotton"],
    },
    {
      id: "need_5",
      title: "Luxury Hijabs",
      subtitle: "Premium heavy stonework, more arriving soon",
      image: "/images/occasions/occasion_eid_occasions.png",
      iconName: "gift",
      href: "/occasion/need_5",
      productIds: ["zh-bridal-radiance-collection"],
    },
  ],
};

/**
 * Data saved before occasion product lists existed has no `productIds` on any card.
 * Such data is replaced by the occasion cards above (headings + products from the store's list),
 * so the change reaches the live site without anyone re-entering it. Once saved, admin edits win.
 */
export function withOccasionDefaults(data: EverydayNeedsData): EverydayNeedsData {
  const hasLists = (data.items || []).some((i) => Array.isArray(i.productIds));
  if (hasLists) return data;
  return { ...data, sectionHeading: data.sectionHeading || DEFAULT_DATA.sectionHeading, items: DEFAULT_DATA.items };
}

export async function getEverydayNeedsFromDb(): Promise<EverydayNeedsData> {
  return withOccasionDefaults(await readEverydayNeeds());
}

async function readEverydayNeeds(): Promise<EverydayNeedsData> {
  const fallback = getEverydayNeeds();
  let sectionHeading = fallback.sectionHeading || "Shop by Occasion";
  let sectionSubtitle =
    fallback.sectionSubtitle ||
    "Find the perfect drape for every moment of your day";
  let items: EverydayNeedItem[] = fallback.items || [];

  try {
    const pool = getDbPool();
    if (pool) {
      // 1. Ensure tables exist
      await pool.query(`
        CREATE TABLE IF NOT EXISTS everyday_needs_settings (
          id INT PRIMARY KEY DEFAULT 1,
          section_heading VARCHAR(255) NOT NULL DEFAULT 'Shop by Occasion',
          section_subtitle TEXT NOT NULL DEFAULT 'Find the perfect drape for every moment of your day',
          items_data JSONB DEFAULT NULL,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS everyday_needs (
          id VARCHAR(50) PRIMARY KEY,
          title VARCHAR(150) NOT NULL,
          subtitle VARCHAR(255) DEFAULT NULL,
          image VARCHAR(255) NOT NULL,
          icon_name VARCHAR(50) DEFAULT 'leaf',
          href VARCHAR(255) NOT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. Try reading from everyday_needs_settings first (contains complete json snapshot)
      try {
        const headerRes = await pool.query(
          "SELECT section_heading, section_subtitle, items_data FROM everyday_needs_settings WHERE id = 1"
        );
        if (headerRes.rows.length > 0) {
          if (headerRes.rows[0].section_heading) {
            sectionHeading = headerRes.rows[0].section_heading;
          }
          if (headerRes.rows[0].section_subtitle) {
            sectionSubtitle = headerRes.rows[0].section_subtitle;
          }
          const rawItems = headerRes.rows[0].items_data;
          const parsedItems = typeof rawItems === "string" ? JSON.parse(rawItems) : rawItems;
          if (Array.isArray(parsedItems) && parsedItems.length > 0) {
            return {
              sectionHeading,
              sectionSubtitle,
              items: parsedItems,
            };
          }
        }
      } catch (hErr: any) {
        console.error("everyday-needs-store header read error:", hErr.message);
      }

      // 3. Fallback: Read items from everyday_needs table
      const res = await pool.query("SELECT * FROM everyday_needs ORDER BY sort_order ASC, created_at ASC");
      if (res.rows.length > 0) {
        items = res.rows.map((row) => ({
          id: String(row.id),
          title: row.title,
          subtitle: row.subtitle || "",
          image: row.image,
          iconName: row.icon_name || "leaf",
          href: row.href,
        }));
        return {
          sectionHeading,
          sectionSubtitle,
          items,
        };
      }
    }
  } catch (err: any) {
    console.error("everyday-needs-store getEverydayNeedsFromDb error:", err.message);
  }

  return {
    ...fallback,
    sectionHeading,
    sectionSubtitle,
    items,
  };
}

export async function saveEverydayNeedsToDb(data: EverydayNeedsData): Promise<boolean> {
  // Always update JSON file synchronously so local/offline fallback stays in sync
  saveEverydayNeeds(data);

  try {
    const pool = getDbPool();
    if (pool) {
      // 1. Ensure tables exist
      await pool.query(`
        CREATE TABLE IF NOT EXISTS everyday_needs_settings (
          id INT PRIMARY KEY DEFAULT 1,
          section_heading VARCHAR(255) NOT NULL DEFAULT 'Shop by Occasion',
          section_subtitle TEXT NOT NULL DEFAULT 'Find the perfect drape for every moment of your day',
          items_data JSONB DEFAULT NULL,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS everyday_needs (
          id VARCHAR(50) PRIMARY KEY,
          title VARCHAR(150) NOT NULL,
          subtitle VARCHAR(255) DEFAULT NULL,
          image VARCHAR(255) NOT NULL,
          icon_name VARCHAR(50) DEFAULT 'leaf',
          href VARCHAR(255) NOT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 2. Ensure items_data column exists if table was created in an older schema
      try {
        await pool.query("ALTER TABLE everyday_needs_settings ADD COLUMN IF NOT EXISTS items_data JSONB DEFAULT NULL;");
      } catch {}

      // 3. Upsert heading, subtitle and full items JSON in everyday_needs_settings
      await pool.query(`
        INSERT INTO everyday_needs_settings (id, section_heading, section_subtitle, items_data, updated_at)
        VALUES (1, $1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          section_heading = EXCLUDED.section_heading,
          section_subtitle = EXCLUDED.section_subtitle,
          items_data = EXCLUDED.items_data,
          updated_at = CURRENT_TIMESTAMP;
      `, [
        data.sectionHeading || "Shop by Occasion",
        data.sectionSubtitle || "Find the perfect drape for every moment of your day",
        JSON.stringify(data.items || []),
      ]);

      // 4. Clean & re-insert rows in everyday_needs table
      if (Array.isArray(data.items) && data.items.length > 0) {
        await pool.query("DELETE FROM everyday_needs;");
        let order = 1;
        for (const item of data.items) {
          const itemId = item.id || `need_${order}`;
          await pool.query(
            `INSERT INTO everyday_needs (id, title, subtitle, image, icon_name, href, sort_order, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)`,
            [itemId, item.title, item.subtitle || null, item.image, item.iconName || "leaf", item.href, order++]
          );
        }
      }
      return true;
    }
  } catch (err: any) {
    console.error("everyday-needs-store saveEverydayNeedsToDb error:", err.message);
    throw err;
  }

  return true;
}

// ================= Legacy File Helpers (Fallback Only) =================
export function getEverydayNeeds(): EverydayNeedsData {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return DEFAULT_DATA;
    }
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      sectionHeading: parsed.sectionHeading || DEFAULT_DATA.sectionHeading,
      sectionSubtitle: parsed.sectionSubtitle || DEFAULT_DATA.sectionSubtitle,
      items: Array.isArray(parsed.items) && parsed.items.length > 0 ? parsed.items : DEFAULT_DATA.items,
    };
  } catch (error) {
    console.error("Failed to read everyday-needs.json:", error);
    return DEFAULT_DATA;
  }
}

export function saveEverydayNeeds(data: EverydayNeedsData): boolean {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (error) {
    console.error("Failed to save everyday-needs.json:", error);
    return false;
  }
}
