import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { CartClient } from "./CartClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Cart",
  description:
    "Review your Zuhi bag. Premium hijabs, packed with love.",
};

export default function CartPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <CartClient />
      </main>
      <Footer />
    </div>
  );
}
