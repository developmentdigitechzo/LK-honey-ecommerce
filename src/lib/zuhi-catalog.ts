import { getProductsFromDb } from "./products-store";
import { getBundlesFromDb } from "./bundles-store";
import { getCombosFromDb } from "./combos-store";
import { getBundleAllShades } from "./bundle-shades";

/**
 * The product list the AI assistants (website chat and WhatsApp bot) answer from.
 * Read from the live products table on every message, so price, stock and publish
 * changes made in admin show up in the very next reply. Nothing here is hard-coded.
 */
export type CatalogItem = {
  name: string;
  price: number;
  maxPrice: number;
  tiers: { minQty: number; price: number }[];
  slug: string;
  category: string;
  colors: string[];
};

export async function liveCatalog(): Promise<CatalogItem[]> {
  try {
    const [products, bundles, combos] = await Promise.all([
      getProductsFromDb("published"),
      getBundlesFromDb(true).catch(() => []),
      getCombosFromDb(true).catch(() => []),
    ]);
    const prodItems: CatalogItem[] = products
      .filter((p) => p.inStock !== false)
      .slice(0, 70)
      .map((p) => {
        const variants: any[] = Array.isArray(p.variants) ? p.variants : [];
        const colors = Array.from(
          new Set(variants.map((v) => String(v?.size || v?.color || "").trim()).filter(Boolean))
        );
        const prices = [p.price, ...variants.map((v) => Number(v?.price))].filter((n) => Number.isFinite(n) && n > 0);
        const tiers = (Array.isArray((p as any).priceTiers) ? (p as any).priceTiers : [])
          .map((t: any) => ({ minQty: Number(t?.minQty), price: Number(t?.price) }))
          .filter((t: { minQty: number; price: number }) => t.minQty > 1 && t.price > 0);
        return {
          name: p.name,
          price: prices.length ? Math.min(...prices) : p.price,
          maxPrice: prices.length ? Math.max(...prices) : p.price,
          tiers,
          slug: p.slug,
          category: p.category,
          colors,
        };
      });

    const bundleItems: CatalogItem[] = bundles
      .filter((b) => b.status !== "Unpublished" && b.inStock !== false && b.stock > 0)
      .map((b) => ({
        name: b.packCount && !b.title.toLowerCase().includes(b.packCount.toLowerCase())
          ? `${b.title} (${b.packCount})`
          : b.title,
        price: Number(b.price) || 0,
        maxPrice: Number(b.price) || 0,
        tiers: [],
        slug: b.slug,
        category: "Hijab Bundles",
        colors: getBundleAllShades(b.shadesIncluded),
      }));

    const comboItems: CatalogItem[] = combos
      .filter((c) => c.status !== "Unpublished" && c.status !== "draft" && c.inStock !== false)
      .map((c) => ({
        name: c.title,
        price: Number(c.price) || 0,
        maxPrice: Number(c.price) || 0,
        tiers: [],
        slug: c.slug,
        category: "Combos & Offers",
        colors: [],
      }));

    return [...prodItems, ...bundleItems, ...comboItems];
  } catch {
    return [];
  }
}

const rupees = (min: number, max: number) => (max > min ? `₹${min}–₹${max}` : `₹${min}`);

/** Catalogue lines plus price ranges per collection, all worked out from the live products. */
export function catalogToText(products: CatalogItem[], opts: { maxColours?: number } = {}): string {
  if (!products.length) return "(The catalogue could not be loaded right now. Do not quote any price; ask her to wait for our team.)";
  const lines = products.map((p) => {
    const colours = opts.maxColours ? p.colors.slice(0, opts.maxColours) : p.colors;
    const more = p.colors.length > colours.length ? ` and ${p.colors.length - colours.length} more` : "";
    return (
      `${p.name} | ${p.category} | ${rupees(p.price, p.maxPrice)}` +
      (p.tiers.length ? ` | ${p.tiers.map((t) => `${t.minQty}+ pcs: ₹${t.price}/pc`).join(", ")}` : "") +
      ` | /product/${p.slug}` +
      (colours.length ? ` | colours: ${colours.join(", ")}${more}` : "")
    );
  });
  const byCat = new Map<string, number[]>();
  for (const p of products) byCat.set(p.category, [...(byCat.get(p.category) || []), p.price, p.maxPrice]);
  const ranges = [...byCat].map(([c, v]) => `${c} (${v.length / 2} products): ${rupees(Math.min(...v), Math.max(...v))}`);
  const all = products.flatMap((p) => [p.price, p.maxPrice]);
  return `${lines.join("\n")}

Collections right now, with how many products each has and their price range (from the catalogue above; this is the full list):
- All products (${products.length} products): ${rupees(Math.min(...all), Math.max(...all))}
${ranges.map((r) => `- ${r}`).join("\n")}`;
}

/**
 * When a message names a collection (and maybe a price limit, e.g. "chiffon under 300"),
 * returns the complete matching list from the live catalogue, so the bot cannot skip one.
 */
export function collectionHint(
  message: string,
  products: CatalogItem[],
  collections: { name: string; words: RegExp }[]
): string {
  const text = String(message || "");
  const hit = collections.filter((c) => c.words.test(text));
  if (!hit.length) return "";
  const m =
    text.match(/(?:under|below|less than|within|upto|up to|max|maximum)\s*(?:rs\.?|₹)?\s*(\d{2,5})/i) ||
    text.match(/(?:rs\.?|₹)?\s*(\d{2,5})\s*(?:-?\s*(?:kku|ku|kum)?\s*(?:kulla|keezha|keela|kammi|below|under))/i);
  const limit = m ? Number(m[1]) : 0;
  const parts: string[] = [];
  for (const c of hit) {
    const list = products.filter((p) => p.category === c.name && (!limit || p.price <= limit));
    if (!list.length) continue;
    parts.push(
      `${c.name}${limit ? ` at or under ₹${limit}` : ""} (${list.length} products, this is the complete list; name every one of them): ` +
        list.map((p) => `${p.name} – ${rupees(p.price, p.maxPrice)} /product/${p.slug}`).join("; ")
    );
  }
  return parts.length ? `\nProducts matching this message, read live from the store:\n- ${parts.join("\n- ")}` : "";
}
