import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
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
  const isHoneyCategory = category.slug === "honey" || category.slug === "honey-mixed-nuts";

  return (
    <StorePage>
      <div className={isHoneyCategory ? "min-h-screen bg-[var(--lk-leaf-tint)]" : ""}>
        <PageContainer>
          <Breadcrumbs variant="supporting">
            <BreadcrumbItem href="/" as={Link}>Home</BreadcrumbItem>
            <BreadcrumbItem href="/category" as={Link}>Categories</BreadcrumbItem>
            <BreadcrumbItem isCurrent>{category.name}</BreadcrumbItem>
          </Breadcrumbs>
          <header className="mb-6 mt-3 flex flex-col gap-1">
            <Heading level={1} className="lk-display-1">{category.name}</Heading>
            {category.description && <Text color="secondary">{category.description}</Text>}
          </header>
          <ShopCatalog
            products={products}
            categories={[{ slug: category.slug, name: category.name }]}
            lockedCategory={category.slug}
            basePath={`/category/${category.slug}`}
          />
        </PageContainer>
      </div>
    </StorePage>
  );
}
