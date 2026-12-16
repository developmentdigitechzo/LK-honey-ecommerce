import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { CheckoutClient } from "./CheckoutClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure Checkout",
  description:
    "Complete your order securely. A few final details, then your new hijabs are on their way.",
};

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <CheckoutClient />
      </main>
      <Footer />
    </div>
  );
}
