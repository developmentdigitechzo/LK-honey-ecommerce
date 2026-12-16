import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { ProductVisual } from "@/components/brand/ProductVisual";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getProductsFromDb } from "@/lib/products-store";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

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
          <Heading level={1}>Shop by category</Heading>
        </header>
        {categories.length === 0 ? (
          <EmptyState title="Categories coming soon" description="Browse everything in the shop for now." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {categories.map((c) => {
              const items = products.filter((p) => p.categorySlug === c.slug);
              const sample = items[0];
              return (
                <li key={c.id}>
                  <Link
                    href={`/category/${c.slug}`}
                    className="group flex items-center gap-4 rounded-container border border-border bg-surface p-4 shadow-low transition-[transform,box-shadow] duration-fast hover:-translate-y-0.5 hover:shadow-med motion-reduce:transition-none"
                  >
                    <span className="flex size-24 shrink-0 items-center justify-center rounded-element bg-honey-tint">
                      <span className="block w-16">
                        <ProductVisual slug={sample?.slug || c.slug} name={c.name} decorative />
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="font-serif text-xl font-semibold text-primary">{c.name}</span>
                      {c.description && <Text size="sm" color="secondary" maxLines={2}>{c.description}</Text>}
                      <Text size="sm" weight="semibold" color="accent">{`${items.length} product${items.length === 1 ? "" : "s"}`}</Text>
                    </span>
                    <ArrowRight size={20} aria-hidden className="shrink-0 text-secondary transition-transform duration-fast group-hover:translate-x-1" />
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
