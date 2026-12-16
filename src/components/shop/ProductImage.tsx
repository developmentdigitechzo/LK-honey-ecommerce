"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { isRemoteImage } from "@/lib/image-src";
import { ProductVisual } from "@/components/brand/ProductVisual";

export interface ProductImageProps {
  src?: string | null;
  slug: string;
  name: string;
  /** next/image sizes hint. */
  sizes?: string;
  priority?: boolean;
  className?: string;
  /**
   * Show a visible "Illustration" tag when the drawn jar is shown instead of a real photo.
   * Leave on for cards, the product page and the gallery; turn off for tiny thumbnails (cart, search, checkout).
   */
  showIllustrationLabel?: boolean;
}

/**
 * Square product image that falls back to the illustrated ProductVisual jar when there is no photo or it fails to
 * load, so a broken-image icon is never shown. Fills its (relative) parent.
 *
 * Whether a local photo exists is decided on the SERVER (see src/lib/product-images.ts, applied by the catalogue
 * pages and GET /api/products): callers receive an empty `src` for a missing photo, so the first HTML already has the
 * right picture, with no client manifest request and no swap. The onError path only covers remote/uploaded URLs
 * that break later.
 *
 * The drawn jar and the bundled generated artwork are illustrations, never photos of the real LK pack, and say so on screen.
 */
export function ProductImage({ src, slug, name, sizes = "(max-width: 768px) 50vw, 25vw", priority, className = "", showIllustrationLabel = true }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = !!src && /^(\/(?!\/)|https?:\/\/)/.test(src);

  useEffect(() => setFailed(false), [src]);

  // An <img> that already failed before React hydrated never fires onError: check it once it mounts.
  const imgRef = useCallback((el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);

  if (!valid || failed) {
    return (
      <span className={`absolute inset-0 flex items-center justify-center bg-honey-tint ${className}`}>
        <span className="block w-[72%]">
          <ProductVisual slug={slug} name={name} />
        </span>
        {showIllustrationLabel && (
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-surface/85 px-2 py-0.5 text-xs font-medium text-secondary backdrop-blur-sm">
            Illustration
          </span>
        )}
      </span>
    );
  }
  // Generated artwork shipped with the app (not a photo of the real pack) is tagged until real photography replaces it.
  const generated = showIllustrationLabel && src!.startsWith("/images/lk/products/");
  return (
    <>
      <Image ref={imgRef} src={src!} unoptimized={isRemoteImage(src)} alt={name} fill sizes={sizes} priority={priority} onError={() => setFailed(true)} className={`object-cover ${className}`} />
      {generated && (
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-surface/85 px-2 py-0.5 text-xs font-medium text-secondary backdrop-blur-sm">
          Illustrative image
        </span>
      )}
    </>
  );
}
