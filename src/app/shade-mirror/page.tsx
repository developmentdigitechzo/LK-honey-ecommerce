import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { ShadeMirror } from "@/components/ai/ShadeMirror";
import { AiPageHero } from "@/components/ai/AiPageHero";

export const metadata: Metadata = {
  title: "Shade Mirror – find the hijab colours that suit your skin tone",
  description: "See hijab shades around your face and find your undertone in seconds. Private: your camera never leaves your phone. Zuhi Hijabs, Coimbatore.",
  alternates: { canonical: "/shade-mirror" },
};

export default function ShadeMirrorPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <AiPageHero crumb="Shade Mirror" title="Shade Mirror" sub="See Zuhi shades around your face and find your undertone. Your photo stays on your phone." />
        <ShadeMirror />
      </main>
      <Footer />
    </div>
  );
}
