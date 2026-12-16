import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/home/Header";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Footer } from "@/components/home/Footer";
import { ProductCard } from "@/components/shop/ProductCard";
import { getCategoryBySlugFromDb } from "@/lib/categories-store";
import { getProductsFromDb } from "@/lib/products-store";
import { getBundlesFromDb } from "@/lib/bundles-store";
import { Product } from "@/types";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const clean = decodeURIComponent(slug).toLowerCase().trim();
  const category =
    clean === "hijab-bundles"
      ? {
          id: "cat-hijab-bundles",
          slug: "hijab-bundles",
          name: "Hijab Bundles",
          image: "/images/bundles/special-edition-shades.jpg",
          description: "Complete shade boxes and curated hijab bundles.",
          itemCount: 1,
          status: "Published",
        }
      : await getCategoryBySlugFromDb(slug);

  if (!category || category.status === "Unpublished") {
    return {
      title: "Category Not Found",
    };
  }

  return {
    title: `${category.name} – Premium Hijabs`,
    description: category.description,
    alternates: {
      canonical: `https://zuhihijabs.in/category/${category.slug}`,
    },
    openGraph: {
      title: `${category.name} | Zuhi Hijabs`,
      description: category.description,
      images: [category.image],
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const clean = decodeURIComponent(slug).toLowerCase().trim();
  const isBundles = clean === "hijab-bundles";

  const category = isBundles
    ? {
        id: "cat-hijab-bundles",
        slug: "hijab-bundles",
        name: "Hijab Bundles",
        image: "/images/bundles/special-edition-shades.jpg",
        description: "Complete shade boxes and curated hijab bundles.",
        itemCount: 1,
        status: "Published",
      }
    : await getCategoryBySlugFromDb(slug);

  if (!category || category.status === "Unpublished") {
    notFound();
  }

  let products: Product[] = [];
  if (isBundles) {
    const bundles = await getBundlesFromDb(true);
    products = bundles.map((b) => ({
      id: b.id,
      slug: b.slug,
      name: b.title,
      weight: b.packCount || "10 Hijabs",
      price: b.price,
      originalPrice: b.mrp,
      mrp: b.mrp,
      image: b.image,
      images: b.images && b.images.length > 0 ? b.images : [b.image],
      category: "Hijab Bundles",
      categorySlug: "hijab-bundles",
      rating: 5.0,
      reviewCount: 24,
      description: b.description || b.shadesIncluded || "",
      inStock: b.inStock !== false && (b.stock ?? 20) > 0,
      stock: b.stock ?? 20,
      status: "Published",
      isFeatured: b.featured,
    }));
  } else {
    const all = await getProductsFromDb("published");
    products = all.filter((p) => {
      const slugMatch = p.categorySlug?.toLowerCase().trim() === clean;
      const nameMatch = category.name && p.category?.toLowerCase().trim() === category.name.toLowerCase().trim();
      const nameAsSlug = p.category?.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return slugMatch || nameMatch || nameAsSlug === clean;
    });
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://zuhihijabs.in",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Categories",
        item: "https://zuhihijabs.in/category",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: category.name,
        item: `https://zuhihijabs.in/category/${category.slug}`,
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-50/40">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <AnnouncementBar />
      <Header />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb Navigation */}
          <nav aria-label="Breadcrumb" className="text-xs text-stone-500 mb-6 flex items-center gap-2">
            <Link href="/" className="hover:text-forest-800 transition-colors">Home</Link>
            <span>/</span>
            <Link href="/category" className="hover:text-forest-800 transition-colors">Categories</Link>
            <span>/</span>
            <span className="text-forest-900 font-semibold">{category.name}</span>
          </nav>

          {/* Category Banner */}
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-stone-100 shadow-card mb-10 flex flex-col md:flex-row items-center gap-8 justify-between">
            <div className="max-w-xl">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                Premium Fabric
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-900 tracking-tight mt-3 mb-2">
                {category.name}
              </h1>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                {category.description}
              </p>
            </div>

            <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden shrink-0 shadow-md border border-stone-100">
              <Image
                src={category.image}
                alt={category.name}
                fill
                priority
                className="object-cover"
                sizes="176px"
              />
            </div>
          </div>

          {/* Products in this category */}
          <div className="mb-6 flex items-center justify-between">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-forest-900">
              Available Products ({products.length})
            </h2>
          </div>

          {products.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-stone-500 border border-stone-100">
              <p className="font-serif text-lg text-stone-800">New styles arriving shortly!</p>
              <p className="text-xs text-stone-500 mt-1">Check back soon for new stock of {category.name}.</p>
              <Link
                href="/category"
                className="inline-block mt-4 px-6 py-2.5 rounded-full bg-forest-800 text-white text-xs font-semibold"
              >
                Browse other categories
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
