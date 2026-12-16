import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { getSiteImagesFromDb } from "@/lib/site-images-store";
import { OurStoryClient } from "./OurStoryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Story – The Future of the Modest Queen",
  description:
    "Founded in 2022 by H. Hazirabegam, Zuhi Hijabs is a Coimbatore boutique dedicated exclusively to premium hijabs – 10,000+ Hijabis served online and offline across India.",
  alternates: {
    canonical: "https://zuhihijabs.in/about",
  },
  openGraph: {
    title: "Our Story | Zuhi Hijabs",
    description:
      "A dedicated space exclusively for hijabs. Unique Collections. Premium Quality. Timeless Elegance.",
    url: "https://zuhihijabs.in/about",
    siteName: "Zuhi Hijabs",
    locale: "en_IN",
    type: "website",
  },
};

export default async function AboutPage() {
  const siteImages = await getSiteImagesFromDb();
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      {/* Announcement Bar */}
      <AnnouncementBar />

      {/* Header Navigation */}
      <Header />

      {/* Main Our Story Experience */}
      <main className="flex-1">
        <OurStoryClient siteImages={siteImages} />
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
