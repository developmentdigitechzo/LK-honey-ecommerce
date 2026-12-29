import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { ShopHero } from "@/components/shop/ShopHero";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoryBySlugFromDb } from "@/lib/categories-store";
import { BRAND } from "@/config/brand";
import { withUsableImages } from "@/lib/product-images";

export const revalidate = 60;

type Params = Promise<{ slug: string }>;

async function loadCategory(slug: string) {
  const c = await getCategoryBySlugFromDb(slug).catch(() => null);
  if (!c || (c.status && String(c.status).toLowerCase() !== "published")) return null;
  return c;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const c = await loadCategory(slug);
  if (!c) return { title: "Category not found" };
  return {
    title: c.name,
    description: c.description || `${c.name} from ${BRAND.name}.`,
    alternates: { canonical: `${BRAND.siteUrl.replace(/\/$/, "")}/category/${c.slug}` },
  };
}

export default async function CategoryPage({ params }: { params: Params }) {
  const { slug } = await params;
  const category = await loadCategory(slug);
  if (!category) notFound();
  const products = (await getProductsFromDb("published").catch(() => [])).filter((p) => p.categorySlug === category.slug).map((p) => withUsableImages(p));
  return (
    <StorePage>
      <div className="min-h-screen bg-cream">
        <ShopHero
          eyebrow="Browse the collection"
          title={category.name}
          description={category.description || `Explore our ${category.name.toLowerCase()} collection.`}
          categoryName={category.name}
        />
        <PageContainer>
          <ShopCatalog
            products={products}
            categories={[{ slug: category.slug, name: category.name }]}
            lockedCategory={category.slug}
            showLockedCategoryFilter={category.slug === "honey-mixed-nuts"}
            basePath={`/category/${category.slug}`}
          />
        </PageContainer>
      </div>
    </StorePage>
  );
}
