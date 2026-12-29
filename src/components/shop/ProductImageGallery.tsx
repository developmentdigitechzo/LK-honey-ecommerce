"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { PackNote } from "./PackNote";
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
    <section className="grid gap-3 sm:grid-cols-[4.5rem_minmax(0,1fr)]" aria-roledescription="carousel" aria-label={`${name} images`}>
      {list.length > 1 && (
        <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col sm:overflow-visible" role="tablist" aria-label="Choose image">
          {list.map((src, i) => (
            <button
              key={`t-${src}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show image ${i + 1}`}
              onClick={() => go(i)}
              className={`relative aspect-square w-16 shrink-0 overflow-hidden rounded-2xl border-2 sm:w-full ${i === index ? "border-leaf-800 shadow-low" : "border-champagne-500/45 opacity-75 hover:opacity-100"}`}
            >
              <ProductImage src={src} slug={slug} name={name} sizes="64px" />
            </button>
          ))}
        </div>
      )}
      <div className={`relative order-1 overflow-hidden rounded-3xl border border-champagne-500/55 bg-cream shadow-low sm:order-2 ${list.length === 1 ? "sm:col-span-2" : ""}`}>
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
            <span className="absolute left-2 top-1/2 hidden -translate-y-1/2 sm:block">
              <IconButton label="Previous image" icon={<ChevronLeft size={18} />} variant="secondary" onClick={() => go(index - 1)} />
            </span>
            <span className="absolute right-2 top-1/2 hidden -translate-y-1/2 sm:block">
              <IconButton label="Next image" icon={<ChevronRight size={18} />} variant="secondary" onClick={() => go(index + 1)} />
            </span>
            <span className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 sm:hidden" aria-hidden>
              {list.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-[width] duration-fast ${i === index ? "w-5 bg-leaf-800" : "w-1.5 bg-leaf-800/30"}`} />
              ))}
            </span>
          </>
        )}
      </div>
      <PackNote images={list} className="sm:col-span-2" />
    </section>
  );
}

export default ProductImageGallery;
