import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/home/Header";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Footer } from "@/components/home/Footer";
import { ProductCard } from "@/components/shop/ProductCard";
import { getEverydayNeedsFromDb } from "@/lib/everyday-needs-store";
import { getProductsFromDb } from "@/lib/products-store";

export const dynamic = "force-dynamic";

interface OccasionPageProps {
  params: Promise<{ id: string }>;
}

async function findOccasion(id: string) {
  const data = await getEverydayNeedsFromDb();
  return data.items.find((i) => i.id === decodeURIComponent(id).trim()) || null;
}

export async function generateMetadata({ params }: OccasionPageProps): Promise<Metadata> {
  const { id } = await params;
  const occasion = await findOccasion(id);
  if (!occasion) return { title: "Occasion Not Found" };
  return {
    title: `${occasion.title} – Hijabs`,
    description: occasion.subtitle || `Zuhi Hijabs picks for ${occasion.title}.`,
    alternates: { canonical: `https://zuhihijabs.in/occasion/${occasion.id}` },
    openGraph: {
      title: `${occasion.title} | Zuhi Hijabs`,
      description: occasion.subtitle || undefined,
      images: [occasion.image],
    },
  };
}

export default async function OccasionPage({ params }: OccasionPageProps) {
  const { id } = await params;
  const occasion = await findOccasion(id);
  if (!occasion) notFound();

  // Products ticked for this occasion, in the order they were added, published ones only.
  const wanted = occasion.productIds || [];
  const published = await getProductsFromDb("published");
  const byId = new Map(published.map((p) => [p.id, p]));
  const products = wanted.map((pid) => byId.get(pid)).filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="min-h-screen flex flex-col bg-cream-50/40">
      <AnnouncementBar />
      <Header />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-stone-500 mb-6 flex items-center gap-2">
            <Link href="/" className="hover:text-forest-800 transition-colors">Home</Link>
            <span>/</span>
            <Link href="/category" className="hover:text-forest-800 transition-colors">Categories</Link>
            <span>/</span>
            <span className="text-forest-900 font-semibold">{occasion.title}</span>
          </nav>

          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-stone-100 shadow-card mb-10 flex flex-col md:flex-row items-center gap-8 justify-between">
            <div className="max-w-xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7b2d8e] bg-[#7b2d8e]/10 px-3 py-1 rounded-full">
                Shop by Occasion
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest-900 tracking-tight mt-3 mb-2">
                {occasion.title}
              </h1>
              {occasion.subtitle && (
                <p className="text-sm sm:text-base text-stone-600 leading-relaxed">{occasion.subtitle}</p>
              )}
            </div>

            <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden shrink-0 shadow-md border border-stone-100">
              <Image src={occasion.image} alt={occasion.title} fill priority className="object-cover object-top" sizes="176px" />
            </div>
          </div>

          <div className="mb-6 flex items-center justify-between">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-forest-900">
              Available Products ({products.length})
            </h2>
          </div>

          {products.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center text-stone-500 border border-stone-100">
              <p className="font-serif text-lg text-stone-800">New styles arriving shortly!</p>
              <p className="text-xs text-stone-500 mt-1">Check back soon for {occasion.title}.</p>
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
