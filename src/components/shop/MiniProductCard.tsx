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
export function MiniProductCard({ product, label, showAdd = true, cardStyle = false }: { product: Product; label?: string; showAdd?: boolean; cardStyle?: boolean }) {
  const { addToCart } = useCartActions();
  const [added, setAdded] = React.useState(false);
  const size = defaultPackSize(product);
  const a = getAvailability(product, size || null);
  const enquiry = isEnquiryOnly(product);
  const from = fromPrice(product);
  const href = `/product/${product.slug}`;

  return (
    <article className={`flex w-40 shrink-0 snap-start flex-col sm:w-auto ${cardStyle ? "rounded-3xl border border-champagne-500/45 bg-cream p-3 shadow-low" : ""}`} data-testid="mini-card">
      <Link href={href} className={`relative block aspect-square w-full overflow-hidden ${cardStyle ? "rounded-2xl bg-honey-tint" : "rounded-container"}`}>
        <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="160px" />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 pt-2">
        {label && <span className="text-xs font-semibold text-honey-deep">{label}</span>}
        <Link href={href} className="min-w-0">
          <span className="lk-card-title block text-primary">{product.name}</span>
        </Link>
        <Text size="sm" color="secondary">
          {enquiry ? "Price coming soon" : from > 0 ? `From ${formatINR(from)}` : ""}
        </Text>
        {showAdd && !enquiry && a.purchasable && (
          <Button
            label={added ? `Added ${product.name}` : `Add ${product.name} ${size} to cart`}
            className="min-h-12"
            variant="primary"
            width="100%"
            icon={added ? <Check size={14} /> : <Plus size={14} />}
            onClick={(e) => {
              if (addToCart(product, 1, size, e)) {
                setAdded(true);
                window.setTimeout(() => setAdded(false), 1600);
              }
            }}
          >
            {added ? "Added" : "Add"}
          </Button>
        )}
      </div>
    </article>
  );
}

/** Horizontal snap rail on phones, grid from sm up. */
export function ProductRail({ children, label, columns = 4, alignToContent = false }: { children: React.ReactNode; label: string; columns?: 3 | 4; alignToContent?: boolean }) {
  return (
    <div
      role="list"
      aria-label={label}
      className={`no-scrollbar ${alignToContent ? "mx-0 px-0" : "-mx-4 px-4"} flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 ${columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}
    >
      {React.Children.map(children, (c) => (
        <div role="listitem" className="contents">
          {c}
        </div>
      ))}
    </div>
  );
}
