import React from "react";
import type { Metadata } from "next";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { CatalogBrowser } from "@/components/shop/CatalogBrowser";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { BRAND } from "@/config/brand";
import type { Product } from "@/types";
import { withUsableImages } from "@/lib/product-images";
import { WelcomeStrip } from "@/components/shop/WelcomeStrip";

export const dynamic = "force-dynamic";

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

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [rawProducts, categories] = await Promise.all([
    getProductsFromDb("published").catch(() => [] as Product[]),
    getCategoriesFromDb("published").catch(() => []),
  ]);
  const products = rawProducts.map((p) => withUsableImages(p));
  return (
    <StorePage>
      <WelcomeStrip products={products} />
      <PageContainer>
        <header className="mb-6 flex flex-col gap-1">
          <Text size="sm" weight="semibold" color="accent">
            {BRAND.name}
          </Text>
          <Heading level={1}>Shop</Heading>
        </header>
        <CatalogBrowser
          products={products}
          categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
          basePath="/shop"
          initial={{ q: one(sp.q), category: one(sp.category), size: one(sp.size), availability: one(sp.availability) as any, sort: one(sp.sort) as any }}
        />
      </PageContainer>
    </StorePage>
  );
}
