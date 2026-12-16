"use client";

import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import type { Product } from "@/types";
import { getAvailability } from "@/lib/catalog";

export interface PackSizePickerProps {
  product: Product;
  value: string;
  onChange: (size: string) => void;
  size?: "sm" | "md" | "lg";
  layout?: "hug" | "fill";
}

/** Pack sizes of a product ("500 g" / "1 kg") as an Astryx SegmentedControl. Renders nothing with one or no size. */
export function PackSizePicker({ product, value, onChange, size = "md", layout = "hug" }: PackSizePickerProps) {
  const variants = product.variants || [];
  if (variants.length < 2) return null;
  return (
    <SegmentedControl label={`Pack size for ${product.name}`} value={value} onChange={onChange} size={size} layout={layout}>
      {variants.map((v) => {
        const a = getAvailability(product, v.size);
        return <SegmentedControlItem key={v.size} value={v.size} label={a.reason === "out_of_stock" ? `${v.size} · sold out` : v.size} />;
      })}
    </SegmentedControl>
  );
}

/** The first pack that can be bought, else the first pack. */
export function defaultPackSize(product: Product): string {
  const variants = product.variants || [];
  const buyable = variants.find((v) => getAvailability(product, v.size).purchasable);
  return buyable?.size || variants[0]?.size || product.weight || "";
}
