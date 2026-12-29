import React, { Suspense } from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { StorePage } from "@/components/shop/StorePage";
import { BeeDeliveryScene } from "@/components/shop/BeeDeliveryScene";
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
          <aside className="flex w-full flex-col gap-5 rounded-3xl border border-champagne-500/70 bg-cream/90 p-5 shadow-med backdrop-blur-sm sm:p-7" aria-label="How your order travels">
            <header className="flex flex-col gap-2">
              <span className="w-fit rounded-full border border-champagne-500/70 bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-wide text-honey-deep">
                Order journey
              </span>
              <h2 className="m-0 lk-display-4 text-ink">From our hive to your home.</h2>
              <p className="m-0 text-sm leading-relaxed text-secondary">
                Look up your order to see its latest delivery update.
              </p>
            </header>
            <BeeDeliveryScene status="Shipped" decorative />
            <ol aria-label="Typical delivery steps" className="m-0 grid list-none grid-cols-3 gap-2 p-0 text-center text-xs font-semibold text-secondary sm:text-sm">
              <li className="rounded-2xl border border-border bg-surface px-2 py-3">Packed with care</li>
              <li className="rounded-2xl border border-border bg-surface px-2 py-3">On the way</li>
              <li className="rounded-2xl border border-border bg-surface px-2 py-3">At your door</li>
            </ol>
          </aside>
        </div>
      </section>
    </StorePage>
  );
}
