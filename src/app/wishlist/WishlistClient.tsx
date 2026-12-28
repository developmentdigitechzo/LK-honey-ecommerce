"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { Product } from "@/types";
import { useCart } from "@/context/CartContext";
import { ProductCardSkeleton } from "@/components/brand/Skeleton";
import { ProductCard } from "@/components/shop/ProductCard";
import { fetchCatalog } from "@/components/shop/shop-api";

export const WishlistClient: React.FC = () => {
  const { wishlistIds, isHydrated } = useCart();
  const [state, setState] = useState<{ kind: "loading" } | { kind: "error" } | { kind: "ready"; products: Product[] }>({ kind: "loading" });

  const load = () => {
    setState({ kind: "loading" });
    fetchCatalog().then((r) => setState(r.ok ? { kind: "ready", products: r.products || [] } : { kind: "error" }));
  };
  useEffect(load, []);

  const items = state.kind === "ready" ? state.products.filter((p) => wishlistIds.includes(p.id)) : [];

  return (
    <div className="flex flex-col gap-6">
      <Heading level={1} className="lk-display-1">{`Wishlist${state.kind === "ready" && items.length ? ` (${items.length})` : ""}`}</Heading>
      {state.kind === "loading" || !isHydrated ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4" aria-busy aria-label="Loading wishlist">
          {[0, 1, 2, 3].map((i) => (
            <ProductCardSkeleton key={i} index={i} />
          ))}
        </div>
      ) : state.kind === "error" ? (
        <EmptyState title="Could not load your wishlist" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={load} />} />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <Text color="secondary">Nothing saved yet. Tap the heart on any product to keep it here.</Text>
          <Button label="Browse the shop" variant="honey" size="lg" className="min-h-12" href="/shop" as={Link} />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4" data-testid="wishlist-grid">
          {items.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default WishlistClient;
