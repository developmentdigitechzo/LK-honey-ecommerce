import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { CatalogBrowser } from "@/components/shop/CatalogBrowser";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoryBySlugFromDb } from "@/lib/categories-store";
import { BRAND } from "@/config/brand";
import { withUsableImages } from "@/lib/product-images";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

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

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = await loadCategory(slug);
  if (!category) notFound();
  const products = (await getProductsFromDb("published").catch(() => [])).filter((p) => p.categorySlug === category.slug).map((p) => withUsableImages(p));

  return (
    <StorePage>
      <PageContainer>
        <Breadcrumbs variant="supporting">
          <BreadcrumbItem href="/" as={Link}>Home</BreadcrumbItem>
          <BreadcrumbItem href="/category" as={Link}>Categories</BreadcrumbItem>
          <BreadcrumbItem isCurrent>{category.name}</BreadcrumbItem>
        </Breadcrumbs>
        <header className="mb-6 mt-3 flex flex-col gap-1">
          <Heading level={1}>{category.name}</Heading>
          {category.description && <Text color="secondary">{category.description}</Text>}
        </header>
        <CatalogBrowser
          products={products}
          categories={[{ slug: category.slug, name: category.name }]}
          lockedCategory={category.slug}
          basePath={`/category/${category.slug}`}
          initial={{ q: one(sp.q), size: one(sp.size), availability: one(sp.availability) as any, sort: one(sp.sort) as any }}
        />
      </PageContainer>
    </StorePage>
  );
}
