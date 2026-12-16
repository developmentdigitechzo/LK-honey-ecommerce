"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, X, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { TopCollectionItem } from "@/lib/top-collection-store";

interface TopCollectionSectionProps {
  initialItems: TopCollectionItem[];
}

function getEmbedInfo(url: string) {
  const s = (url || "").trim();
  const yt = s.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
  if (yt) return { type: "youtube" as const, id: yt[1] };

  const ig = s.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (ig) return { type: "instagram" as const, kind: ig[1].toLowerCase() === "reels" ? "reel" : ig[1].toLowerCase(), code: ig[2] };

  const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { type: "vimeo" as const, id: vm[1] };

  return { type: "video" as const };
}

export const TopCollectionSection: React.FC<TopCollectionSectionProps> = ({ initialItems }) => {
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const items = initialItems.filter((it) => it.videoUrl || it.coverImage);

  useEffect(() => {
    if (items.length <= 4 || playingIndex !== null || paused) return;
    const id = window.setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 16;
      if (atEnd) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        const firstCard = el.firstElementChild as HTMLElement | null;
        const step = firstCard ? firstCard.offsetWidth + 20 : 280;
        el.scrollBy({ left: step, behavior: "smooth" });
      }
    }, 3500);
    return () => window.clearInterval(id);
  }, [items.length, playingIndex, paused]);

  if (items.length === 0) return null;

  const scrollByCards = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 16 : 320;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <section className="w-full py-10 sm:py-14 bg-[#fdf7f9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center mb-8 sm:mb-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#7b2d8e] mb-2">
            TOP COLLECTION
          </p>
          <h2 className="text-2xl sm:text-4xl font-serif text-[#2d1238] tracking-tight">
            Watch Our <span className="italic text-[#7b2d8e]">Top Collection</span>
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 mt-2 max-w-xl mx-auto">
            Tap any look to watch the drape, texture &amp; styling in motion.
          </p>
        </div>

        {/* Scrollable Mobile-Sized (9:16) Video Row */}
        <div
          className="relative group/row"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        >
          {items.length > 4 && (
            <>
              <button
                type="button"
                onClick={() => scrollByCards(-1)}
                aria-label="Scroll left"
                className="hidden lg:flex absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#2d1238] shadow-lg border border-stone-200/80 items-center justify-center transition-all hover:scale-105 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollByCards(1)}
                aria-label="Scroll right"
                className="hidden lg:flex absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#2d1238] shadow-lg border border-stone-200/80 items-center justify-center transition-all hover:scale-105 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div
            ref={scrollerRef}
            className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory pb-3 scroll-smooth no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {items.map((item, idx) => {
              const isPlaying = playingIndex === idx && Boolean(item.videoUrl);
              const embed = getEmbedInfo(item.videoUrl);

              return (
                <div
                  key={item.id || idx}
                  className="w-full shrink-0 snap-center flex justify-center sm:block sm:w-[245px] lg:w-[calc((100%-3.75rem)/4)] sm:snap-start"
                >
                  <div className="group relative w-[240px] sm:w-full aspect-[9/16] rounded-[24px] sm:rounded-[26px] overflow-hidden bg-stone-900 border border-stone-200/70 shadow-sm hover:shadow-xl transition-all duration-300">
                  {isPlaying ? (
                    <div className="relative w-full h-full bg-black">
                      {embed.type === "youtube" ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${embed.id}?autoplay=1&rel=0`}
                          title={item.title || `Top collection video ${idx + 1}`}
                          allow="autoplay; encrypted-media; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : embed.type === "instagram" ? (
                        <iframe
                          src={`https://www.instagram.com/${embed.kind}/${embed.code}/embed`}
                          title={item.title || `Top collection reel ${idx + 1}`}
                          scrolling="no"
                          allowFullScreen
                          className="w-full h-full border-0 bg-white"
                        />
                      ) : embed.type === "vimeo" ? (
                        <iframe
                          src={`https://player.vimeo.com/video/${embed.id}?autoplay=1`}
                          title={item.title || `Top collection video ${idx + 1}`}
                          allow="autoplay; fullscreen; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : (
                        <video
                          src={item.videoUrl}
                          controls
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      )}

                      {/* Close / Back to Cover Button */}
                      <button
                        type="button"
                        onClick={() => setPlayingIndex(null)}
                        aria-label="Close video"
                        className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center backdrop-blur-xs transition-transform active:scale-95 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => item.videoUrl && setPlayingIndex(idx)}
                      className="relative w-full h-full text-left cursor-pointer focus:outline-none"
                      aria-label={`Play ${item.title || "collection"} video`}
                    >
                      {/* Cover Image (or video preview / luxury gradient fallback) */}
                      {item.coverImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.coverImage}
                          alt={item.title || "Top Collection"}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : item.videoUrl && embed.type === "video" ? (
                        <video
                          src={item.videoUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#3b1548] via-[#7b2d8e] to-[#2d1238]" />
                      )}

                      {/* Gradient overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                      {/* Centered Play Button */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-white/90 group-hover:bg-[#7b2d8e] text-[#7b2d8e] group-hover:text-white flex items-center justify-center shadow-lg transition-all duration-300 group-hover:scale-110">
                          <Play className="w-4 h-4 sm:w-6 sm:h-6 fill-current ml-0.5" />
                        </span>
                      </div>

                      {/* Bottom Title & Subtitle */}
                      <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-4 flex items-end justify-between gap-1.5 sm:gap-2">
                        <div className="min-w-0">
                          {item.subtitle && (
                            <p className="text-[9px] sm:text-[11px] font-semibold uppercase tracking-wider text-pink-200/90 truncate">
                              {item.subtitle}
                            </p>
                          )}
                          {item.title && (
                            <h3 className="text-xs sm:text-base font-bold text-white leading-snug line-clamp-2">
                              {item.title}
                            </h3>
                          )}
                        </div>

                        {item.ctaLink && (
                          <Link
                            href={item.ctaLink}
                            onClick={(e) => e.stopPropagation()}
                            title="View collection"
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 hover:bg-white text-white hover:text-[#2d1238] flex items-center justify-center backdrop-blur-xs transition-colors shrink-0"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </Link>
                        )}
                      </div>
                    </button>
                  )}
                  </div>
                </div>
              );
            })}
          </div>

          {items.length > 1 && (
            <div className="flex sm:hidden items-center justify-center gap-4 mt-2">
              <button
                type="button"
                onClick={() => scrollByCards(-1)}
                aria-label="Previous look"
                className="w-9 h-9 rounded-full bg-white text-[#2d1238] shadow-sm border border-stone-200 flex items-center justify-center active:scale-95 transition-transform"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByCards(1)}
                aria-label="Next look"
                className="w-9 h-9 rounded-full bg-white text-[#2d1238] shadow-sm border border-stone-200 flex items-center justify-center active:scale-95 transition-transform"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
