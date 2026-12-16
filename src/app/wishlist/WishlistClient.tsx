"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, RefreshCw } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Button } from "@astryxdesign/core/Button";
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
      <Heading level={1}>{`Wishlist${isHydrated && wishlistIds.length ? ` (${wishlistIds.length})` : ""}`}</Heading>
      {state.kind === "loading" || !isHydrated ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4" aria-busy aria-label="Loading wishlist">
          {[0, 1, 2, 3].map((i) => (
            <ProductCardSkeleton key={i} index={i} />
          ))}
        </div>
      ) : state.kind === "error" ? (
        <EmptyState title="Could not load your wishlist" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={load} />} />
      ) : items.length === 0 ? (
        <div className="rounded-container border border-border bg-surface py-12">
          <EmptyState
            icon={<Heart size={40} />}
            title="Nothing saved yet"
            description="Tap the heart on any product to keep it here."
            actions={<Button label="Browse the shop" variant="honey" href="/shop" as={Link} />}
          />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4" data-testid="wishlist-grid">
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
