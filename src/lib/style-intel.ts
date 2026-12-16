/**
 * Zuhi style intelligence — shared by the storefront (Shade Mirror, Stylist, cross-sell, "picked for you")
 * and the server (personalised automations, Sales Copilot). Pure functions, no Node/browser APIs.
 *
 * Skin analysis runs ON THE DEVICE from a few averaged pixels; only the result
 * ({ depth, undertone }) is ever stored — never an image.
 */

export type Undertone = "warm" | "cool" | "neutral";
export type Depth = "light" | "medium" | "deep";
export type Occasion = "daily" | "office" | "festive" | "wedding" | "travel";
export type Feel = "breathable" | "flowy" | "no_slip" | "quick";
export type Look = "solid" | "print" | "shimmer";
export type ShadeMood = "mine" | "pastel" | "jewel" | "neutral";

export interface SkinProfile {
  depth: Depth;
  undertone: Undertone;
  source: "camera" | "photo" | "manual";
  at: string;
}

export interface ShadeInfo {
  hex: string;
  family: Undertone; // which undertone the shade flatters most
  depth: "light" | "mid" | "deep";
  mood: "pastel" | "jewel" | "neutral";
}

/** Known catalogue shades (kept in code so it works without any setup). New products fall back to keyword inference. */
const KNOWN: Record<string, ShadeInfo> = {
  "dusty-rose-jersey": { hex: "#c98f9c", family: "cool", depth: "mid", mood: "pastel" },
  "midnight-black-jersey": { hex: "#1d1a22", family: "neutral", depth: "deep", mood: "neutral" },
  "mauve-modal": { hex: "#9d6b8f", family: "cool", depth: "mid", mood: "pastel" },
  "lilac-mist-modal": { hex: "#b79ccc", family: "cool", depth: "light", mood: "pastel" },
  "royal-plum-modal": { hex: "#663a8b", family: "cool", depth: "deep", mood: "jewel" },
  "blush-chiffon": { hex: "#efb7cf", family: "cool", depth: "light", mood: "pastel" },
  "pearl-ivory-georgette": { hex: "#efe6d6", family: "warm", depth: "light", mood: "neutral" },
  "champagne-satin": { hex: "#d8b582", family: "warm", depth: "light", mood: "neutral" },
  "berry-silk": { hex: "#7a2343", family: "cool", depth: "deep", mood: "jewel" },
  "navy-instant": { hex: "#1f2c4d", family: "cool", depth: "deep", mood: "jewel" },
  "cocoa-instant": { hex: "#5b3a2c", family: "warm", depth: "deep", mood: "neutral" },
  "magenta-bloom-print": { hex: "#b1276f", family: "cool", depth: "mid", mood: "jewel" },
  "sage-garden-print": { hex: "#9aa98a", family: "warm", depth: "mid", mood: "pastel" },
  "lavender-stripe-print": { hex: "#a99bc9", family: "cool", depth: "light", mood: "pastel" },
};

const KEYWORDS: [RegExp, ShadeInfo][] = [
  [/black|onyx|jet/i, { hex: "#1d1a22", family: "neutral", depth: "deep", mood: "neutral" }],
  [/navy|midnight blue|indigo/i, { hex: "#1f2c4d", family: "cool", depth: "deep", mood: "jewel" }],
  [/emerald|bottle green|teal/i, { hex: "#1f6b5c", family: "cool", depth: "deep", mood: "jewel" }],
  [/plum|purple|violet|aubergine/i, { hex: "#663a8b", family: "cool", depth: "deep", mood: "jewel" }],
  [/berry|wine|burgundy|maroon/i, { hex: "#7a2343", family: "cool", depth: "deep", mood: "jewel" }],
  [/magenta|fuchsia|rani/i, { hex: "#b1276f", family: "cool", depth: "mid", mood: "jewel" }],
  [/mauve|dusty|rose/i, { hex: "#b98798", family: "cool", depth: "mid", mood: "pastel" }],
  [/lilac|lavender|wisteria/i, { hex: "#b79ccc", family: "cool", depth: "light", mood: "pastel" }],
  [/blush|baby pink|pink|peach/i, { hex: "#efb7cf", family: "cool", depth: "light", mood: "pastel" }],
  [/sky|powder blue|ice/i, { hex: "#b9d3ea", family: "cool", depth: "light", mood: "pastel" }],
  [/grey|gray|silver|ash/i, { hex: "#9a979e", family: "neutral", depth: "mid", mood: "neutral" }],
  [/white|snow/i, { hex: "#f6f3f0", family: "neutral", depth: "light", mood: "neutral" }],
  [/ivory|pearl|cream|off.?white/i, { hex: "#efe6d6", family: "warm", depth: "light", mood: "neutral" }],
  [/champagne|gold|beige|nude|sand|camel|taupe/i, { hex: "#d8b582", family: "warm", depth: "light", mood: "neutral" }],
  [/mustard|ochre|rust|terracotta|coral|orange/i, { hex: "#c47a3a", family: "warm", depth: "mid", mood: "jewel" }],
  [/sage|olive|mint|pistachio|green/i, { hex: "#9aa98a", family: "warm", depth: "mid", mood: "pastel" }],
  [/cocoa|brown|mocha|coffee|chocolate/i, { hex: "#5b3a2c", family: "warm", depth: "deep", mood: "neutral" }],
];

export function shadeOf(p: { slug?: string; name?: string }): ShadeInfo | null {
  if (p.slug && KNOWN[p.slug]) return KNOWN[p.slug];
  const name = p.name || "";
  for (const [re, info] of KEYWORDS) if (re.test(name)) return info;
  return null;
}

/**
 * Extracts the specific shade / colour name from a product title or slug.
 * E.g. "Dusty Rose Jersey Hijab" -> "Dusty Rose"
 * "Midnight Black Jersey Hijab" -> "Midnight Black"
 * "Mauve Premium Modal Hijab" -> "Mauve"
 */
export function extractShadeName(nameOrSlug: string): string {
  if (!nameOrSlug) return "Standard";
  let clean = nameOrSlug
    .replace(/-/g, " ")
    .replace(/\b(Premium|Luxury|Deluxe|Essential|Signature)\b/gi, "")
    .replace(/\b(Jersey|Modal|Chiffon|Georgette|Satin|Silk|Organza|Cotton|Instant|Printed|Stripe)\b/gi, "")
    .replace(/\b(Hijabs?|Sets?|Pins?|Caps?|Collections?|Combos?|Bundles?)\b/gi, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Capitalize words
  if (clean) {
    clean = clean
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
    return clean;
  }
  return nameOrSlug;
}

/** What each fabric category is good for (used by the Stylist and by occasion campaigns). */
export const CATEGORY_TRAITS: Record<string, { occasions: Occasion[]; feel: Feel[]; look: Look[] }> = {
  "chiffon-collection": { occasions: ["daily", "office", "festive", "wedding"], feel: ["flowy", "breathable"], look: ["solid"] },
  "shimmer-organza-collection": { occasions: ["wedding", "festive"], feel: ["flowy"], look: ["shimmer"] },
  "satin-collection": { occasions: ["wedding", "festive"], feel: ["flowy"], look: ["shimmer"] },
  "cotton-collection": { occasions: ["daily", "office", "travel"], feel: ["breathable", "no_slip"], look: ["solid"] },
  "stonework-collection": { occasions: ["wedding", "festive"], feel: ["flowy"], look: ["shimmer"] },
  "luxury-collection": { occasions: ["wedding", "festive"], feel: ["flowy"], look: ["shimmer", "print"] },
};

/** Not hijabs to drape: shown as add-ons (Complete the look), skipped by Shade Mirror and the Stylist. */
export const ADD_ON_CATEGORIES = ["hijab-essentials", "head-caps", "handbags-collection"];
export const ACCESSORY_CATEGORY = "hijab-essentials";
export const isAddOn = (p: { categorySlug?: string }) => ADD_ON_CATEGORIES.includes(p.categorySlug || "");

/** Category traits plus what the product name tells us (instant = quick, print = print look, jersey = no slip). */
export function traitsFor(p: { categorySlug: string; name?: string }) {
  const base = CATEGORY_TRAITS[p.categorySlug];
  if (!base) return undefined;
  const t = { occasions: [...base.occasions], feel: [...base.feel], look: [...base.look] };
  const n = p.name || "";
  if (/instant|slip-on/i.test(n)) { t.feel.push("quick", "no_slip"); t.occasions.push("travel"); }
  if (/print|floral|bloom|stripe/i.test(n)) t.look.push("print");
  if (/jersey/i.test(n) && !t.feel.includes("no_slip")) t.feel.push("no_slip");
  if (/stone|organza|shimmer/i.test(n)) t.look.push("shimmer");
  return t;
}

export const OCCASIONS: { key: Occasion; label: string; hint: string }[] = [
  { key: "daily", label: "Everyday & college", hint: "Comfortable all day" },
  { key: "office", label: "Office & meetings", hint: "Neat, stays in place" },
  { key: "festive", label: "Eid & festive", hint: "A little glow" },
  { key: "wedding", label: "Weddings & functions", hint: "Elegant drape" },
  { key: "travel", label: "Travel & Umrah", hint: "Quick and easy" },
];
/** Natural phrases (keep "Eid" / "Umrah" capitalised mid-sentence). */
export const OCCASION_PHRASE: Record<Occasion, string> = {
  daily: "everyday and college",
  office: "office days",
  festive: "Eid and festive days",
  wedding: "weddings and functions",
  travel: "travel and Umrah",
};

export const FEELS: { key: Feel; label: string }[] = [
  { key: "breathable", label: "Breathable for the heat" },
  { key: "flowy", label: "Soft and flowy" },
  { key: "no_slip", label: "Stays put, no slipping" },
  { key: "quick", label: "Quick, no pins" },
];
export const LOOKS: { key: Look; label: string }[] = [
  { key: "solid", label: "Classic solid" },
  { key: "print", label: "Prints & florals" },
  { key: "shimmer", label: "Satin shimmer" },
];

/* ------------------------------------------------------------------ skin analysis (on device) */

function srgbToLinear(c: number) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** sRGB (0-255) → CIE Lab (D65). */
export function rgbToLab(r: number, g: number, b: number) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

/** Is this pixel plausibly skin (any tone)? Simple, generous rule — we average many of them. */
export function isSkinish(r: number, g: number, b: number) {
  return r > 45 && g > 25 && b > 12 && r >= g && r > b && r - Math.min(g, b) > 10 && r < 252;
}

export type SkinReading =
  | { ok: true; depth: Depth; undertone: Undertone; L: number; hue: number; confidence: "good" | "fair" }
  | { ok: false; reason: "too_dark" | "too_bright" | "no_face" | "colour_cast" };

/**
 * Average skin pixels → depth + undertone. `pixels` is a flat RGBA array of the sampled areas.
 * Hue angle of skin in Lab sits roughly between 35° (pink, cool) and 75° (golden, warm).
 */
export function analyzeSkin(pixels: ArrayLike<number>): SkinReading {
  let n = 0, total = 0, r = 0, g = 0, b = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    total++;
    const R = pixels[i], G = pixels[i + 1], B = pixels[i + 2];
    if (!isSkinish(R, G, B)) continue;
    r += R; g += G; b += B; n++;
  }
  if (total === 0 || n / total < 0.25) {
    // check whether it is just too dark / bright
    let lum = 0;
    for (let i = 0; i + 3 < pixels.length; i += 4) lum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    const avg = total ? lum / total : 0;
    if (avg < 45) return { ok: false, reason: "too_dark" };
    if (avg > 235) return { ok: false, reason: "too_bright" };
    return { ok: false, reason: "no_face" };
  }
  const lab = rgbToLab(r / n, g / n, b / n);
  if (lab.L < 18) return { ok: false, reason: "too_dark" };
  if (lab.L > 92) return { ok: false, reason: "too_bright" };
  const chroma = Math.hypot(lab.a, lab.b);
  if (chroma < 6) return { ok: false, reason: "colour_cast" };
  const hue = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  const undertone: Undertone = hue >= 60 ? "warm" : hue <= 48 ? "cool" : "neutral";
  // calibrated for South-Asian skin under phone cameras: wheatish ≈ L 70, dusky ≈ L 45
  const depth: Depth = lab.L >= 76 ? "light" : lab.L >= 52 ? "medium" : "deep";
  const confidence = n / total > 0.55 && chroma > 10 ? "good" : "fair";
  return { ok: true, depth, undertone, L: Math.round(lab.L), hue: Math.round(hue), confidence };
}

export const UNDERTONE_TEXT: Record<Undertone, { title: string; line: string }> = {
  warm: { title: "Warm undertone", line: "Golden, honey glow. Earthy and creamy shades make you shine." },
  cool: { title: "Cool undertone", line: "Rosy, pink glow. Berry, mauve and jewel shades light up your face." },
  neutral: { title: "Neutral undertone", line: "A balanced glow. Most shades love you — soft and deep tones both work." },
};
export const DEPTH_TEXT: Record<Depth, string> = {
  light: "Fair to light skin",
  medium: "Wheatish to medium skin",
  deep: "Dusky to deep skin",
};

/* ------------------------------------------------------------------ scoring */

/** 0-10 how well a shade flatters a skin profile, with a short human reason. */
export function shadeMatch(profile: Pick<SkinProfile, "depth" | "undertone">, shade: ShadeInfo): { score: number; reason: string } {
  let score = 5;
  let reason = "";
  if (shade.family === profile.undertone) {
    score += 3;
    reason = profile.undertone === "warm" ? "Warm tones echo your golden glow" : profile.undertone === "cool" ? "Cool tones bring out your rosy glow" : "Balanced tone, just like you";
  } else if (shade.family === "neutral" || profile.undertone === "neutral") {
    score += 1.5;
    reason = "An easy, flattering match";
  } else {
    score -= 1.5;
    reason = "Bolder contrast with your undertone";
  }
  // contrast: soft pastels near very fair skin can wash out; jewel tones lift deeper skin
  if (profile.depth === "light" && shade.depth === "light" && shade.family !== profile.undertone) score -= 1;
  if (profile.depth === "light" && (shade.depth === "mid" || shade.mood === "jewel")) score += 1;
  if (profile.depth === "deep" && (shade.mood === "jewel" || shade.depth === "light")) {
    score += 1.5;
    if (!reason.startsWith("Warm") && !reason.startsWith("Cool")) reason = "Lovely contrast with your skin";
  }
  if (profile.depth === "medium" && shade.depth === "mid") score += 0.5;
  return { score: Math.max(0, Math.min(10, Math.round(score * 10) / 10)), reason };
}

export interface ProductLite {
  id: string;
  slug: string;
  name: string;
  price: number;
  mrp?: number;
  image: string;
  weight?: string;
  categorySlug: string;
  inStock?: boolean;
  stock?: number;
  badge?: string;
}

const available = (p: ProductLite) => p.inStock !== false && (p.stock === undefined || p.stock === null || p.stock > 0);

/** Best shades for a skin profile (hijabs only, in stock). */
export function bestShades<T extends ProductLite>(profile: Pick<SkinProfile, "depth" | "undertone">, products: T[], n = 4) {
  return products
    .filter((p) => !isAddOn(p) && available(p))
    .map((p) => {
      const s = shadeOf(p);
      if (!s) return null;
      return { product: p, shade: s, ...shadeMatch(profile, s) };
    })
    .filter(Boolean)
    .sort((a, b) => b!.score - a!.score || a!.product.price - b!.product.price)
    .slice(0, n) as { product: T; shade: ShadeInfo; score: number; reason: string }[];
}

export interface StylistAnswers {
  occasion: Occasion;
  feel: Feel;
  look: Look;
  mood: ShadeMood;
  budget?: number; // max price per hijab, optional
}

/** Rank hijabs for the Stylist quiz. Transparent rule-based scoring (with optional AI wording on top). */
export function stylistPicks<T extends ProductLite>(answers: StylistAnswers, products: T[], profile?: Pick<SkinProfile, "depth" | "undertone"> | null, n = 3) {
  const scored = products
    .filter((p) => !isAddOn(p) && available(p) && (!answers.budget || p.price <= answers.budget))
    .map((p) => {
      const t = traitsFor(p);
      const s = shadeOf(p);
      let score = 0;
      const why: string[] = [];
      if (t?.occasions.includes(answers.occasion)) {
        score += 4;
        why.push(OCCASION_PHRASE[answers.occasion]);
      }
      if (t?.feel.includes(answers.feel)) {
        score += 3;
        why.push(FEELS.find((f) => f.key === answers.feel)!.label.toLowerCase());
      }
      if (t?.look.includes(answers.look)) score += 2.5;
      if (s) {
        if (answers.mood === "mine" && profile) {
          const m = shadeMatch(profile, s);
          score += (m.score - 5) * 0.8;
          if (m.score >= 7) why.push(m.reason.toLowerCase());
        } else if (answers.mood !== "mine" && s.mood === answers.mood) score += 2;
      }
      if (p.badge && /best|signature|trending/i.test(p.badge)) score += 0.5;
      return { product: p, score, why };
    })
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price);
  // keep variety: at most 2 from the same category in the top picks
  const out: typeof scored = [];
  const perCat: Record<string, number> = {};
  for (const s of scored) {
    if ((perCat[s.product.categorySlug] || 0) >= 2) continue;
    perCat[s.product.categorySlug] = (perCat[s.product.categorySlug] || 0) + 1;
    out.push(s);
    if (out.length >= n) break;
  }
  return out;
}

/** "Complete the look": the right accessories + one shade from another fabric in the same family. */
export function completeTheLook<T extends ProductLite>(base: Pick<ProductLite, "slug" | "name" | "categorySlug">, products: T[], boughtTogether: Record<string, number> = {}, n = 3) {
  const baseShade = shadeOf(base);
  const pool = products.filter((p) => p.slug !== base.slug && available(p));
  const score = (p: T) => {
    let s = (boughtTogether[p.slug] || 0) * 3; // real co-purchase data wins
    if (isAddOn(p)) {
      const dressy = ["satin-collection", "shimmer-organza-collection", "stonework-collection", "luxury-collection"].includes(base.categorySlug);
      if (p.categorySlug === "handbags-collection") s += dressy ? 3 : 1.5; // a bag finishes an occasion look
      else {
        s += 4;
        if (/pin/i.test(p.name) && !/instant/i.test(base.name)) s += 1.5; // pins for wrap styles
        if (/underscarf|undercap|tube|cap/i.test(p.name)) s += ["satin-collection", "chiffon-collection", "shimmer-organza-collection"].includes(base.categorySlug) ? 2 : 1; // stops slippery fabrics sliding
      }
    } else if (baseShade) {
      const sh = shadeOf(p);
      if (sh && sh.family === baseShade.family && p.categorySlug !== base.categorySlug) s += 2.5;
    }
    return s;
  };
  return pool
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.p.price - b.p.price)
    .slice(0, n)
    .map((x) => x.p);
}

/** Items that close the free-delivery gap with the least overspend. */
export function freeShippingFillers<T extends ProductLite>(gap: number, products: T[], inCart: string[], n = 3) {
  if (gap <= 0) return [];
  return products
    .filter((p) => available(p) && !inCart.includes(p.slug))
    .map((p) => ({ p, over: p.price - gap }))
    .filter((x) => x.over >= 0)
    .sort((a, b) => a.over - b.over)
    .slice(0, n)
    .map((x) => x.p);
}
