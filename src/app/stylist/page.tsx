import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { Stylist } from "@/components/ai/Stylist";
import { AiPageHero } from "@/components/ai/AiPageHero";

export const metadata: Metadata = {
  title: "Zuhi Stylist – find your perfect hijab in 4 taps",
  description: "Tell us the occasion, the feel and the shades you love. Our stylist picks the right fabric, drape and colour, and completes the look. Zuhi Hijabs, Coimbatore.",
  alternates: { canonical: "/stylist" },
};

export default function StylistPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <AiPageHero crumb="AI Stylist" title="AI Stylist" sub="Answer 4 quick taps and get hijabs picked for you." />
        <Stylist />
      </main>
      <Footer />
    </div>
  );
}
