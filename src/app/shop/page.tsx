import React from "react";
import type { Metadata } from "next";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { CatalogBrowser } from "@/components/shop/CatalogBrowser";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop honey and honey mixed nuts",
  description: `Shop ${BRAND.name}: Eucalyptus, Wild Forest and Kashmir Saffron honey in 500 g and 1 kg packs, and Honey Mixed Nuts. From ${BRAND.contact.city}, delivered across India.`,
  alternates: { canonical: `${BRAND.siteUrl.replace(/\/$/, "")}/shop` },
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [products, categories] = await Promise.all([
    getProductsFromDb("published").catch(() => []),
    getCategoriesFromDb("published").catch(() => []),
  ]);
  return (
    <StorePage>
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
