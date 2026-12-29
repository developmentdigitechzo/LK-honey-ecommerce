import React from "react";
import type { Metadata } from "next";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { ShopCatalog } from "@/components/shop/ShopCatalog";
import { ShopHero } from "@/components/shop/ShopHero";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { BRAND } from "@/config/brand";
import type { Product } from "@/types";
import { withUsableImages } from "@/lib/product-images";
import { WelcomeStrip } from "@/components/shop/WelcomeStrip";

export const revalidate = 60;

/** Built from the live catalogue (names and pack sizes), so it never goes stale when products change. */
export async function generateMetadata(): Promise<Metadata> {
  const products = await getProductsFromDb("published").catch(() => []);
  const names = products.map((p) => p.name);
  const sizes = Array.from(new Set(products.flatMap((p) => (p.variants || []).map((v) => v.size)).filter(Boolean)));
  const list = names.length ? `${names.slice(0, 6).join(", ")}${sizes.length ? ` in ${sizes.join(", ")} packs` : ""}. ` : "";
  return {
    title: "Shop",
    description: `Shop ${BRAND.name}: ${list}From ${BRAND.contact.city}, delivered across India.`,
    alternates: { canonical: `${BRAND.siteUrl.replace(/\/$/, "")}/shop` },
  };
}

export default async function ShopPage() {
  const [rawProducts, categories] = await Promise.all([
    getProductsFromDb("published").catch(() => [] as Product[]),
    getCategoriesFromDb("published").catch(() => []),
  ]);
  const products = rawProducts.map((p) => withUsableImages(p));
  return (
    <StorePage>
      <div className="min-h-screen bg-cream">
        <ShopHero
          eyebrow="Our honey collection"
          title="Shop Pure Honey"
          description="Discover the goodness of nature in every jar."
        />
        <PageContainer>
          <WelcomeStrip products={products} />
          <ShopCatalog
            products={products}
            categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
            basePath="/shop"
          />
        </PageContainer>
      </div>
    </StorePage>
  );
}
