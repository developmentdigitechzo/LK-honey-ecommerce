import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { getSiteImagesFromDb } from "@/lib/site-images-store";
import { ContactClient } from "./ContactClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "We're here to help. Reach out to Zuhi Hijabs for assistance with orders, styling, sizes, wholesale inquiries, or customer support.",
  alternates: {
    canonical: "https://zuhihijabs.in/contact",
  },
  openGraph: {
    title: "Contact Us – We're Here to Help | Zuhi Hijabs",
    description:
      "Have a question, feedback or need assistance? Reach out to Zuhi Hijabs customer care.",
    url: "https://zuhihijabs.in/contact",
    siteName: "Zuhi Hijabs",
    locale: "en_IN",
    type: "website",
  },
};

export default async function ContactPage() {
  const siteImages = await getSiteImagesFromDb();
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      {/* Announcement Bar */}
      <AnnouncementBar />

      {/* Header Navigation */}
      <Header />

      {/* Main Contact Content */}
      <main className="flex-1">
        <ContactClient siteImages={siteImages} />
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
