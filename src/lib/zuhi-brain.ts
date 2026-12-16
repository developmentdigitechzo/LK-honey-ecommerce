/**
 * Zuhi Brain – the sales intelligence behind Zuhi Assist (website chat).
 *
 * Rule-based and instant (no API key needed). It understands the occasion, colour, collection and budget in a
 * message, runs the in-chat Stylist, uses the customer's saved Shade Mirror tone (sent from her own phone) and
 * suggests "complete the look" add-ons on product pages. The chat API returns its product cards and chips;
 * when nothing here matches, the API falls back to Claude (if configured) and then to the FAQ.
 */
import { getProductsFromDb } from "./products-store";
import { getBundlesFromDb } from "./bundles-store";
import { getCombosFromDb } from "./combos-store";
import { COLLECTIONS, matchFaq, type FaqLink } from "./zuhi-knowledge";
import {
  OCCASIONS, FEELS, LOOKS, OCCASION_PHRASE, UNDERTONE_TEXT,
  bestShades, completeTheLook, isAddOn, shadeMatch, shadeOf, stylistPicks, traitsFor,
  type Feel, type Look, type Occasion, type ProductLite, type SkinProfile,
} from "./style-intel";

export type CardVariant = { size: string; price?: number; color?: string; imageIndex?: number };
export type Card = ProductLite & { why?: string; variants?: CardVariant[]; images?: string[] };
export type Chip = { label: string; send?: string; action?: StylistAction; href?: string };
export type StylistAction = { type: "stylist"; occasion?: Occasion; feel?: Feel; look?: Look };
export type ChatCtx = { productSlug?: string; skin?: Pick<SkinProfile, "depth" | "undertone"> | null; action?: StylistAction | null };
export type BrainResult = { intent: string; reply: string; products: Card[]; chips: Chip[]; links: FaqLink[] };

let cache: { at: number; products: Card[] } | null = null;
export async function catalog(): Promise<Card[]> {
  if (cache && Date.now() - cache.at < 2 * 60_000) return cache.products;
  const [all, bundles, combos] = await Promise.all([
    getProductsFromDb("Published").catch(() => [] as any[]),
    getBundlesFromDb(true).catch(() => [] as any[]),
    getCombosFromDb(true).catch(() => [] as any[]),
  ]);
  const products: Card[] = all.map((p: any) => ({
    id: p.id, slug: p.slug, name: p.name, price: p.price, mrp: p.mrp ?? p.originalPrice, image: p.image,
    weight: p.weight, categorySlug: p.categorySlug, inStock: p.inStock, stock: p.stock, badge: p.badge,
    variants: Array.isArray(p.variants) ? p.variants : undefined,
    images: Array.isArray(p.images) ? p.images : undefined,
  }));
  const bundleCards: Card[] = bundles.map((b: any) => ({
    id: b.id, slug: b.slug, name: b.title, price: b.price, mrp: b.mrp, image: b.image,
    weight: b.packCount || "Hijab Bundle Box", categorySlug: "hijab-bundles", inStock: b.inStock, stock: b.stock, badge: b.badge,
    images: Array.isArray(b.images) ? b.images : undefined,
  }));
  const comboCards: Card[] = combos.map((c: any) => ({
    id: c.id, slug: c.slug, name: c.title, price: c.price, mrp: c.mrp, image: c.image,
    weight: "Combo Pack", categorySlug: "combos", inStock: c.inStock, stock: c.stock, badge: c.badge,
    images: Array.isArray(c.images) ? c.images : undefined,
  }));
  const merged = [...products, ...bundleCards, ...comboCards];
  cache = { at: Date.now(), products: merged };
  return merged;
}

const available = (p: Card) => p.inStock !== false && (p.stock === undefined || p.stock === null || p.stock > 0);
const lite = (p: Card, why?: string): Card => ({ ...p, why });

/* ---------------------------------------------------------------- understanding a message */
const OCC_WORDS: [RegExp, Occasion][] = [
  [/wedding|nikah|nikkah|marriage|reception|bridal|walima|engagement|function|kalyanam/i, "wedding"],
  [/\beid\b|ramadan|ramzan|ramalan|festive|festival|party|celebration/i, "festive"],
  [/office|work|meeting|interview|formal/i, "office"],
  [/college|school|class|daily|everyday|every day|casual|regular|routine/i, "daily"],
  [/travel|umrah|hajj|trip|journey|tour/i, "travel"],
];
const COLOURS: [RegExp, RegExp][] = [
  // customer word → product-name pattern
  [/black/i, /black|midnight/i], [/navy|dark blue|blue/i, /navy|blue/i], [/pink|blush|rose/i, /pink|blush|rose/i],
  [/purple|plum|violet/i, /plum|purple|violet/i], [/mauve|lilac|lavender/i, /mauve|lilac|lavender/i],
  [/white|ivory|cream|off ?white|pearl/i, /ivory|white|cream|pearl/i], [/beige|nude|champagne|gold|golden/i, /champagne|beige|nude|gold/i],
  [/green|sage|mint|olive/i, /green|sage|mint|olive/i], [/brown|cocoa|coffee|chocolate/i, /brown|cocoa|coffee|chocolate/i],
  [/maroon|wine|berry|red/i, /maroon|wine|berry|red/i], [/magenta|fuchsia/i, /magenta|fuchsia/i], [/grey|gray/i, /grey|gray/i],
];
const MOOD_WORDS: [RegExp, "pastel" | "jewel" | "neutral"][] = [[/pastel|light colou?r|soft colou?r/i, "pastel"], [/dark colou?r|deep|rich|jewel/i, "jewel"], [/neutral|basic|plain/i, "neutral"]];

export function understand(text: string) {
  const t = ` ${text.toLowerCase()} `;
  const occasion = OCC_WORDS.find(([re]) => re.test(t))?.[1];
  const colour = COLOURS.find(([re]) => re.test(t));
  const mood = MOOD_WORDS.find(([re]) => re.test(t))?.[1];
  const collection = COLLECTIONS.find((c) => c.words.test(t));
  const m = t.match(/(?:under|below|less than|within|upto|up to|max|budget|around|maximum)\s*(?:rs\.?|₹|inr)?\s*(\d{3,5})/i) || t.match(/(?:rs\.?|₹)\s?(\d{3,5})/i) || t.match(/(\d{3,5})\s*(?:rs|rupees|₹)/i);
  const budget = m ? Number(m[1]) : undefined;
  return {
    occasion, colour, mood, collection, budget,
    choose: /help me (choose|pick|select|decide)|suggest|recommend|which (one|hijab|is best|should)|choose for me|confused|style me|stylist|ideas?\b|best for me/i.test(t),
    shade: /suit(s)? me|my (skin|tone|complexion|colou?r)|skin ?tone|undertone|complexion|fair skin|dusky|wheatish|what colou?r|which colou?r/i.test(t),
    pairing: /goes? with|go with|match(es)? with|matching|complete (the|my) look|pair (it )?with|what else|add with/i.test(t),
  };
}

/* ---------------------------------------------------------------- stylist inside the chat */
function stylistStep(a: StylistAction, products: Card[], skin: ChatCtx["skin"]): BrainResult {
  if (!a.occasion)
    return { intent: "stylist", reply: "Let's find your perfect hijab 💜 Where will you wear it?", products: [], links: [],
      chips: OCCASIONS.map((o) => ({ label: o.label, action: { type: "stylist", occasion: o.key } })) };
  if (!a.feel)
    return { intent: "stylist", reply: `Lovely – ${OCCASION_PHRASE[a.occasion]} ✨ How should it feel?`, products: [], links: [],
      chips: FEELS.map((f) => ({ label: f.label, action: { ...a, feel: f.key } })) };
  if (!a.look)
    return { intent: "stylist", reply: "And which look do you love?", products: [], links: [],
      chips: LOOKS.map((l) => ({ label: l.label, action: { ...a, look: l.key } })) };
  const picks = stylistPicks({ occasion: a.occasion, feel: a.feel, look: a.look, mood: skin ? "mine" : "neutral" }, products, skin || null, 3);
  if (!picks.length) return noMatch("that combination", products);
  const top = picks[0].product;
  const addOn = completeTheLook(top, products, {}, 3).find((p) => isAddOn(p));
  const cards = [...picks.map((x, i) => lite(x.product as Card, i === 0 ? "Top pick" : x.why.slice(0, 2).join(" · ") || undefined)), ...(addOn ? [lite(addOn as Card, "Finishes the look")] : [])];
  return {
    intent: "stylist_picks",
    reply: `My picks for ${OCCASION_PHRASE[a.occasion]}${skin ? `, matched to your ${skin.undertone} undertone` : ""} 🌸 Start with the ${top.name}.${addOn ? ` Add ${/cap|tube|underscarf/i.test(addOn.name) ? "an undercap" : addOn.name.toLowerCase().includes("bag") ? "a handbag" : "pins"} so it stays perfect all day.` : ""}`,
    products: cards,
    links: [],
    chips: [
      ...(skin ? [] : [{ label: "🎨 Match my skin tone", href: "/shade-mirror" }]),
      { label: "Start again", action: { type: "stylist" } },
      { label: "Under ₹500", send: `${OCCASIONS.find((o) => o.key === a.occasion)!.label} hijabs under ₹500` },
    ],
  };
}

function noMatch(what: string, products: Card[]): BrainResult {
  const popular = products.filter((p) => available(p) && !isAddOn(p)).sort((a, b) => a.price - b.price).slice(0, 3);
  return {
    intent: "no_match",
    reply: `I couldn't find ${what} online right now 🌸 Our Coimbatore boutique may have it – ask us on WhatsApp. Meanwhile, sisters are loving these:`,
    products: popular.map((p) => lite(p)),
    links: [],
    chips: [{ label: "✨ Help me choose", action: { type: "stylist" } }],
  };
}

/* ---------------------------------------------------------------- main entry */
export async function brainAnswer(text: string, ctx: ChatCtx = {}): Promise<BrainResult | null> {
  const products = await catalog();
  const skin = ctx.skin && ctx.skin.depth && ctx.skin.undertone ? ctx.skin : null;

  if (ctx.action?.type === "stylist") return stylistStep(ctx.action, products, skin);

  const u = understand(text);
  const base = ctx.productSlug ? products.find((p) => p.slug === ctx.productSlug) : undefined;

  // 1. "What goes with this?" on a product page
  if (u.pairing && base) {
    const add = completeTheLook(base, products, {}, 3) as Card[];
    if (add.length)
      return { intent: "complete_look", reply: `To complete the ${base.name} look 💜`, links: [],
        products: add.map((p) => lite(p, isAddOn(p) ? (/cap|tube|underscarf/i.test(p.name) ? "Stops it slipping" : /bag/i.test(p.name) ? "For the occasion" : "Holds the drape") : "Same colour family")),
        chips: [{ label: "✨ Help me choose", action: { type: "stylist" } }] };
  }

  // 2. "Which colour suits me?" (no specific colour asked)
  if (u.shade && !u.colour) {
    if (skin) {
      const best = bestShades(skin, products, 3);
      return { intent: "shade", reply: `${UNDERTONE_TEXT[skin.undertone].title} – ${UNDERTONE_TEXT[skin.undertone].line} Your best shades right now:`,
        products: best.map((x) => lite(x.product as Card, `${x.score}/10 match`)), links: [],
        chips: [{ label: "Try them on in Shade Mirror", href: "/shade-mirror" }] };
    }
    return { intent: "shade", reply: "Let's find your colours 🎨 Shade Mirror reads your skin undertone on your own phone (the photo is never uploaded) and drapes every Zuhi shade around your face. Or tell me if your skin is fair, wheatish or dusky.",
      products: [], links: [{ label: "Open Shade Mirror", href: "/shade-mirror" }], chips: [] };
  }

  // 3. "Help me choose" → stylist
  if (u.choose && !u.occasion && !u.colour && !u.collection && !u.budget) return stylistStep({ type: "stylist" }, products, skin);

  // 4. Product search: occasion / colour / collection / budget / mood
  if (u.occasion || u.colour || u.collection || u.budget || u.mood) {
    const wantsAddOn = !!u.collection && isAddOn({ categorySlug: u.collection.slug });
    let pool = products.filter((p) => available(p) && (wantsAddOn ? true : !isAddOn(p)));
    const parts: string[] = [];
    if (u.collection) {
      const inCol = pool.filter((p) => p.categorySlug === u.collection!.slug);
      if (!inCol.length)
        return { intent: "collection_empty",
          reply: `Our ${u.collection.name} (${u.collection.about}) is being updated online 🌸 The boutique may have pieces right now – ask us on WhatsApp and we'll send photos.`,
          products: [], links: [{ label: u.collection.name, href: `/category/${u.collection.slug}` }], chips: [{ label: "✨ Help me choose", action: { type: "stylist" } }] };
      pool = inCol;
      parts.push(u.collection.name.replace(" Collection", "").toLowerCase());
    }
    if (u.colour) {
      const c = pool.filter((p) => u.colour![1].test(p.name));
      if (!c.length) return noMatch(`that colour${u.collection ? ` in ${u.collection.name}` : ""}`, products);
      pool = c;
      parts.unshift(text.match(u.colour[0])![0].toLowerCase());
    }
    if (u.budget) {
      const b = pool.filter((p) => p.price <= u.budget!);
      if (!b.length) return noMatch(`that under ₹${u.budget}`, products);
      pool = b;
    }
    if (u.mood) pool = pool.filter((p) => shadeOf(p)?.mood === u.mood).length ? pool.filter((p) => shadeOf(p)?.mood === u.mood) : pool;
    const score = (p: Card) => {
      let s = 0;
      if (u.occasion && traitsFor(p)?.occasions.includes(u.occasion)) s += 4;
      if (skin) { const sh = shadeOf(p); if (sh) s += (shadeMatch(skin, sh).score - 5) * 0.6; }
      return s;
    };
    const picks = [...pool].sort((a, b) => score(b) - score(a) || a.price - b.price).slice(0, 4);
    const noun = wantsAddOn ? "" : " hijabs";
    const label = `${parts.length ? parts.join(" ") + noun : "hijabs"}${u.occasion ? ` for ${OCCASION_PHRASE[u.occasion]}` : ""}${u.budget ? ` under ₹${u.budget}` : ""}`;
    const addOn = !wantsAddOn && (u.occasion === "wedding" || u.occasion === "festive") ? completeTheLook(picks[0], products, {}, 3).find((p) => isAddOn(p)) : undefined;
    return {
      intent: "search",
      reply: `Here are ${label.startsWith("hijabs") ? "" : "our "}${label} 🌸${skin ? " Sorted by what suits your undertone." : ""}`,
      products: [...picks.map((p) => lite(p, u.occasion && traitsFor(p)?.occasions.includes(u.occasion) ? `Great for ${OCCASION_PHRASE[u.occasion]}` : undefined)), ...(addOn ? [lite(addOn as Card, "Finishes the look")] : [])],
      links: [],
      chips: [
        { label: "✨ Refine with Stylist", action: { type: "stylist", occasion: u.occasion } },
        ...(skin ? [] : [{ label: "🎨 Colours that suit me", send: "Which colour suits me?" }]),
      ],
    };
  }

  // 5. Greeting → start chips
  const faq = matchFaq(text);
  if (faq?.id === "greet")
    return { intent: "greet", reply: faq.answer, products: [], links: [],
      chips: [{ label: "✨ Help me choose", action: { type: "stylist" } }, { label: "Wedding & Eid picks", send: "Hijabs for Eid and weddings" }, { label: "Colours that suit me", send: "Which colour suits me?" }] };
  return null;
}
