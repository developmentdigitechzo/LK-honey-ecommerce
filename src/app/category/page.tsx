import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { ProductImage } from "@/components/shop/ProductImage";
import { withUsableImages } from "@/lib/product-images";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getProductsFromDb } from "@/lib/products-store";
import { BRAND } from "@/config/brand";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Shop by category",
  description: `Browse ${BRAND.name} by category: honey and honey mixed nuts.`,
  alternates: { canonical: `${BRAND.siteUrl.replace(/\/$/, "")}/category` },
};

export default async function CategoriesPage() {
  const [categories, products] = await Promise.all([
    getCategoriesFromDb("published").catch(() => []),
    getProductsFromDb("published").catch(() => []),
  ]);
  return (
    <StorePage>
      <PageContainer>
        <header className="mb-6 flex flex-col gap-1">
          <Heading level={1} className="lk-display-1">Shop by category</Heading>
        </header>
        {categories.length === 0 ? (
          <EmptyState title="Categories coming soon" description="Browse everything in the shop for now." />
        ) : (
          <ul className="grid gap-8 sm:grid-cols-2">
            {categories.map((c) => {
              const items = products.filter((p) => p.categorySlug === c.slug);
              const sample = items[0] ? withUsableImages(items[0]) : undefined;
              return (
                <li key={c.id}>
                  <Link href={`/category/${c.slug}`} className="press flex flex-col gap-3 rounded-container">
                    <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-container bg-surface">
                      <ProductImage src={sample?.image} slug={sample?.slug || c.slug} name={c.name} sizes="(max-width: 640px) 100vw, 50vw" />
                    </span>
                    <span className="flex flex-col gap-1">
                      <Heading level={2} className="lk-display-3">{c.name}</Heading>
                      {c.description && <Text size="sm" color="secondary" maxLines={2}>{c.description}</Text>}
                      <Text size="sm" color="secondary">{`${items.length} product${items.length === 1 ? "" : "s"}`}</Text>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PageContainer>
    </StorePage>
  );
}
