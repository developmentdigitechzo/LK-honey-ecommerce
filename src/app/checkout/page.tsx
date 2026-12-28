import React from "react";
import type { Metadata } from "next";
import { StorePage } from "@/components/shop/StorePage";
import { CheckoutClient } from "./CheckoutClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Secure checkout.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <StorePage bottomSpace>
      <CheckoutClient />
    </StorePage>
  );
}
