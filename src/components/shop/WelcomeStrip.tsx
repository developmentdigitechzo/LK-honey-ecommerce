"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { isEnquiryOnly } from "@/lib/catalog";
import { STORAGE_KEYS, fetchBestsellerIds, hasSignedInBefore } from "./shop-api";
import { MiniProductCard, ProductRail } from "./MiniProductCard";

type Shown = { first: string; items: { product: Product; label?: string }[]; ranked: boolean };

/**
 * A gentle "Welcome back, {first name}" for someone who is signed in but has not ordered yet.
 * "Most ordered" appears ONLY when real orders say so (GET /api/bestsellers, product ids only); otherwise the
 * regular collection is shown with no label. Renders nothing for guests, for customers who already ordered, and on any error.
 */
export function WelcomeStrip({ products }: { products: Product[] }) {
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    if (!hasSignedInBefore()) return;
    let alive = true;
    (async () => {
      try {
        const me = await fetch("/api/customers/me");
        if (me.status === 401) {
          try {
            localStorage.removeItem(STORAGE_KEYS.user);
          } catch {}
          return;
        }
        const md = await me.json().catch(() => null);
        if (!me.ok || !md?.success) return;
        const ordersRes = await fetch("/api/orders?mine=1");
        const od = await ordersRes.json().catch(() => null);
        if (!ordersRes.ok || !od?.success || !Array.isArray(od.orders)) return;
        if (od.orders.length > 0) return; // already ordered: this strip is only for first-time buyers
        const buyable = products.filter((p) => !isEnquiryOnly(p));
        if (!buyable.length) return;
        const ids = await fetchBestsellerIds();
        const ranked = ids.map((id) => buyable.find((p) => p.id === id)).filter((p): p is Product => !!p).slice(0, 3);
        const items = ranked.length ? ranked.map((product) => ({ product, label: "Most ordered" })) : buyable.slice(0, 3).map((product) => ({ product }));
        const first = String(md.customer?.name || "").trim().split(/\s+/)[0] || "";
        if (alive) setShown({ first, items, ranked: ranked.length > 0 });
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [products]);

  if (!shown) return null;
  return (
    <section aria-label="Welcome back" className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8" data-testid="welcome-strip">
      <div className="animate-lk-fade-up flex flex-col gap-4 rounded-container border border-border bg-honey-tint p-4 motion-reduce:animate-none sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Heading level={2}>{shown.first ? `Welcome back, ${shown.first}` : "Welcome back"}</Heading>
            <Text color="secondary">{shown.ranked ? "What other customers order most." : "Your first jar is a good place to start."}</Text>
          </div>
          <Button label="Shop all" variant="ghost" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
        </div>
        <ProductRail label="Suggested for you">
          {shown.items.map((i) => (
            <MiniProductCard key={i.product.id} product={i.product} label={i.label} />
          ))}
        </ProductRail>
      </div>
    </section>
  );
}
