import { MetadataRoute } from "next";
import { getProductsFromDb, getPublishedProducts } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { CATEGORIES } from "@/data/categories";
import { publishedPosts } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://zuhihijabs.in";

  // Static public routes (Link & Timing only)
  const staticRoutes = [
    "",
    "/shop",
    "/category",
    "/about",
    "/contact",
    "/blog",
    "/shade-mirror",
    "/stylist",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));

  // Dynamic Categories from DB (Link & Timing only)
  let categories: { slug: string }[] = [];
  try {
    const dbCats = await getCategoriesFromDb();
    const published = dbCats.filter((c) => c.status !== "Unpublished");
    if (published.length > 0) {
      categories = published.map((c) => ({ slug: c.slug }));
    }
  } catch {}
  if (categories.length === 0) {
    categories = CATEGORIES.map((c) => ({ slug: c.slug }));
  }

  const categoryRoutes = categories.map((cat) => ({
    url: `${baseUrl}/category/${cat.slug}`,
    lastModified: new Date(),
  }));

  // Dynamic Products from DB (Link & Timing only)
  let products: { slug: string }[] = [];
  try {
    const dbProducts = await getProductsFromDb("published");
    if (dbProducts.length > 0) {
      products = dbProducts.map((p) => ({ slug: p.slug }));
    }
  } catch {}
  if (products.length === 0) {
    products = getPublishedProducts().map((p) => ({ slug: p.slug }));
  }

  const productRoutes = products.map((prod) => ({
    url: `${baseUrl}/product/${prod.slug}`,
    lastModified: new Date(),
  }));

  let blogRoutes: { url: string; lastModified: Date }[] = [];
  try {
    blogRoutes = (await publishedPosts()).map((p) => ({ url: `${baseUrl}/blog/${p.slug}`, lastModified: new Date(p.updatedAt) }));
  } catch {}

  return [
    ...blogRoutes,...staticRoutes, ...categoryRoutes, ...productRoutes];
}
