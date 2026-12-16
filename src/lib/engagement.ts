/**
 * Behaviour-driven repeat-sales automations.
 *
 *  - recordView      logged-in customer viewed a hijab → interest + "still thinking?" nudge (max 1/week)
 *  - saveWishlist    wishlist kept on the server for logged-in customers → price-drop / low-stock / back-in-stock alerts
 *  - saveStyleProfile Shade Mirror result (tone only, never an image) → personal shade tips in every message
 *  - onProductChanged admin edits a product → new arrival / price drop / low stock / back in stock fan-outs
 *  - afterSale       stock fell to 3 or fewer through orders → low-stock alert to wishlisters
 *
 * Everything respects WhatsApp consent, STOP, quiet hours and the weekly marketing cap (enforced by the worker).
 */
import { kvGet, kvList, kvPut } from "./kv-store";
import { getContact, listContacts, saveContact, upsertContact } from "./contacts";
import { emitEvent, fanoutEvent } from "./automations";
import type { Product } from "@/types";

const BROWSE = "browse_log";
const WISH = "wishlists";
const PROFILES = "style_profiles";
const LOW = 3;

const istDay = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

interface BrowseLog {
  id: string; // phone
  views: { slug: string; name: string; category: string; at: string }[];
  updatedAt: string;
}
interface Wishlist {
  id: string; // phone
  slugs: string[];
  updatedAt: string;
}

/* ---------------------------------------------------------------- views */
export async function recordView(phone: string, p: Pick<Product, "slug" | "name" | "categorySlug">, inCart: boolean) {
  const now = new Date().toISOString();
  const log = (await kvGet<BrowseLog>(BROWSE, phone)) || { id: phone, views: [], updatedAt: now };
  log.views = [{ slug: p.slug, name: p.name, category: p.categorySlug, at: now }, ...log.views.filter((v) => v.slug !== p.slug)].slice(0, 30);
  log.updatedAt = now;
  await kvPut(BROWSE, log);

  const c = await getContact(phone);
  if (c && p.categorySlug && !(c.interests || []).includes(p.categorySlug)) {
    c.interests = [p.categorySlug, ...(c.interests || [])].slice(0, 12);
    await saveContact(c);
  }
  // Nudge only if it isn't already in her bag (cart reminders cover that) and it is a hijab, not a pin
  if (!inCart && !["hijab-essentials", "head-caps", "handbags-collection"].includes(p.categorySlug)) {
    await emitEvent("browse_abandoned", { phone, name: c?.name, refId: `view-${p.slug}`, product: p.name, productSlug: p.slug });
  }
}

export async function recentViews(phone: string): Promise<BrowseLog["views"]> {
  return (await kvGet<BrowseLog>(BROWSE, phone))?.views || [];
}

/* ------------------------------------------------------------- wishlist */
export async function saveWishlist(phone: string, slugs: string[]) {
  const clean = Array.from(new Set(slugs.map((s) => String(s).slice(0, 120)).filter(Boolean))).slice(0, 100);
  await kvPut<Wishlist>(WISH, { id: phone, slugs: clean, updatedAt: new Date().toISOString() });
  return clean.length;
}

export async function wishlistersOf(slug: string): Promise<string[]> {
  return (await kvList<Wishlist>(WISH)).filter((w) => w.slugs.includes(slug)).map((w) => w.id);
}

/* --------------------------------------------------------- style profile */
export async function saveStyleProfile(phone: string, depth: "light" | "medium" | "deep", undertone: "warm" | "cool" | "neutral", source: string) {
  const at = new Date().toISOString();
  await kvPut(PROFILES, { id: phone, depth, undertone, source, at });
  const c = (await getContact(phone)) || (await upsertContact({ phone }));
  if (c) {
    c.tone = { depth, undertone, at };
    await saveContact(c);
  }
}

export async function toneStats(): Promise<{ total: number; warm: number; cool: number; neutral: number; light: number; medium: number; deep: number }> {
  const all = await kvList<any>(PROFILES);
  const out = { total: all.length, warm: 0, cool: 0, neutral: 0, light: 0, medium: 0, deep: 0 } as any;
  for (const p of all) {
    out[p.undertone] = (out[p.undertone] || 0) + 1;
    out[p.depth] = (out[p.depth] || 0) + 1;
  }
  return out;
}

/* ------------------------------------------------------ catalogue changes */
const isLive = (p?: Partial<Product> | null) => !!p && String(p.status || "published").toLowerCase() !== "unpublished";

/** Called by the admin product API after a create/update. Never throws. */
export async function onProductChanged(before: Product | null, after: Product | null): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    if (!after || !isLive(after)) return out;
    const ctx = { product: after.name, productSlug: after.slug, price: after.price, oldPrice: before?.price };

    // 1. New design (new product, or an unpublished one going live) → customers into that fabric, once per day
    if (!before || !isLive(before)) {
      const phones = (await listContacts())
        .filter((c) => c.optIn && !c.optedOut && ((c.categories || []).includes(after.categorySlug) || (c.interests || []).includes(after.categorySlug)))
        .map((c) => c.phone);
      out.new_arrival = await fanoutEvent("new_arrival", phones, ctx, `new-${istDay()}`);
    }
    if (!before) return out;

    const wishers = await wishlistersOf(after.slug);
    if (!wishers.length) return out;
    // 2. Cheaper than before
    if (Number(after.price) > 0 && Number(after.price) < Number(before.price)) {
      out.price_drop = await fanoutEvent("price_drop", wishers, ctx, `price-${after.slug}-${after.price}`);
    }
    const was = typeof before.stock === "number" ? before.stock : null;
    const now = typeof after.stock === "number" ? after.stock : null;
    // 3. Almost sold out
    if (was !== null && now !== null && was > LOW && now > 0 && now <= LOW) {
      out.low_stock = await fanoutEvent("low_stock", wishers, ctx, `low-${after.slug}-${istDay().slice(0, 7)}`);
    }
    // 4. Back in stock (wishlisters; "Notify me" requests are handled by fireBackInStock)
    if (was !== null && now !== null && was <= 0 && now > 0) {
      out.back_in_stock = await fanoutEvent("back_in_stock", wishers, ctx, `bis-${after.slug}-${istDay()}`);
    }
  } catch (e: any) {
    console.warn("onProductChanged:", e?.message);
  }
  return out;
}

/** After an order: if a product just fell to ≤3 pieces, warn the customers who wishlisted it. */
export async function afterSale(items: { id: string; quantity: number }[]) {
  try {
    const { getProductByIdFromDb } = await import("./products-store");
    for (const it of items) {
      const p = await getProductByIdFromDb(it.id);
      if (!p || typeof p.stock !== "number") continue;
      const before = p.stock + (Number(it.quantity) || 1);
      if (before > LOW && p.stock > 0 && p.stock <= LOW) {
        const wishers = await wishlistersOf(p.slug);
        if (wishers.length) await fanoutEvent("low_stock", wishers, { product: p.name, productSlug: p.slug }, `low-${p.slug}-${istDay().slice(0, 7)}`);
      }
    }
  } catch (e: any) {
    console.warn("afterSale:", e?.message);
  }
}
