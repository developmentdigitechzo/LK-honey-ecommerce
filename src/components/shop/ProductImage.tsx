"use client";

import { useState } from "react";
import Image from "next/image";
import { ProductVisual } from "@/components/brand/ProductVisual";

export interface ProductImageProps {
  src?: string | null;
  slug: string;
  name: string;
  /** next/image sizes hint. */
  sizes?: string;
  priority?: boolean;
  className?: string;
  /** Zoom-on-hover for desktop galleries (transform only). */
  isZoomable?: boolean;
}

/**
 * Square product image that falls back to the illustrated ProductVisual jar when the photo is
 * missing or fails to load, so a broken-image icon is never shown. Fills its (relative) parent.
 */
export function ProductImage({ src, slug, name, sizes = "(max-width: 768px) 50vw, 25vw", priority, className = "", isZoomable }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const usable = !!src && !failed && /^(\/|https?:\/\/)/.test(src);

  if (!usable) {
    return (
      <span className={`absolute inset-0 flex items-center justify-center bg-honey-tint ${className}`}>
        <span className="block w-[72%]">
          <ProductVisual slug={slug} name={name} />
        </span>
      </span>
    );
  }
  return (
    <Image
      src={src!}
      alt={name}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => setFailed(true)}
      className={`object-cover ${isZoomable ? "transition-transform duration-medium ease-standard motion-reduce:transition-none" : ""} ${className}`}
    />
  );
}
