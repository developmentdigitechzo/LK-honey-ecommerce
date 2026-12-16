"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ProductVisual } from "@/components/brand/ProductVisual";

/* Local catalogue photos (/images/lk/…) are only requested when they exist (see /shop/image-manifest),
   so missing photos never cause 404s. Uploads and remote URLs are tried directly with an onError fallback. */
let manifest: Set<string> | null = null;
let manifestPromise: Promise<Set<string>> | null = null;
function loadManifest(): Promise<Set<string>> {
  if (manifest) return Promise.resolve(manifest);
  if (!manifestPromise) {
    manifestPromise = fetch("/shop/image-manifest")
      .then((r) => (r.ok ? r.json() : { files: [] }))
      .then((d) => (manifest = new Set<string>(Array.isArray(d?.files) ? d.files : [])))
      .catch(() => {
        manifestPromise = null;
        return new Set<string>();
      });
  }
  return manifestPromise;
}
const needsManifest = (src: string) => src.startsWith("/images/");

export interface ProductImageProps {
  src?: string | null;
  slug: string;
  name: string;
  /** next/image sizes hint. */
  sizes?: string;
  priority?: boolean;
  className?: string;
}

/**
 * Square product image that falls back to the illustrated ProductVisual jar when the photo is
 * missing or fails to load, so a broken-image icon is never shown. Fills its (relative) parent.
 */
export function ProductImage({ src, slug, name, sizes = "(max-width: 768px) 50vw, 25vw", priority, className = "" }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = !!src && /^(\/|https?:\/\/)/.test(src);
  const [known, setKnown] = useState<boolean>(() => (valid && needsManifest(src!) ? !!manifest?.has(src!) : valid));

  useEffect(() => {
    setFailed(false);
    if (!valid) return setKnown(false);
    if (!needsManifest(src!)) return setKnown(true);
    let alive = true;
    loadManifest().then((m) => alive && setKnown(m.has(src!)));
    return () => {
      alive = false;
    };
  }, [src, valid]);

  if (!valid || !known || failed) {
    return (
      <span className={`absolute inset-0 flex items-center justify-center bg-honey-tint ${className}`}>
        <span className="block w-[72%]">
          <ProductVisual slug={slug} name={name} />
        </span>
      </span>
    );
  }
  return <Image src={src!} alt={name} fill sizes={sizes} priority={priority} onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
