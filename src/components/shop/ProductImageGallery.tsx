"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { ProductImage } from "./ProductImage";

export interface ProductImageGalleryProps {
  images: string[];
  slug: string;
  name: string;
  /** Show this image first (e.g. the selected pack's imageIndex). */
  activeIndex?: number;
}

/**
 * Product gallery: swipeable snap rail on touch, arrow + thumbnail navigation, and a hover zoom
 * that follows the pointer on desktop (transform only, off under reduced motion). Missing or broken
 * photos fall back to the illustrated jar, so the gallery always shows something.
 */
export function ProductImageGallery({ images, slug, name, activeIndex = 0 }: ProductImageGalleryProps) {
  const list = images.filter(Boolean).length ? Array.from(new Set(images.filter(Boolean))) : [""];
  const [index, setIndex] = useState(Math.min(activeIndex, list.length - 1));
  const railRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  const go = useCallback(
    (i: number) => {
      const next = (i + list.length) % list.length;
      setIndex(next);
      const rail = railRef.current;
      if (rail) rail.scrollTo({ left: next * rail.clientWidth, behavior: "smooth" });
    },
    [list.length]
  );

  useEffect(() => {
    if (activeIndex >= 0 && activeIndex < list.length) go(activeIndex);
  }, [activeIndex, list.length, go]);

  const onScroll = () => {
    const rail = railRef.current;
    if (!rail || !rail.clientWidth) return;
    const i = Math.round(rail.scrollLeft / rail.clientWidth);
    if (i !== index) setIndex(i);
  };

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <section className="flex flex-col gap-3" aria-roledescription="carousel" aria-label={`${name} images`}>
      <div className="relative rounded-3xl border border-white/80 bg-cream/85 p-2 shadow-med backdrop-blur-sm sm:p-3">
        <div className="flex items-center gap-3">
          {list.length > 1 && (
            <div className="hidden w-16 shrink-0 flex-col gap-2 sm:flex" role="tablist" aria-label="Choose image">
              {list.map((src, i) => (
                <button
                  key={`t-${src}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Show image ${i + 1}`}
                  onClick={() => go(i)}
                  className={`relative aspect-square w-full overflow-hidden rounded-xl border-2 bg-honey-tint ${
                    i === index ? "border-leaf-700 shadow-low" : "border-champagne-500/50 opacity-75 hover:opacity-100"
                  }`}
                >
                  <ProductImage src={src} slug={slug} name={name} sizes="64px" showIllustrationLabel={false} />
                </button>
              ))}
            </div>
          )}

          <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-honey-tint">
            <div
              ref={railRef}
              onScroll={onScroll}
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              tabIndex={0}
              aria-label="Swipe to see more images"
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") go(index + 1);
                if (e.key === "ArrowLeft") go(index - 1);
              }}
            >
              {list.map((src, i) => (
                <figure
                  key={`${src}-${i}`}
                  className="relative aspect-square w-full shrink-0 snap-center overflow-hidden"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${list.length}`}
                  onPointerMove={onMove}
                  onPointerLeave={() => setZoom(null)}
                >
                  <span
                    className="absolute inset-0 block transition-transform duration-fast ease-standard motion-reduce:!transform-none"
                    style={zoom && i === index && src ? { transform: "scale(1.8)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                  >
                    <ProductImage src={src} slug={slug} name={name} priority={i === 0} sizes="(max-width: 1024px) 100vw, 50vw" />
                  </span>
                </figure>
              ))}
            </div>
            {list.length > 1 && (
              <>
                <span className="absolute right-3 top-3 hidden gap-1 sm:flex">
                  <IconButton label="Previous image" icon={<ChevronLeft size={18} />} variant="secondary" onClick={() => go(index - 1)} />
                  <IconButton label="Next image" icon={<ChevronRight size={18} />} variant="secondary" onClick={() => go(index + 1)} />
                </span>
                <span className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 sm:hidden" aria-hidden>
                  {list.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-[width] duration-fast ${i === index ? "w-5 bg-leaf-800" : "w-1.5 bg-ink/30"}`} />
                  ))}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProductImageGallery;
