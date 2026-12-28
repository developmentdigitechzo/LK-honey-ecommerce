"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { useCartActions } from "@/context/CartContext";
import { getAvailability, isEnquiryOnly } from "@/lib/catalog";
import { formatINR } from "@/components/brand/PriceTag";
import { Skeleton } from "@/components/brand/Skeleton";
import { ProductImage } from "./ProductImage";
import { defaultPackSize } from "./PackSizePicker";
import { loadCatalogOnce } from "./shop-api";
import { useAddState } from "./useAddState";

function Row({ product, onNavigate }: { product: Product; onNavigate?: () => void }) {
  const { addToCart } = useCartActions();
  const [phase, trigger] = useAddState();
  const size = defaultPackSize(product);
  const a = getAvailability(product, size || null);
  const href = `/product/${product.slug}`;
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={href} onClick={onNavigate} className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
        <span className="relative size-16 shrink-0 overflow-hidden rounded-element">
          <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="64px" showIllustrationLabel={false} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="lk-card-title text-primary">{product.name}</span>
          <Text size="sm" color="secondary" hasTabularNumbers>{`${size} · ${formatINR(a.price)}`}</Text>
        </span>
      </Link>
      <Button
        label={phase === "idle" ? `Add ${product.name} ${size} to cart` : phase === "adding" ? "Adding" : `Added ${product.name}`}
        variant="secondary"
        className="min-h-12 min-w-[5.5rem] shrink-0"
        icon={phase === "added" ? <Check size={16} /> : <Plus size={16} />}
        onClick={(e) => {
          if (addToCart(product, 1, size, e)) trigger();
        }}
      >
        {phase === "idle" ? "Add" : phase === "adding" ? "Adding" : "Added"}
      </Button>
    </li>
  );
}

/** Empty cart: a short line and the honeys themselves, each one tap from the cart. */
export function EmptyCart({ onNavigate, headingLevel = 2 }: { onNavigate?: () => void; headingLevel?: 1 | 2 }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadCatalogOnce().then((all) => {
      if (!alive) return;
      setProducts(all.filter((p) => !isEnquiryOnly(p) && getAvailability(p, defaultPackSize(p) || null).purchasable).slice(0, 4));
    }).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  return (
    <div className="flex flex-col gap-3" data-testid="empty-cart">
      <Heading level={headingLevel} className={headingLevel === 1 ? "lk-display-2" : "lk-display-4"}>
        Your cart is empty
      </Heading>
      {failed ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <Text color="secondary">We could not load our honeys. Check your connection.</Text>
          <Button label="Try again" variant="secondary" className="min-h-12" onClick={() => setAttempt((n) => n + 1)} />
        </div>
      ) : products === null ? (
        <div className="flex flex-col gap-3" aria-busy aria-label="Loading products">
          <Skeleton height={64} />
          <Skeleton height={64} index={1} />
          <Skeleton height={64} index={2} />
        </div>
      ) : products.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {products.map((p) => (
            <Row key={p.id} product={p} onNavigate={onNavigate} />
          ))}
        </ul>
      ) : (
        <Text color="secondary">Browse the shop to find your honey.</Text>
      )}
      <Button label="Shop all honey" variant="primary" size="lg" width="100%" className="min-h-12" href="/shop" as={Link} onClick={onNavigate} />
    </div>
  );
}
