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
import { PriceTag } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { ProductImage } from "./ProductImage";
import { WishlistButton } from "./WishlistButton";
import { defaultPackSize } from "./PackSizePicker";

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
  const [justAdded, setJustAdded] = useState(false);
  const a = getAvailability(product, size || null);
  const enquiry = isEnquiryOnly(product);
  const variants = product.variants || [];
  const href = `/product/${product.slug}`;
  const compareAt = a.variant?.mrp ?? product.mrp ?? null;

  const onAdd = (e: React.MouseEvent) => {
    if (addToCart(product, 1, size, e)) {
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
    }
  };

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-container border border-border bg-surface shadow-low transition-[transform,box-shadow] duration-fast ease-standard hover:-translate-y-1 hover:shadow-med motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      data-testid="product-card"
    >
      <span className="lk-sheen relative block aspect-square w-full overflow-hidden">
        <Link href={href} className="absolute inset-0 block" aria-label={product.name} tabIndex={-1}>
          <ProductImage src={product.image} slug={product.slug} name={product.name} priority={priority} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
        </Link>
        <span className="absolute left-2 top-2 flex flex-wrap gap-1">
          {enquiry ? (
            <Badge variant="warning" label="Coming soon" />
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

      <span className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link href={href} className="rounded-inner focus-visible:outline-2">
          <span className="block font-serif text-base font-semibold leading-snug text-primary sm:text-lg">{product.name}</span>
        </Link>

        {variants.length > 1 ? (
          <span className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Pack size for ${product.name}`}>
            {variants.map((v) => {
              const selected = v.size === size;
              return (
                <button
                  key={v.size}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSize(v.size)}
                  className={`min-h-8 rounded-full border px-2.5 text-xs font-semibold transition-colors duration-fast ${
                    selected ? "border-ink bg-ink text-cream" : "border-border-control bg-surface text-primary hover:border-ink"
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </span>
        ) : (
          <Text size="sm" color="secondary">
            {variants[0]?.size || product.weight}
          </Text>
        )}

        <span className="mt-auto flex flex-col gap-2 pt-1">
          <span aria-live="polite">
            <PriceTag amount={enquiry ? null : a.price || null} compareAt={compareAt} fallback="Price coming soon" size="md" />
          </span>
          {enquiry ? (
            <WhatsAppButton
              message={`Hi ${BRAND.shortName}, I'd like to know the price of ${product.name}${variants[0]?.size ? ` (${variants[0].size})` : ""}.`}
              label="Enquire"
              variant="secondary"
              size="sm"
              isFullWidth
            />
          ) : a.purchasable ? (
            <Button
              label={justAdded ? "Added" : "Add to cart"}
              variant="honey"
              size="sm"
              width="100%"
              icon={justAdded ? <Check size={16} /> : <ShoppingBag size={16} />}
              onClick={onAdd}
            >
              {justAdded ? "Added" : (
                <>
                  <span className="sm:hidden">Add</span>
                  <span className="hidden sm:inline">Add to cart</span>
                </>
              )}
            </Button>
          ) : (
            <Button label="Notify me" variant="secondary" size="sm" width="100%" icon={<Bell size={16} />} href={`${href}#notify`} as={Link} />
          )}
        </span>
      </span>
    </article>
  );
};

export default ProductCard;
