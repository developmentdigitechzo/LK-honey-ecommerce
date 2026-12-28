import React from "react";
import type { Metadata } from "next";
import { StorePage, PageContainer } from "@/components/shop/StorePage";
import { AccountClient } from "./AccountClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My account",
  description: "Your orders, address and profile.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <StorePage>
      <PageContainer>
        <AccountClient />
      </PageContainer>
    </StorePage>
  );
}
