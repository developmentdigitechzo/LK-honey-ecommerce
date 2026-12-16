import React from "react";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { getBundlesFromDb } from "@/lib/bundles-store";
import { BundlesClient } from "./BundlesClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Hijab Set Bundles | Zuhi Hijabs",
  description: "Shop curated multi-shade hijab boxes and complete hijab set bundles from Zuhi Hijabs.",
};

export default async function BundlesPage() {
  const bundles = await getBundlesFromDb(true);

  return (
    <main className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />

      <section className="max-w-[1320px] w-full mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14 flex-1">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] text-[#a3266a]">
            Value Bundles &amp; Shade Boxes
          </p>
          <h1 className="mt-2.5 font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#45112f] tracking-tight">
            Hijab Set <span className="text-[#a3266a]">Bundles</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#5b4a55]">
            Buy complete curated hijab shade boxes together at special bundle pricing — perfect for your wardrobe, gifting, or festive occasions.
          </p>
        </div>

        <BundlesClient bundles={bundles} />
      </section>

      <Footer />
    </main>
  );
}
