import React, { Suspense } from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { StorePage } from "@/components/shop/StorePage";
import { TrackOrderClient } from "./TrackOrderClient";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your order with your order number and phone number or email.",
};

export default function TrackOrderPage() {
  return (
    <StorePage>
      <section className="relative isolate min-h-[680px] overflow-hidden bg-cream md:min-h-[700px]">
        <Image
          src="/images/hero/bg-mobile.webp"
          alt=""
          fill
          sizes="100vw"
          className="-z-20 object-cover object-[62%_center] md:hidden"
        />
        <Image
          src="/images/hero/bg-desktop.webp"
          alt=""
          fill
          sizes="100vw"
          className="-z-20 hidden object-cover object-center md:block"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-b from-cream/60 via-cream/75 to-cream/85 md:bg-gradient-to-r md:from-cream/90 md:via-cream/80 md:to-cream/10"
        />
        <div className="mx-auto grid min-h-[680px] w-full max-w-7xl items-center gap-8 px-4 py-10 pb-28 sm:px-6 md:min-h-[700px] md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] md:py-12 md:pb-16 lg:px-8">
          <Suspense>
            <TrackOrderClient />
          </Suspense>
          <div aria-hidden="true" className="hidden md:block" />
        </div>
      </section>
    </StorePage>
  );
}
