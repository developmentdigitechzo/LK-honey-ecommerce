import React, { Suspense } from "react";
import type { Metadata } from "next";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { ConfirmationClient } from "./ConfirmationClient";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false, follow: false },
};

export default function OrderConfirmationPage() {
  return (
    <StorePage>
      <PageContainer narrow>
        <Suspense>
          <ConfirmationClient />
        </Suspense>
      </PageContainer>
    </StorePage>
  );
}
