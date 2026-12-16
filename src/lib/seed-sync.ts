import { getDbPool } from "./db";
import { kvGet, kvPut } from "./kv-store";

/**
 * One-time catalogue top-up for databases created before the Handbags Collection existed.
 * The Signature Spotlight sells the "Zuhi Luxe Structured Handbag", so the catalogue must have it too:
 *   - Handbags Collection category (home, categories page, shop filter)
 *   - the handbag product (Admin → Products, Shop, category page, search)
 * Runs once per database (flag stored in zuhi_kv), never overwrites anything, and never re-adds
 * a product you delete later. Without a database the JSON files already contain both.
 */
const FLAG_ID = "handbags-v1";
const FLAG_SIGNATURE = "signature-badge-v1";
const FLAG_SHIMMER = "georgette-shimmer-v2";
const FLAG_TURKISH_SHIMMER = "turkish-cotton-shimmer-v1";
const FLAG_SATIN_EMBOSE = "satin-embose-v1";
const FLAG_CRINKLE_COTTON = "malaysian-crinkle-cotton-v1";
const FLAG_ORGANZA_TWOTONE = "organza-shimmer-twotone-v1";
const FLAG_HEAVY_CHIFFON = "malaysian-heavy-chiffon-v1";
const FLAG_MODAL_COTTON = "premium-modal-cotton-v1";
const FLAG_GEORGETTE_EARTHY = "malaysian-georgette-earthy-v1";
const FLAG_INNER_CAP = "turkish-arab-inner-cap-v1";

export const HANDBAG_CATEGORY = {
  id: "cat-handbags-collection",
  slug: "handbags-collection",
  name: "Handbags Collection",
  image: "/images/categories/handbags-collection.png",
  description: "Elegant handbags to complete your modest look.",
};

export const HANDBAG_PRODUCT = {
  id: "zh-luxe-structured-handbag",
  slug: "zuhi-luxe-structured-handbag",
  name: "Zuhi Luxe Structured Handbag",
  weight: "Mauve Blush",
  price: 1299,
  originalPrice: 1899,
  mrp: 1899,
  image: "/images/zuhi/signature-handbag.jpg",
  images: [
    "/images/zuhi/signature-handbag.jpg",
    "/images/zuhi/signature-handbag-blue.jpg",
    "/images/zuhi/signature-handbag-black.jpg",
  ],
  category: "Handbags Collection",
  categorySlug: "handbags-collection",
  rating: 4.9,
  reviewCount: 86,
  description:
    "Crafted from ultra-soft premium vegan leather with elegant gold-tone accents. Designed with spacious compartments and a detachable strap — exclusively available on our website.",
  inStock: true,
  stock: 25,
  status: "Published",
  variants: [
    { size: "Mauve Blush", price: 1299, mrp: 1899, sku: "ZH-BAG-1" },
    { size: "Pastel Sky Blue", price: 1299, mrp: 1899, sku: "ZH-BAG-2" },
    { size: "Midnight Black", price: 1299, mrp: 1899, sku: "ZH-BAG-3" },
  ],
  organicCert: "Premium vegan leather",
  badge: "Website Exclusive",
  isFeatured: false,
  benefits: [
    "Ultra-soft premium vegan leather with gold-tone accents",
    "Spacious compartments and a detachable strap",
    "Dust bag & gift box included",
    "Website exclusive • limited edition",
  ],
  shippingAmount: 0,
  hsnCode: "4202",
};

let started: Promise<void> | null = null;

export function ensureStarterSeeds(): Promise<void> {
  if (!started) {
    started = run().catch((e: any) => {
      console.error("Starter catalogue top-up failed:", e?.message || e);
      started = null; // try again on a later request
    });
  }
  return started;
}

async function run(): Promise<void> {
  const pool = getDbPool();
  if (!pool) return;

  await addHandbags(pool);
  await addGeorgetteShimmer(pool);
  await addTurkishCottonShimmer(pool);
  await addSatinEmbose(pool);
  await addMalaysianCrinkleCotton(pool);
  await addOrganzaShimmerTwoTone(pool);
  await addMalaysianHeavyChiffon(pool);
  await addModalCotton(pool);
  await addMalaysianGeorgetteEarthy(pool);
  await addTurkishArabInnerCap(pool);
  await clearOldSignatureBadge(pool);
}

const SHIMMER_CARD_SHADES: { sku: string; imageIndex: number; shades: [string, string][] }[] = [
  {
    sku: "Cart A",
    imageIndex: 1,
    shades: [
      ["Ivory", "#EAE3CE"], ["Olive", "#A28E63"], ["Mint Green", "#9CB89D"], ["Khaki", "#957C47"],
      ["Teal Blue", "#266B82"], ["Peach Beige", "#D7A36F"], ["Forest Green", "#1F3629"], ["Brown", "#8F6B4C"],
      ["Burgundy", "#6D1433"], ["Maroon", "#5E131B"], ["Navy", "#162447"], ["Rose Pink", "#BD4C72"],
    ],
  },
  {
    sku: "Cart B",
    imageIndex: 2,
    shades: [
      ["Warm Beige", "#B29682"], ["Pale Ivory Yellow", "#EFE2B8"], ["Dark Mulberry Purple", "#583252"], ["Cool Slate Grey", "#72767C"],
      ["Light Dusty Pink-Beige", "#C5AFA5"], ["Muted Mauve Pink", "#B47989"], ["Ice Blue", "#9BB1C4"], ["Warm Stone Grey", "#828783"],
      ["Dark Aubergine", "#2B2140"], ["Caramel Brown", "#916D4A"], ["Pale Dove Grey", "#C5C7C9"], ["Dark Wine Red", "#6A1622"],
    ],
  },
  {
    sku: "Cart C",
    imageIndex: 3,
    shades: [
      ["Warm Beige", "#C2B197"], ["Soft Blush", "#C7A9A1"], ["Peach Pink", "#D48F7C"], ["Chocolate Brown", "#523C2F"],
      ["Mustard Gold", "#B48236"], ["Dusty Mauve", "#917879"], ["Crimson Red", "#8B1420"], ["Ivory", "#EDE9D8"],
      ["Espresso Brown", "#45352E"], ["Mist Grey", "#A6ABB0"], ["Taupe Brown", "#7A6351"], ["Champagne Beige", "#C9B190"],
    ],
  },
  {
    sku: "Cart D",
    imageIndex: 4,
    shades: [
      ["Midnight Blue", "#253257"], ["Black", "#1C1D21"], ["Chocolate Brown", "#56392C"], ["Rust Orange", "#C96D24"],
      ["Sage Green", "#79997C"], ["White", "#ECEEEF"], ["Plum", "#6C3D5E"], ["Wine", "#642038"],
      ["Old Rose", "#C4818F"], ["Teal", "#0D5259"], ["Camel", "#B59066"], ["Champagne Beige", "#D1BC9F"],
    ],
  },
  {
    sku: "Cart E",
    imageIndex: 5,
    shades: [
      ["Dusty Rose", "#AD8985"], ["Dark Slate Grey", "#202424"], ["Blush Lilac", "#BFAEB8"], ["Soft Muted Olive-Green", "#95A184"],
      ["Caramel", "#9C7B53"], ["Muted Rose-Purple", "#8C6873"], ["Deep Eggplant Purple", "#463244"], ["Warm Taupe", "#9B806D"],
      ["Dark Brown", "#5C4838"], ["Rosewood", "#A57B72"], ["Muted Lavender", "#82788D"], ["Slate Blue", "#68738E"],
    ],
  },
];

async function addGeorgetteShimmer(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_SHIMMER).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT id FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-georgette-shimmer", "premium-georgette-shimmer-hijab"]
  );
  const { addProductToDb, updateProductInDb } = await import("./products-store");
  const images = [
    "/images/products/premium-georgette-shimmer/cover.jpg",
    "/images/products/premium-georgette-shimmer/t00824-a.jpg",
    "/images/products/premium-georgette-shimmer/t00824-b.jpg",
    "/images/products/premium-georgette-shimmer/t00824-c.jpg",
    "/images/products/premium-georgette-shimmer/t00824-d.jpg",
    "/images/products/premium-georgette-shimmer/t00824-e.jpg",
  ];
  const description =
    "Premium Georgette Shimmer Hijab — crafted from lightweight georgette with a delicate metallic shimmer finish. Easy to drape for weddings, festive occasions, and elevated everyday wear. Browse all 5 shade cards (Cart A through Cart E) in the gallery.";
  const productData = {
    id: "zh-premium-georgette-shimmer",
    slug: "premium-georgette-shimmer-hijab",
    name: "Premium Georgette Shimmer Hijab",
    weight: "Standard (180 × 70 cm)",
    price: 499,
    originalPrice: 699,
    mrp: 699,
    image: images[0],
    images,
    category: "Shimmer Organza Collection",
    categorySlug: "shimmer-organza-collection",
    description,
    inStock: true,
    stock: 50,
    status: "Published" as const,
    variants: SHIMMER_CARD_SHADES.flatMap((c) =>
      c.shades.map(([shade, color]) => ({
        size: shade,
        price: 499,
        mrp: 699,
        sku: c.sku,
        imageIndex: c.imageIndex,
        color,
      }))
    ),
    benefits: [
      "Fabric: Premium Georgette Shimmer",
      "Subtle metallic shimmer weave for festive & everyday elegance",
      "Lightweight, breathable & graceful fall",
      "Available in 60 curated shades (Cart A to Cart E)",
    ],
    metaTitle: "Premium Georgette Shimmer Hijab | Zuhi Hijabs",
    metaDescription: description,
  };
  if (existing.rows.length > 0) {
    await updateProductInDb(existing.rows[0].id, productData);
  } else {
    await addProductToDb(productData);
  }

  await kvPut("seed_flags", { id: FLAG_SHIMMER, doneAt: new Date().toISOString() });
}

const TURKISH_SHIMMER_SHADES: [string, string][] = [
  ["Maroon", "#5A1624"],
  ["Espresso Brown", "#4A2C22"],
  ["Dusty Rose", "#B08486"],
  ["Coal Black", "#1B1C1E"],
  ["Silver Grey", "#A7ACB2"],
  ["Olive", "#4F5832"],
  ["Blush", "#E0B2B1"],
  ["Sand", "#C2A88B"],
  ["Sky Blue", "#9BB5CF"],
  ["Off-White", "#EFECE3"],
  ["Vanilla", "#E5D8BA"],
  ["Midnight Navy", "#1F2A44"],
];

async function addTurkishCottonShimmer(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_TURKISH_SHIMMER).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-turkish-cotton-shimmer", "premium-turkish-cotton-shimmer-hijab"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/turkish-cotton-shimmer/cover.jpg",
      "/images/products/turkish-cotton-shimmer/chart.jpg",
    ];
    const description =
      "Premium Turkish Cotton Shimmer Hijab — breathable Turkish cotton weave with subtle metallic shimmer stripes. Available in 12 curated colours (Single Chart). Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-premium-turkish-cotton-shimmer",
      slug: "premium-turkish-cotton-shimmer-hijab",
      name: "Premium Turkish Cotton Shimmer Hijab",
      weight: "Standard (180 × 70 cm)",
      price: 499,
      originalPrice: 699,
      mrp: 699,
      image: images[0],
      images,
      category: "Cotton Collection",
      categorySlug: "cotton-collection",
      hsnCode: "T00844",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: TURKISH_SHIMMER_SHADES.map(([shade, color]) => ({
        size: shade,
        price: 499,
        mrp: 699,
        sku: "",
        imageIndex: 1,
        color,
      })),
      benefits: [
        "Fabric: Premium Turkish Cotton Shimmer",
        "Available in 12 different colours (Single Chart)",
        "Soft, breathable & graceful everyday drape",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Premium Turkish Cotton Shimmer Hijab | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_TURKISH_SHIMMER, doneAt: new Date().toISOString() });
}

const SATIN_EMBOSE_CARTS: { sku: string; imageIndex: number; shades: [string, string][] }[] = [
  {
    sku: "Cart A",
    imageIndex: 1,
    shades: [
      ["Chocolate Brown", "#5A4232"], ["Ivory White", "#EAE8E2"], ["Champagne Peach", "#DFC08E"],
      ["Crimson Red", "#871822"], ["Midnight Navy", "#18244B"], ["Seafoam Green", "#6E9A8E"],
    ],
  },
  {
    sku: "Cart B",
    imageIndex: 2,
    shades: [
      ["Jet Black", "#1B1C1E"], ["Blush Pink", "#DAB3AE"], ["Aqua Blue", "#A4BFC4"],
      ["Dusty Mauve", "#B08D96"], ["Royal Blue", "#294584"], ["Periwinkle Blue", "#7E91BA"],
    ],
  },
  {
    sku: "Cart C",
    imageIndex: 3,
    shades: [
      ["Dusty Lavender", "#B0A0AC"], ["Champagne Beige", "#CEBAAB"], ["Muted Gold", "#C6AE7A"],
      ["Ivory White", "#E6E7E5"], ["Pearl Lilac", "#C3B6C1"], ["Dusty Rose", "#C17A8C"],
    ],
  },
];

async function addSatinEmbose(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_SATIN_EMBOSE).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-satin-embose", "premium-satin-embose-hijab"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/satin-embose/cover.jpg",
      "/images/products/satin-embose/cart-a.jpg",
      "/images/products/satin-embose/cart-b.jpg",
      "/images/products/satin-embose/cart-c.jpg",
    ];
    const description =
      "Premium Satin Embose Hijab — luxurious floral-embossed satin silk with a luminous sheen and graceful drape. Available in 18 curated shades across 3 shade cards (Cart A, Cart B, and Cart C). Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-premium-satin-embose",
      slug: "premium-satin-embose-hijab",
      name: "Premium Satin Embose Hijab",
      weight: "Standard (180 × 70 cm)",
      price: 699,
      originalPrice: 999,
      mrp: 999,
      image: images[0],
      images,
      category: "Satin Collection",
      categorySlug: "satin-collection",
      hsnCode: "T2028",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: SATIN_EMBOSE_CARTS.flatMap((c) =>
        c.shades.map(([shade, color]) => ({
          size: shade,
          price: 699,
          mrp: 999,
          sku: c.sku,
          imageIndex: c.imageIndex,
          color,
        }))
      ),
      benefits: [
        "Fabric: Premium Satin Embose",
        "Available in 18 different shades (Cart A to Cart C)",
        "Intricate floral embossed texture with smooth satin finish",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Premium Satin Embose Hijab | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_SATIN_EMBOSE, doneAt: new Date().toISOString() });
}

const CRINKLE_COTTON_SHADES: [string, string][] = [
  ["Ivory White", "#EFECE4"],
  ["Warm Taupe", "#9B8271"],
  ["Mustard Gold", "#C69553"],
  ["Burgundy", "#5B2231"],
  ["Dark Brown", "#453126"],
  ["Slate Grey", "#626466"],
  ["Plum Mauve", "#633B46"],
  ["Jet Black", "#141517"],
  ["Soft Sage", "#B5BEAF"],
  ["Olive Sage", "#8A947E"],
  ["Sand Beige", "#BFA38C"],
  ["Midnight Navy", "#18243E"],
];

async function addMalaysianCrinkleCotton(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_CRINKLE_COTTON).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-malaysian-crinkle-cotton", "premium-malaysian-crinkle-cotton-hijab"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/malaysian-crinkle-cotton/cover.jpg",
      "/images/products/malaysian-crinkle-cotton/chart.jpg",
    ];
    const description =
      "Premium Malaysian Crinkle Cotton Hijab — ultra-soft, breathable crinkled cotton weave with a natural textured drape that stays put effortlessly without pins. Available in 12 different shades. Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-premium-malaysian-crinkle-cotton",
      slug: "premium-malaysian-crinkle-cotton-hijab",
      name: "Premium Malaysian Crinkle Cotton Hijab",
      weight: "Standard (180 × 70 cm)",
      price: 449,
      originalPrice: 649,
      mrp: 649,
      image: images[0],
      images,
      category: "Cotton Collection",
      categorySlug: "cotton-collection",
      hsnCode: "T00834",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: CRINKLE_COTTON_SHADES.map(([shade, color]) => ({
        size: shade,
        price: 449,
        mrp: 649,
        sku: "",
        imageIndex: 1,
        color,
      })),
      benefits: [
        "Fabric: Premium Malaysian Crinkle Cotton",
        "Available in 12 different shades (Single Chart)",
        "Breathable, lightweight & non-slip crinkled texture",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Premium Malaysian Crinkle Cotton Hijab | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_CRINKLE_COTTON, doneAt: new Date().toISOString() });
}

const ORGANZA_TWOTONE_CARDS: { sku: string; imageIndex: number; shades: [string, string][] }[] = [
  {
    sku: "Card A",
    imageIndex: 1,
    shades: [
      ["Silver Pearl", "#A6AAB0"], ["Blush Champagne", "#CEAEAB"], ["Taupe Mist", "#9B8E89"],
      ["Forest Gold", "#9F9756"], ["Rose Copper", "#B37C7A"], ["Steel Blue", "#76849C"], ["Olive Bronze", "#39401E"],
    ],
  },
  {
    sku: "Card B",
    imageIndex: 2,
    shades: [
      ["Gold Shimmer", "#C4A86B"], ["Light Silver Shimmer", "#B7B4B8"], ["Misty Sage Shimmer", "#9EAD9A"],
      ["Deep Charcoal Shimmer", "#4A494A"], ["Warm Bronze Shimmer", "#9E7F61"],
    ],
  },
  {
    sku: "Card C",
    imageIndex: 3,
    shades: [
      ["Amethyst Gold Shimmer", "#6B5269"], ["Rose Quartz Shimmer", "#C98F7C"], ["Cobalt Gold Shimmer", "#1D3366"],
      ["Golden Olive Shimmer", "#9E9358"], ["Silver Mist Shimmer", "#B8BCC0"],
    ],
  },
  {
    sku: "Card D",
    imageIndex: 4,
    shades: [
      ["Metallic Silver-Grey Shimmer", "#A5A8AD"], ["Pale Mint Green-Gold Shimmer", "#B5BC94"],
      ["Metallic Dark Charcoal Shimmer", "#3D3F42"], ["Shimmering Blush Pink", "#D1B3B0"], ["Shimmering Bronze Gold", "#8E714C"],
    ],
  },
  {
    sku: "Card E",
    imageIndex: 5,
    shades: [
      ["Deep Blue Shimmer", "#223359"], ["Pearl White Shimmer", "#E5E0D5"], ["Emerald Green Shimmer", "#244033"],
      ["Champagne Beige Shimmer", "#D1C2AA"], ["Bronze Gold Shimmer", "#7D6644"],
    ],
  },
  {
    sku: "Card F",
    imageIndex: 6,
    shades: [
      ["Pearl White", "#E6E4DF"], ["Deep Ruby", "#6D242C"], ["Mauve Shimmer", "#7B6773"],
      ["Amethyst Purple", "#583A57"], ["Copper Bronze", "#6C3D28"],
    ],
  },
];

async function addOrganzaShimmerTwoTone(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_ORGANZA_TWOTONE).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-organza-shimmer-2tone", "premium-organza-shimmer-2tone-hijab"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/organza-shimmer-twotone/cover.jpg",
      "/images/products/organza-shimmer-twotone/card-a.jpg",
      "/images/products/organza-shimmer-twotone/card-b.jpg",
      "/images/products/organza-shimmer-twotone/card-c.jpg",
      "/images/products/organza-shimmer-twotone/card-d.jpg",
      "/images/products/organza-shimmer-twotone/card-e.jpg",
      "/images/products/organza-shimmer-twotone/card-f.jpg",
    ];
    const description =
      "Premium Organza Shimmer Hijab (2 Meter) — luminous 2-tone colour shift organza with a fluid, airy drape for weddings and festive occasions. Available in 32 curated shades across 6 cards (Card A through Card F). Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-premium-organza-shimmer-2tone",
      slug: "premium-organza-shimmer-2tone-hijab",
      name: "Premium Organza Shimmer Hijab (2-Tone)",
      weight: "2 Meter",
      price: 549,
      originalPrice: 799,
      mrp: 799,
      image: images[0],
      images,
      category: "Shimmer Organza Collection",
      categorySlug: "shimmer-organza-collection",
      hsnCode: "T00833",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: ORGANZA_TWOTONE_CARDS.flatMap((c) =>
        c.shades.map(([shade, color]) => ({
          size: shade,
          price: 549,
          mrp: 799,
          sku: c.sku,
          imageIndex: c.imageIndex,
          color,
        }))
      ),
      benefits: [
        "Fabric: Premium 2-Tone Organza Shimmer (2 Meter)",
        "Available in 32 shades across Card A to Card F",
        "2-tone colour shift effect with luminous festive sheen",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Premium Organza Shimmer Hijab (2-Tone) | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_ORGANZA_TWOTONE, doneAt: new Date().toISOString() });
}

const HEAVY_CHIFFON_CHARTS: { sku: string; imageIndex: number; shades: string[] }[] = [
  {
    sku: "Chart A", imageIndex: 1,
    shades: [
      "Beige", "Chocolate", "Olive Green", "White", "Rust Orange", "Navy Blue",
      "Blue", "Ice Mint", "Jade Green", "Lime Green", "Butter Yellow", "Mustard",
      "Light Beige", "Dusty Pink", "Rose Mauve", "Pink", "Grape", "Deep Purple", "Wine",
      "Light Beige (Warm)", "Nude Beige", "Sand Brown", "Blush Pink", "Rose Pink", "Maroon",
    ],
  },
  {
    sku: "Chart B", imageIndex: 2,
    shades: [
      "Baby Pink", "Mocha", "Beige", "Hazelnut", "Dusty Beige", "Cocoa",
      "Cream", "Ivory", "Beige (Warm)", "Dusty Blue", "Ash Grey", "Charcoal", "Purple",
      "Brown", "Mustard", "Olive", "Forest Green", "Pistachio", "Lime Green",
      "Orange", "Plum", "Burgundy", "Red", "Wine", "Black",
    ],
  },
  {
    sku: "Chart C", imageIndex: 3,
    shades: [
      "Cream", "Beige", "Lavender", "Blush Pink", "Dusty Pink", "Mocha",
      "Navy", "Brown", "Beige (Sand)", "Teal", "Blue", "Sky Blue",
      "Peach", "Red", "Camel", "Coffee", "Cocoa", "Orange", "Maroon",
      "Mint", "Aqua", "Dusty Teal", "Teal (Dark)", "Olive", "Lime",
    ],
  },
  {
    sku: "Chart D", imageIndex: 4,
    shades: [
      "Ivory", "Cream", "Light Pink", "Mauve", "Rose Pink", "Dusty Rose", "Maroon",
      "Light Beige", "Coffee Brown", "Dusty Rose (Warm)", "Chocolate Brown", "Caramel Brown", "Olive Green",
      "Mustard", "Light Grey", "Sage Green", "Mint Green", "Teal", "Dark Teal",
      "Lavender", "Plum", "Brown", "Royal Blue", "Red", "Maroon (Deep)",
    ],
  },
  {
    sku: "Chart E", imageIndex: 5,
    shades: [
      "Taupe", "Khaki", "Mocha", "Tan", "Caramel", "Brown",
      "Baby Pink", "Soft Pink", "Blush Pink", "Orchid Purple", "Dusty Rose", "Berry Red",
      "Off White", "Beige", "Nude", "Grey Blue", "Mustard", "Olive Green", "Teal",
      "Blush Pink (Warm)", "Peach Nude", "Fuchsia", "Wine", "Deep Purple", "Dark Plum",
    ],
  },
  {
    sku: "Chart F", imageIndex: 6,
    shades: [
      "Rust", "Berry Red", "True Red", "Magenta", "Maroon", "Wine",
      "Sky Blue", "Cream", "Camel", "Taupe", "Chocolate", "Maroon (Rose)",
      "Light Lime", "Sage Green", "Lime Green", "Mustard", "Olive", "Dark Olive",
      "Peach", "Dusty Pink", "Pink", "Mauve", "Lavender", "Purple", "Navy",
    ],
  },
];

async function addMalaysianHeavyChiffon(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_HEAVY_CHIFFON).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-malaysian-heavy-chiffon-2m", "malaysian-heavy-chiffon-georgette-2m"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/malaysian-heavy-chiffon/cover.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-a.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-b.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-c.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-d.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-e.jpg",
      "/images/products/malaysian-heavy-chiffon/chart-f.jpg",
    ];
    const description =
      "Malaysian Heavy Chiffon / Georgette Hijab (2 Meter) — soft, flowing heavy chiffon-georgette with a graceful, opaque drape for everyday and festive styling. Available in 150 shades across 6 charts (Chart A through Chart F). Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-malaysian-heavy-chiffon-2m",
      slug: "malaysian-heavy-chiffon-georgette-2m",
      name: "Malaysian Heavy Chiffon / Georgette Hijab (2 Mtr)",
      weight: "2 Meter",
      price: 399,
      originalPrice: 599,
      mrp: 599,
      image: images[0],
      images,
      category: "Chiffon Collection",
      categorySlug: "chiffon-collection",
      hsnCode: "",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: HEAVY_CHIFFON_CHARTS.flatMap((c) =>
        c.shades.map((shade) => ({
          size: shade,
          price: 399,
          mrp: 599,
          sku: c.sku,
          imageIndex: c.imageIndex,
        }))
      ),
      benefits: [
        "Fabric: Malaysian Heavy Chiffon / Georgette (2 Meter)",
        "Available in 150 shades across Chart A to Chart F",
        "Smooth, breathable & flowy drape with neat finish",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Malaysian Heavy Chiffon / Georgette Hijab (2 Mtr) | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_HEAVY_CHIFFON, doneAt: new Date().toISOString() });
}

const MODAL_COTTON_SETS: { sku: string; imageIndex: number; shades: string[] }[] = [
  {
    sku: "Set A", imageIndex: 1,
    shades: [
      "Dusty Rose Pink", "Sand Beige", "Matte Black", "Sage Green", "Taupe Brown", "Pale Cream",
      "Deep Burgundy", "Sky Blue", "Silver Gray", "Muted Mauve", "Soft White", "Warm Beige",
    ],
  },
  {
    sku: "Set B", imageIndex: 2,
    shades: [
      "Navy Blue", "Tan", "Olive Green", "Taupe", "Teal", "Greige",
      "Light Rose", "Mustard", "Dark Brown", "Peach Nude", "Warm Taupe", "Pale Pink",
    ],
  },
  {
    sku: "Set C", imageIndex: 3,
    shades: [
      "Rose Pink", "Plum Purple", "Fuchsia", "Cream", "Deep Grape", "Mint Green",
      "Magenta", "Cream (Warm)", "Dusty Mauve", "Dark Chocolate", "Pink", "Copper-Rose",
    ],
  },
  {
    sku: "Set D", imageIndex: 4,
    shades: [
      "Magenta", "Rose Pink", "Taupe", "Grey", "Nude", "Dusty Mauve",
      "Baby Pink", "Sage Green", "Plum", "Eggplant", "Olive Green", "Off-White",
    ],
  },
];

async function addModalCotton(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_MODAL_COTTON).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-premium-modal-cotton-48", "premium-modal-cotton-hijab"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/modal-cotton/cover.jpg",
      "/images/products/modal-cotton/set-a.jpg",
      "/images/products/modal-cotton/set-b.jpg",
      "/images/products/modal-cotton/set-c.jpg",
      "/images/products/modal-cotton/set-d.jpg",
    ];
    const description =
      "Premium Modal Cotton Hijab — buttery-soft, breathable modal cotton blend with a smooth, effortless drape for all-day comfort. Available in 48 curated shades across 4 sets (Set A through Set D). Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-premium-modal-cotton-48",
      slug: "premium-modal-cotton-hijab",
      name: "Premium Modal Cotton Hijab",
      weight: "Standard (180 × 70 cm)",
      price: 449,
      originalPrice: 649,
      mrp: 649,
      image: images[0],
      images,
      category: "Cotton Collection",
      categorySlug: "cotton-collection",
      hsnCode: "",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: MODAL_COTTON_SETS.flatMap((s) =>
        s.shades.map((shade) => ({
          size: shade,
          price: 449,
          mrp: 649,
          sku: s.sku,
          imageIndex: s.imageIndex,
        }))
      ),
      benefits: [
        "Fabric: Premium Modal Cotton",
        "Available in 48 different colours (Set A to Set D)",
        "Ultra-soft, breathable & comfortable everyday wear",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Premium Modal Cotton Hijab | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_MODAL_COTTON, doneAt: new Date().toISOString() });
}

const GEORGETTE_EARTHY_CHARTS: { sku: string; imageIndex: number; shades: string[] }[] = [
  {
    sku: "Chart A", imageIndex: 1,
    shades: [
      "Periwinkle", "Slate Blue", "Camel Brown", "Deep Olive", "Dusty Rose",
      "Yellow Olive", "Pale Mauve", "Midnight Navy", "Mustard Olive", "Cinnamon Brown",
    ],
  },
  {
    sku: "Chart B", imageIndex: 2,
    shades: [
      "Dusty Blue", "Pearl Grey", "Plum", "Orchid Pink", "Mauve",
      "Wine", "Aubergine", "Taupe", "Rose Pink", "Lilac Grey",
    ],
  },
  {
    sku: "Chart C", imageIndex: 3,
    shades: [
      "Mocha", "White", "Taupe", "Dusty Rose", "Blush Pink",
      "Olive Grey", "Pale Peach", "Chocolate Brown", "Dusty Lavender", "Warm Grey",
    ],
  },
];

async function addMalaysianGeorgetteEarthy(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_GEORGETTE_EARTHY).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-malaysian-georgette-earthy", "malaysian-georgette-earthy-tones"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = [
      "/images/products/malaysian-georgette-earthy/cover.jpg",
      "/images/products/malaysian-georgette-earthy/chart-a.jpg",
      "/images/products/malaysian-georgette-earthy/chart-b.jpg",
      "/images/products/malaysian-georgette-earthy/chart-c.jpg",
    ];
    const description =
      "Malaysian Georgette Hijab (Limited Edition Earthy Tones) — lightweight, breathable georgette in special edition earthy and pastel tones. Available in 30 curated shades across Chart A, Chart B, and Chart C. Note: Colours may slightly vary due to different lighting or mobile display.";
    await addProductToDb({
      id: "zh-malaysian-georgette-earthy",
      slug: "malaysian-georgette-earthy-tones",
      name: "Malaysian Georgette Hijab (Earthy Tones)",
      weight: "Standard (180 × 70 cm)",
      price: 399,
      originalPrice: 599,
      mrp: 599,
      image: images[0],
      images,
      category: "Chiffon Collection",
      categorySlug: "chiffon-collection",
      hsnCode: "",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: GEORGETTE_EARTHY_CHARTS.flatMap((c) =>
        c.shades.map((shade) => ({
          size: shade,
          price: 399,
          mrp: 599,
          sku: c.sku,
          imageIndex: c.imageIndex,
        }))
      ),
      benefits: [
        "Fabric: Malaysian Georgette (Limited Edition Earthy Tones)",
        "Available in 30 special edition shades across Chart A to Chart C",
        "Lightweight, breathable & effortless everyday drape",
        "Note: Colours may slightly vary due to different lighting or mobile display",
      ],
      metaTitle: "Malaysian Georgette Hijab (Earthy Tones) | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_GEORGETTE_EARTHY, doneAt: new Date().toISOString() });
}

async function addTurkishArabInnerCap(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_INNER_CAP).catch(() => null);
  if (done) return;

  const existing = await pool.query(
    "SELECT 1 FROM products WHERE id = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    ["zh-turkish-arab-inner-cap", "premium-turkish-arab-inner-cap"]
  );
  if (existing.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    const images = ["/images/products/turkish-arab-inner-cap/cover.jpg"];
    const description =
      "Premium Turkish Arab Inner Cap — soft, breathable stretch cotton inner cap with a comfortable elasticated back for a secure, non-slip hijab fit all day. Available in Black colour.";
    await addProductToDb({
      id: "zh-turkish-arab-inner-cap",
      slug: "premium-turkish-arab-inner-cap",
      name: "Premium Turkish Arab Inner Cap",
      weight: "Black (Free Size)",
      price: 249,
      originalPrice: 349,
      mrp: 349,
      image: images[0],
      images,
      category: "Head Caps",
      categorySlug: "head-caps",
      hsnCode: "RCP-7739",
      description,
      inStock: true,
      stock: 50,
      status: "Published",
      variants: [{ size: "Black (Free Size)", price: 249, mrp: 349, sku: "" }],
      benefits: [
        "Fabric: Premium Turkish Stretch Cotton",
        "Only available in Classic Black colour",
        "Comfortable elasticated back for a snug, non-slip fit",
        "Lightweight & breathable for all-day hijab wear",
      ],
      metaTitle: "Premium Turkish Arab Inner Cap | Zuhi Hijabs",
      metaDescription: description,
    });
  }

  await kvPut("seed_flags", { id: FLAG_INNER_CAP, doneAt: new Date().toISOString() });
}

/** The Signature Spotlight is the handbag, so no other product keeps the old "Signature" badge. */
async function clearOldSignatureBadge(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_SIGNATURE).catch(() => null);
  if (done) return;
  await pool.query(
    "UPDATE products SET badge = '' WHERE LOWER(TRIM(badge)) = 'signature' AND LOWER(TRIM(slug)) <> $1",
    [HANDBAG_PRODUCT.slug]
  );
  await kvPut("seed_flags", { id: FLAG_SIGNATURE, doneAt: new Date().toISOString() });
}

async function addHandbags(pool: any): Promise<void> {
  const done = await kvGet("seed_flags", FLAG_ID).catch(() => null);
  if (done) return;

  // 1) category
  const hasCat = await pool.query(
    "SELECT 1 FROM categories WHERE LOWER(TRIM(slug)) = $1 OR LOWER(TRIM(name)) = $2 LIMIT 1",
    [HANDBAG_CATEGORY.slug, HANDBAG_CATEGORY.name.toLowerCase()]
  );
  if (hasCat.rows.length === 0) {
    await pool.query(
      `INSERT INTO categories (id, slug, name, image, description, item_count, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 0, 'Published', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO NOTHING`,
      [HANDBAG_CATEGORY.id, HANDBAG_CATEGORY.slug, HANDBAG_CATEGORY.name, HANDBAG_CATEGORY.image, HANDBAG_CATEGORY.description]
    );
  }

  // 2) product (only if there is no handbag product yet)
  const hasBag = await pool.query(
    "SELECT 1 FROM products WHERE LOWER(TRIM(category_slug)) = $1 OR LOWER(TRIM(slug)) = $2 LIMIT 1",
    [HANDBAG_CATEGORY.slug, HANDBAG_PRODUCT.slug]
  );
  if (hasBag.rows.length === 0) {
    const { addProductToDb } = await import("./products-store");
    await addProductToDb(HANDBAG_PRODUCT);
  }

  await kvPut("seed_flags", { id: FLAG_ID, doneAt: new Date().toISOString() });
}
