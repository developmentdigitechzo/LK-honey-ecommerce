import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { CategoriesClient } from "./CategoriesClient";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getEverydayNeedsFromDb } from "@/lib/everyday-needs-store";
import { getSiteImagesFromDb } from "@/lib/site-images-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Hijab Collections – Modal, Jersey, Chiffon, Satin & More",
  description:
    "Browse Zuhi Hijabs collections — premium modal, everyday jersey, chiffon & georgette, satin silk, instant hijabs, printed styles, pins and gift hampers.",
  alternates: {
    canonical: "https://zuhihijabs.in/category",
  },
  openGraph: {
    title: "Shop by Category | Zuhi Hijabs",
    description:
      "Find the perfect hijab for every moment of your life.",
    url: "https://zuhihijabs.in/category",
    siteName: "Zuhi Hijabs",
    locale: "en_IN",
    type: "website",
  },
};

export default async function CategoriesPage() {
  const publishedCategories = await getCategoriesFromDb("published");
  const everydayNeeds = await getEverydayNeedsFromDb();
  const siteImages = await getSiteImagesFromDb();

  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <CategoriesClient
          initialCategories={publishedCategories}
          initialEverydayNeeds={everydayNeeds}
          siteImages={siteImages}
        />
      </main>
      <Footer />
    </div>
  );
}
