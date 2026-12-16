// Medusa Backend API Client
const MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000";

// ── Fetch all products from Medusa ──
export async function getMedusaProducts(params?: {
  category_id?: string[];
  limit?: number;
  offset?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.offset) query.set("offset", String(params.offset));
    if (params?.category_id) {
      params.category_id.forEach((id) => query.append("category_id[]", id));
    }

    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/products?${query.toString()}`,
      {
        headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_API_KEY || "" },
        next: { revalidate: 60 }, // cache 60 seconds
        signal: AbortSignal.timeout(500),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    return data;
  } catch {
    return null;
  }
}

// ── Fetch single product by handle/slug ──
export async function getMedusaProduct(handle: string) {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/products?handle=${handle}`,
      {
        headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_API_KEY || "" },
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(500),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.products?.[0] || null;
  } catch {
    return null;
  }
}

// ── Fetch all categories from Medusa ──
export async function getMedusaCategories() {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/product-categories`,
      {
        headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_API_KEY || "" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(500),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data;
  } catch {
    return null;
  }
}

// ── Fetch category by handle ──
export async function getMedusaCategory(handle: string) {
  try {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/product-categories?handle=${handle}`,
      {
        headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_API_KEY || "" },
        next: { revalidate: 300 },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.product_categories?.[0] || null;
  } catch {
    return null;
  }
}

// ── Helper: Convert Medusa product → our Product type ──
export function mapMedusaProduct(p: any) {
  const variant = p.variants?.[0];
  const price = variant?.calculated_price?.calculated_amount || variant?.prices?.[0]?.amount || 0;
  const originalPrice = variant?.prices?.[1]?.amount || price;

  return {
    id: p.id,
    name: p.title,
    slug: p.handle,
    category: p.categories?.[0]?.name || "Uncategorized",
    categorySlug: p.categories?.[0]?.handle || "",
    description: p.description || "",
    price: Math.round(price / 100), // Medusa stores in paise
    originalPrice: Math.round(originalPrice / 100),
    image: p.thumbnail || p.images?.[0]?.url || "/images/zuhi/cat-modal-hijabs.svg",
    images: p.images?.map((img: any) => img.url) || [],
    weight: variant?.weight ? `${variant.weight}g` : "",
    inStock: (variant?.inventory_quantity || 0) > 0,
    stock: variant?.inventory_quantity || 0,
    rating: 4.5,
    reviewCount: 0,
    badge: price < originalPrice ? "Sale" : "",
    tags: p.tags?.map((t: any) => t.value) || [],
  };
}
