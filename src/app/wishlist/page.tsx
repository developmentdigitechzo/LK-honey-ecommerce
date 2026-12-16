import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { WishlistClient } from "./WishlistClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Wishlist",
  description: "Your saved hijabs at Zuhi Hijabs: modal, jersey, chiffon and satin shades you love.",
};

export default function WishlistPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <WishlistClient />
      </main>
      <Footer />
    </div>
  );
}
