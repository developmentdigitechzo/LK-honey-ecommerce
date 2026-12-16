import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { ShopClient } from "./ShopClient";
import { getMedusaProducts, mapMedusaProduct } from "@/lib/medusa-client";
import { getProductsFromDb } from "@/lib/products-store";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getCombosFromDb } from "@/lib/combos-store";
import { getBundlesFromDb } from "@/lib/bundles-store";
import { getCombosVisible } from "@/lib/combos-visibility";
import { getSiteImagesFromDb } from "@/lib/site-images-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Hijabs Online – Modal, Jersey, Chiffon, Satin & Instant",
  description:
    "Shop premium hijabs from Zuhi Hijabs, Coimbatore — breathable modal, everyday jersey, chiffon, satin silk, instant hijabs, pins and gift hampers. Delivered across India.",
  alternates: { canonical: "https://zuhihijabs.in/shop" },
  openGraph: {
    title: "Shop Hijabs | Zuhi Hijabs",
    description: "Premium hijabs for every mood and occasion.",
    url: "https://zuhihijabs.in/shop",
    siteName: "Zuhi Hijabs",
    locale: "en_IN",
    type: "website",
  },
};

export default async function ShopPage() {
  // Only published products, categories, and combos should appear in the frontend Shop
  const storeProducts = await getProductsFromDb("published");
  const publishedCategories = await getCategoriesFromDb("published");
  const activeCombos = (await getCombosVisible()) ? await getCombosFromDb(true) : [];
  const activeBundles = await getBundlesFromDb(true).catch(() => []);
  const siteImages = await getSiteImagesFromDb();

  // Try Medusa backend first — fallback to persistent store products
  const medusaData = await getMedusaProducts({ limit: 100 });
  const liveProducts =
    medusaData?.products?.length > 0
      ? medusaData.products.map(mapMedusaProduct).filter((p: any) => p.status !== "Unpublished")
      : storeProducts;

  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <ShopClient
          initialProducts={liveProducts}
          initialCategories={publishedCategories}
          initialCombos={activeCombos}
          initialBundles={activeBundles}
          siteImages={siteImages}
        />
      </main>
      <Footer />
    </div>
  );
}
