"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Check, ShoppingBag } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Badge } from "@astryxdesign/core/Badge";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { useCartActions } from "@/context/CartContext";
import { BRAND } from "@/config/brand";
import { getAvailability, isEnquiryOnly } from "@/lib/catalog";
import { packRows } from "@/lib/pack-compare";
import { PriceTag, formatINR } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { LabelSeal } from "./LabelArt";
import { ProductImage } from "./ProductImage";
import { WishlistButton } from "./WishlistButton";
import { defaultPackSize } from "./PackSizePicker";
import { useAddState } from "./useAddState";

export interface ProductCardProps {
  product: Product;
  priority?: boolean;
  /**
   * Kept for backward compatibility with older callers. Sales counts are not shown on cards
   * (no social-proof numbers until the client approves them), so these are ignored.
   */
  showBuyersBadge?: boolean;
  buyersCount?: number;
}

/**
 * Storefront product card: visual (photo or illustrated jar), name, pack-size chips that switch
 * the price inline, quick add with fly-to-cart, wishlist heart, and a "Coming soon" enquiry state.
 */
export const ProductCard: React.FC<ProductCardProps> = ({ product, priority = false }) => {
  const { addToCart } = useCartActions();
  const [size, setSize] = useState(() => defaultPackSize(product));
  const [phase, trigger] = useAddState();
  const a = getAvailability(product, size || null);
  const enquiry = isEnquiryOnly(product);
  const variants = product.variants || [];
  const href = `/product/${product.slug}`;
  const compareAt = a.variant?.mrp ?? product.mrp ?? null;
  // Pack-size comparison, computed from the real pack price and weight (only when there is a choice of packs).
  const rows = packRows(product);
  const per100 = rows.length > 1 ? rows.find((r) => r.size === size)?.per100 : undefined;
  const addLabel = phase === "adding" ? "Adding" : phase === "added" ? "Added" : "Add to cart";

  const onAdd = (e: React.MouseEvent) => {
    if (addToCart(product, 1, size, e)) trigger();
  };

  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-champagne-500/45 bg-surface p-2.5 shadow-low transition-shadow hover:shadow-med" data-testid="product-card">
      <span className="lk-sheen relative block aspect-square w-full overflow-hidden rounded-2xl bg-honey-tint">
        <Link href={href} className="absolute inset-0 block" tabIndex={-1}>
          <ProductImage src={product.image} slug={product.slug} name={product.name} priority={priority} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
        </Link>
        <LabelSeal slug={product.slug} className="pointer-events-none absolute bottom-2 right-2" />
        <span className="absolute left-2 top-2 flex flex-wrap gap-1">
          {enquiry ? (
            <Badge variant="neutral" label="On request" />
          ) : a.reason === "out_of_stock" ? (
            <Badge variant="neutral" label="Sold out" />
          ) : product.badge ? (
            <Badge variant="neutral" label={product.badge} />
          ) : null}
        </span>
        <span className="absolute right-2 top-2">
          <WishlistButton product={product} size="sm" />
        </span>
      </span>

      <span className="flex flex-1 flex-col gap-2 px-1 pb-1 pt-3">
        <Link href={href} className="rounded-inner focus-visible:outline-2">
          <span className="lk-card-title block min-h-11 text-leaf-950 sm:min-h-0">{product.name}</span>
        </Link>

        {variants.length > 1 ? (
          <span className="flex gap-2" role="radiogroup" aria-label={`Pack size for ${product.name}`}>
            {variants.map((v) => {
              const selected = v.size === size;
              return (
                <button
                  key={v.size}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSize(v.size)}
                  className={`press min-h-12 flex-1 whitespace-nowrap rounded-element border px-2 text-sm font-semibold transition-colors duration-fast motion-reduce:transition-none sm:max-w-24 ${
                    selected ? "border-leaf-700 bg-leaf-700 text-cream" : "border-champagne-500/60 bg-cream text-ink hover:border-leaf-700"
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </span>
        ) : (
          <span className="flex min-h-12 items-center">
            <Text size="sm" color="secondary">
              {variants[0]?.size || product.weight}
            </Text>
          </span>
        )}

        <span className="mt-auto flex flex-col gap-2 pt-1">
          <span className="flex flex-col" aria-live="polite">
            <PriceTag amount={enquiry ? null : a.price || null} compareAt={compareAt} fallback="Price coming soon" size="md" />
            <span className="min-h-5 text-sm tabular-nums text-secondary">{per100 ? `${formatINR(per100)} per 100 g` : ""}</span>
          </span>
          {enquiry ? (
            <WhatsAppButton
              message={`Hi ${BRAND.shortName}, I'd like to know the price of ${product.name}${variants[0]?.size ? ` (${variants[0].size})` : ""}.`}
              label="Enquire"
              variant="secondary"
              isFullWidth
              className="min-h-12"
            />
          ) : a.purchasable ? (
            <Button
              label={addLabel}
              variant="primary"
              width="100%"
              className="min-h-12 !bg-leaf-800 !text-white hover:!bg-leaf-700"
              style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}
              icon={phase === "added" ? <Check size={16} /> : <ShoppingBag size={16} />}
              onClick={onAdd}
            >
              {phase === "idle" ? (
                <>
                  <span className="sm:hidden">Add</span>
                  <span className="hidden sm:inline">Add to cart</span>
                </>
              ) : (
                addLabel
              )}
            </Button>
          ) : (
            <Button label="Notify me" variant="secondary" width="100%" className="min-h-12" icon={<Bell size={16} />} href={`${href}#notify`} as={Link} />
          )}
        </span>
      </span>
    </article>
  );
};

export default ProductCard;
