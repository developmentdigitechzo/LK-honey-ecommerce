import React, { Suspense } from "react";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { getSiteImagesFromDb } from "@/lib/site-images-store";
import { LoginClient } from "./LoginClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Login to Your Account",
  description:
    "Sign in to your Zuhi Hijabs account to track orders, access exclusive deals, and save your favourite styles.",
  alternates: {
    canonical: "https://zuhihijabs.in/login",
  },
  openGraph: {
    title: "Login to Your Account | Zuhi Hijabs",
    description:
      "Access orders, faster checkout and personalised hijab recommendations.",
    url: "https://zuhihijabs.in/login",
    siteName: "Zuhi Hijabs",
    locale: "en_IN",
    type: "website",
  },
};

export default async function LoginPage() {
  const siteImages = await getSiteImagesFromDb();
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8fa]">
      {/* Section 1: Announcement Bar */}
      <AnnouncementBar />

      {/* Section 2: Header Navigation */}
      <Header />

      {/* Main Login Experience */}
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-[500px] flex items-center justify-center">
              <div className="w-8 h-8 rounded-full border-2 border-[#7b2d8e] border-t-transparent animate-spin" />
            </div>
          }
        >
          <LoginClient siteImages={siteImages} />
        </Suspense>
      </main>

      {/* Section 3: Footer */}
      <Footer />
    </div>
  );
}
