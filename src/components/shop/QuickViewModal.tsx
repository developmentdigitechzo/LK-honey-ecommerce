"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Button } from "@astryxdesign/core/Button";
import { useCart } from "@/context/CartContext";
import { getAvailability, isEnquiryOnly } from "@/lib/catalog";
import { PriceTag } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { ProductImage } from "./ProductImage";
import { PackSizePicker, defaultPackSize } from "./PackSizePicker";

/** Compact product preview opened through `openQuickView(product)` from CartContext. */
export const QuickViewModal: React.FC = () => {
  const { quickViewProduct: p, closeQuickView, addToCart } = useCart();
  const [size, setSize] = useState("");
  useEffect(() => {
    if (p) setSize(defaultPackSize(p));
  }, [p]);
  if (!p) return null;

  const a = getAvailability(p, size || null);
  const enquiry = isEnquiryOnly(p);
  return (
    <Dialog isOpen onOpenChange={(o) => !o && closeQuickView()} width={520} padding={5}>
      <DialogHeader title={p.name} subtitle={p.category} onOpenChange={(o) => !o && closeQuickView()} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <span className="relative block aspect-square overflow-hidden rounded-element">
          <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="260px" />
        </span>
        <div className="flex flex-col gap-3">
          <PriceTag amount={enquiry ? null : a.price || null} size="lg" fallback="Price coming soon" />
          <PackSizePicker product={p} value={size} onChange={setSize} size="sm" />
          {enquiry ? (
            <WhatsAppButton message={`Hi, I'd like to know the price of ${p.name}.`} label="Ask on WhatsApp" variant="honey" isFullWidth />
          ) : (
            <Button
              label={a.purchasable ? "Add to cart" : a.label}
              variant="honey"
              width="100%"
              icon={<ShoppingBag size={16} />}
              isDisabled={!a.purchasable}
              onClick={(e) => addToCart(p, 1, size, e) && closeQuickView()}
            />
          )}
          <Button label="View details" variant="ghost" href={`/product/${p.slug}`} as={Link} onClick={closeQuickView} icon={<ArrowRight size={16} />} />
        </div>
      </div>
    </Dialog>
  );
};

export default QuickViewModal;
