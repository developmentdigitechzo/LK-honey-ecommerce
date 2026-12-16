import React from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { AccountClient } from "./AccountClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account & Orders",
  description: "View your order history, cart, wishlist, and manage your Zuhi Hijabs profile.",
};

export default function AccountPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <AccountClient />
      </main>
      <Footer />
    </div>
  );
}
