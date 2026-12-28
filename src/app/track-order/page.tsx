import React, { Suspense } from "react";
import type { Metadata } from "next";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { TrackOrderClient } from "./TrackOrderClient";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your order with your order number and phone number or email.",
};

export default function TrackOrderPage() {
  return (
    <StorePage>
      <div className="min-h-screen bg-[var(--color-background-green)]">
        <PageContainer narrow>
          <Suspense>
            <TrackOrderClient />
          </Suspense>
        </PageContainer>
      </div>
    </StorePage>
  );
}
