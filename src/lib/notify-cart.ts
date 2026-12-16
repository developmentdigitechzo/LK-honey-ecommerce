import { getProductsFromDb } from "./products-store";

/**
 * Cart details for abandoned-cart reminders, taken from the CATALOGUE, never from what the browser says.
 * The browser only tells us which product (id or slug, or an exact product name) and how many; the product name
 * shown in the message, the price and the total all come from the store. Unknown items are ignored.
 */
export interface CartCapture {
  product?: string;
  productSlug?: string;
  itemCount: number;
  cartValue: number;
}

const clamp = (n: unknown) => Math.max(1, Math.min(99, Math.round(Number(n)) || 1));

export async function resolveCart(rawItems: unknown): Promise<CartCapture> {
  const items = Array.isArray(rawItems) ? rawItems.slice(0, 30) : [];
  const products = await getProductsFromDb().catch(() => []);
  const published = products.filter((p) => !p.status || p.status === "Published");
  let itemCount = 0;
  let cartValue = 0;
  let first: { name: string; slug: string } | undefined;
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const key = String(o.id ?? o.productId ?? o.slug ?? "").slice(0, 120);
    const nameKey = String(o.name ?? "").trim().toLowerCase().slice(0, 120);
    const p = published.find((x) => (key && (x.id === key || x.slug === key)) || (nameKey && x.name.toLowerCase() === nameKey));
    if (!p) continue;
    const qty = clamp(o.quantity);
    const size = String(o.weight ?? o.size ?? "").trim().toLowerCase();
    const variant = size ? p.variants?.find((v) => v.size.toLowerCase() === size) : undefined;
    const price = Number(variant?.price ?? p.price) || 0; // 0 = price pending: adds nothing
    itemCount += qty;
    cartValue += price * qty;
    first ||= { name: p.name, slug: p.slug };
  }
  return { product: first?.name, productSlug: first?.slug, itemCount, cartValue };
}
