"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2, Play, X } from "lucide-react";

type MediaKind =
  | { type: "image" }
  | { type: "video" }
  | { type: "youtube"; id: string }
  | { type: "instagram"; kind: string; code: string }
  | { type: "vimeo"; id: string };

function parseMedia(src: string): MediaKind {
  const s = (src || "").trim();
  if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(s)) return { type: "video" };

  const yt = s.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (yt) return { type: "youtube", id: yt[1] };

  const ig = s.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (ig) return { type: "instagram", kind: ig[1].toLowerCase() === "reels" ? "reel" : ig[1].toLowerCase(), code: ig[2] };

  const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { type: "vimeo", id: vm[1] };

  return { type: "image" };
}

const isVideoMedia = (src: string) => parseMedia(src).type !== "image";

function renderVideoEmbed(
  media: MediaKind,
  src: string,
  productName: string,
  inModal = false
) {
  if (media.type === "video") {
    return (
      <div className="relative w-full h-full flex items-center justify-center bg-stone-950 overflow-hidden rounded-2xl">
        <video
          key={src}
          src={src}
          controls
          autoPlay
          playsInline
          className="w-full h-full object-contain"
        />
      </div>
    );
  }
  if (media.type === "youtube") {
    return (
      <iframe
        key={src}
        src={`https://www.youtube.com/embed/${media.id}?autoplay=1&rel=0`}
        title={`${productName} video`}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        className="w-full h-full rounded-2xl border-0 bg-black"
      />
    );
  }
  if (media.type === "instagram") {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center bg-white overflow-hidden rounded-2xl ${
          inModal ? "max-w-[400px] mx-auto" : ""
        }`}
      >
        <iframe
          key={src}
          src={`https://www.instagram.com/${media.kind}/${media.code}/embed`}
          title={`${productName} Instagram Reel`}
          scrolling="no"
          allowFullScreen
          className="w-full h-full border-0 bg-white"
        />
      </div>
    );
  }
  if (media.type === "vimeo") {
    return (
      <iframe
        key={src}
        src={`https://player.vimeo.com/video/${media.id}?autoplay=1`}
        title={`${productName} video`}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        className="w-full h-full rounded-2xl border-0 bg-black"
      />
    );
  }
  return null;
}

interface ProductImageGalleryProps {
  productId?: string;
  images?: string[];
  productName: string;
  isOutOfStock?: boolean;
  organicCert?: string;
  badge?: string;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  productId,
  images: rawImages,
  productName,
  isOutOfStock,
  organicCert,
  badge,
}) => {
  // Filter valid image URLs and ensure at least one fallback image
  const images = (Array.isArray(rawImages) && rawImages.length > 0
    ? rawImages
    : ["/images/zuhi/cat-modal-hijabs.svg"]
  ).filter((src) => typeof src === "string" && src.trim().length > 0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Safely clamp activeIndex if images list changes
  const currentIndex = activeIndex >= images.length ? 0 : activeIndex;

  useEffect(() => {
    if (typeof window === "undefined" || !productId) return;
    window.dispatchEvent(
      new CustomEvent("productGalleryIndex", {
        detail: { productId, index: currentIndex },
      })
    );
  }, [productId, currentIndex]);

  useEffect(() => {
    if (typeof window === "undefined" || !productId) return;
    const onSetIndex = (e: Event) => {
      const detail = (e as CustomEvent<{ productId?: string; index?: number }>).detail;
      if (detail?.productId === productId && typeof detail.index === "number") {
        if (detail.index >= 0 && detail.index < images.length) {
          setActiveIndex(detail.index);
        }
      }
    };
    window.addEventListener("setProductGalleryIndex", onSetIndex);
    return () => window.removeEventListener("setProductGalleryIndex", onSetIndex);
  }, [productId, images.length]);
  const currentImage = images[currentIndex] || "/images/zuhi/cat-modal-hijabs.svg";
  const currentMedia = parseMedia(currentImage);
  const isCurrentVideo = currentMedia.type !== "image";
  const isInstagram = currentMedia.type === "instagram";

  const prevImage = () => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const nextImage = () => {
    setActiveIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  return (
    <div className="flex flex-col items-center w-full">
      {/* ── Outer Wrapper (allows arrows to sit outside the image box) ── */}
      <div className="relative w-full max-w-md px-5 sm:px-0">
        {/* ── Main Image / Video Container ── */}
        <div
          className={`relative w-full rounded-2xl sm:rounded-3xl border border-stone-100/80 flex items-center justify-center overflow-hidden group shadow-2xs transition-all duration-300 ${
            isInstagram
              ? "aspect-[4/5] p-0 bg-white"
              : isCurrentVideo
              ? "aspect-square p-0 bg-stone-950"
              : "aspect-[4/5] p-2 bg-[#fdf8fb]"
          }`}
        >
          {/* Out of stock badge */}
          {isOutOfStock && !isCurrentVideo && (
            <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-600/90 text-white backdrop-blur-xs shadow-sm">
              Out of Stock
            </div>
          )}

          {/* Product Badge (photos only so it doesn't cover video player header) */}
          {!isOutOfStock && badge && !isCurrentVideo && (
            <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#7b2d8e] text-white shadow-xs">
              {badge}
            </div>
          )}

          {/* Main Display Image or Video / Embed */}
          {isCurrentVideo ? (
            renderVideoEmbed(currentMedia, currentImage, productName, false)
          ) : (
            <div className="relative w-full h-full">
              <Image
                src={currentImage}
                alt={`${productName} - photo ${currentIndex + 1}`}
                fill
                priority
                className="object-contain transition-all duration-300 select-none"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
          )}

          {/* Image count indicator if multiple */}
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-900/60 text-white backdrop-blur-xs">
              {currentIndex + 1} / {images.length}
            </div>
          )}
        </div>

        {/* Prev / Next navigation arrows placed OUTSIDE the outer image box */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prevImage();
              }}
              className="absolute left-0 sm:-left-12 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-stone-50 text-stone-700 hover:text-[#7b2d8e] shadow-md border border-stone-200/80 flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                nextImage();
              }}
              className="absolute right-0 sm:-right-12 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-stone-50 text-stone-700 hover:text-[#7b2d8e] shadow-md border border-stone-200/80 flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              aria-label="Next image"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* ── Flipkart / Meesho Style Thumbnails Row Underneath ── */}
      {images.length > 1 && (
        <div className="w-full max-w-md mt-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto pb-2 pt-1 px-1 justify-start [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {images.map((img, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`relative w-16 h-16 sm:w-18 sm:h-18 shrink-0 rounded-xl overflow-hidden bg-white transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "border-2 border-[#7b2d8e] ring-2 ring-[#7b2d8e]/25 shadow-md scale-105 -translate-y-0.5"
                      : "border border-stone-200 hover:border-stone-400 opacity-70 hover:opacity-100"
                  }`}
                  aria-label={isVideoMedia(img) ? `Play video ${idx + 1}` : `View photo ${idx + 1}`}
                >
                  {(() => {
                    const m = parseMedia(img);
                    if (m.type === "video") {
                      return (
                        <div className="relative w-full h-full bg-stone-900 flex items-center justify-center">
                          <video
                            src={img}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover opacity-80"
                          />
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-7 h-7 rounded-full bg-[#7b2d8e]/90 text-white flex items-center justify-center shadow">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </div>
                      );
                    }
                    if (m.type === "youtube") {
                      return (
                        <div className="relative w-full h-full bg-stone-900 flex items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://img.youtube.com/vi/${m.id}/hqdefault.jpg`}
                            alt="YouTube video"
                            className="w-full h-full object-cover opacity-85"
                          />
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          </span>
                        </div>
                      );
                    }
                    if (m.type === "instagram" || m.type === "vimeo") {
                      return (
                        <div
                          className={`relative w-full h-full flex flex-col items-center justify-center text-white ${
                            m.type === "instagram"
                              ? "bg-gradient-to-br from-[#833ab4] via-[#fd1d1d] to-[#fcb045]"
                              : "bg-sky-700"
                          }`}
                        >
                          <Play className="w-5 h-5 fill-current" />
                          <span className="text-[9px] font-bold uppercase mt-0.5">
                            {m.type === "instagram" ? "Reel" : "Video"}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <Image
                        src={img}
                        alt={`${productName} thumbnail ${idx + 1}`}
                        fill
                        className="object-contain p-1"
                        sizes="72px"
                      />
                    );
                  })()}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-1 bg-[#7b2d8e]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Organic Cert Badge */}
      {organicCert && (
        <div className="mt-4 inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200/60 text-xs font-semibold px-3 py-1 rounded-full">
          <span>✨ {organicCert}</span>
        </div>
      )}

      {/* ── Fullscreen Lightbox Modal ── */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] bg-white rounded-2xl p-4 sm:p-6 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition-all z-10 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Main Image or Video */}
            <div className="relative w-full h-[65vh] sm:h-[75vh] flex items-center justify-center">
              {isCurrentVideo ? (
                renderVideoEmbed(currentMedia, currentImage, productName, true)
              ) : (
                <Image
                  src={currentImage}
                  alt={productName}
                  fill
                  className="object-contain"
                  sizes="(max-width: 1024px) 100vw, 80vw"
                />
              )}
            </div>

            {/* Modal Navigation */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white shadow-lg text-stone-800 flex items-center justify-center cursor-pointer"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white shadow-lg text-stone-800 flex items-center justify-center cursor-pointer"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>

                {/* Modal Thumbnails */}
                <div className="flex items-center gap-2 mt-4 overflow-x-auto max-w-full pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === currentIndex
                          ? "border-[#7b2d8e] ring-2 ring-[#7b2d8e]/30"
                          : "border-stone-200 opacity-60 hover:opacity-100"
                      }`}
                    >
                      {isVideoMedia(img) ? (
                        <div className="w-full h-full bg-stone-900 flex items-center justify-center">
                          <Play className="w-4 h-4 text-white fill-current" />
                        </div>
                      ) : (
                        <Image
                          src={img}
                          alt=""
                          fill
                          className="object-contain p-0.5"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
