"use client";

import React from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { useCartActions } from "@/context/CartContext";
import { fromPrice, getAvailability, isEnquiryOnly } from "@/lib/catalog";
import { formatINR } from "@/components/brand/PriceTag";
import { ProductImage } from "./ProductImage";
import { defaultPackSize } from "./PackSizePicker";

/** Compact product tile for rails (pairs well with, recently viewed, welcome strip): photo, name, "from" price, one-tap add. */
export function MiniProductCard({ product, label, showAdd = true }: { product: Product; label?: string; showAdd?: boolean }) {
  const { addToCart } = useCartActions();
  const [added, setAdded] = React.useState(false);
  const size = defaultPackSize(product);
  const a = getAvailability(product, size || null);
  const enquiry = isEnquiryOnly(product);
  const from = fromPrice(product);
  const href = `/product/${product.slug}`;

  return (
    <article className="flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-container border border-border bg-surface sm:w-auto" data-testid="mini-card">
      <Link href={href} className="relative block aspect-square w-full overflow-hidden" aria-label={product.name}>
        <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="160px" showIllustrationLabel={false} />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {label && <span className="text-xs font-semibold uppercase tracking-wider text-honey-deep">{label}</span>}
        <Link href={href} className="min-w-0">
          <span className="block font-serif text-base font-semibold leading-snug text-primary">{product.name}</span>
        </Link>
        <Text size="sm" color="secondary">
          {enquiry ? "Price coming soon" : from > 0 ? `From ${formatINR(from)}` : ""}
        </Text>
        {showAdd && !enquiry && a.purchasable && (
          <Button
            label={added ? `Added ${product.name}` : `Add ${product.name} ${size} to cart`}
            size="sm"
            variant="secondary"
            width="100%"
            icon={added ? <Check size={14} /> : <Plus size={14} />}
            onClick={(e) => {
              if (addToCart(product, 1, size, e)) {
                setAdded(true);
                window.setTimeout(() => setAdded(false), 1600);
              }
            }}
          >
            {added ? "Added" : `Add ${size}`}
          </Button>
        )}
      </div>
    </article>
  );
}

/** Horizontal snap rail on phones, grid from sm up. */
export function ProductRail({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div
      role="list"
      aria-label={label}
      className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4"
    >
      {React.Children.map(children, (c) => (
        <div role="listitem" className="contents">
          {c}
        </div>
      ))}
    </div>
  );
}
