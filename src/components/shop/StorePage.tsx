import React from "react";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";

/** Storefront page frame (announcement, header, footer) for shop routes. */
export function StorePage({ children, bottomSpace = false }: { children: React.ReactNode; /** Room under the footer for a pinned phone action bar. */ bottomSpace?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-body">
      <AnnouncementBar />
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      {bottomSpace && <div aria-hidden="true" className="h-24 bg-ink lg:hidden" />}
    </div>
  );
}

/** Page container + title row used by shop pages (mobile first, room for the bottom nav). */
export function PageContainer({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full ${narrow ? "max-w-3xl" : "max-w-7xl"} px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-10`}>{children}</div>;
}
