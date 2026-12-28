import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { publishedPosts } from "@/lib/site-content";

export const dynamic = "force-dynamic";

/** Public storefront URLs only (no admin, API, cart, checkout or account pages). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = BRAND.siteUrl.replace(/\/$/, "");
  const now = new Date();
  const url = (path: string) => `${base}${path}`;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: url("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: url("/shop"), lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: url("/about"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: url("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: url("/blog"), lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    ...["/shipping-policy", "/refund-policy", "/privacy-policy", "/terms-and-conditions"].map((p) => ({
      url: url(p),
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];

  const [categories, products, posts] = await Promise.all([
    getCategoriesFromDb().catch(() => []),
    getProductsFromDb("published").catch(() => []),
    publishedPosts().catch(() => []),
  ]);

  return [
    ...staticRoutes,
    ...categories
      .filter((c) => c.status !== "Unpublished" && c.slug)
      .map((c) => ({ url: url(`/category/${c.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products
      .filter((p) => p.slug)
      .map((p) => ({ url: url(`/product/${p.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...posts.map((p) => ({ url: url(`/blog/${p.slug}`), lastModified: new Date(p.updatedAt || p.publishAt || now), priority: 0.5 })),
  ];
}
