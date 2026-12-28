import React, { Suspense } from "react";
import type { Metadata } from "next";
import { StorePage } from "@/components/shop/StorePage";
import { CartClient } from "./CartClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review your cart and check out securely.",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <StorePage bottomSpace>
      <Suspense>
        <CartClient />
      </Suspense>
    </StorePage>
  );
}
