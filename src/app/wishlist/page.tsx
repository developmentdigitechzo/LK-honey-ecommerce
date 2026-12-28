import React from "react";
import type { Metadata } from "next";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { WishlistClient } from "./WishlistClient";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Products you saved for later.",
  robots: { index: false, follow: true },
};

export default function WishlistPage() {
  return (
    <StorePage>
      <PageContainer>
        <WishlistClient />
      </PageContainer>
    </StorePage>
  );
}
