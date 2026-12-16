"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { Category } from "@/types";

export const ShopByCategory: React.FC<{ initialCategories?: Category[] }> = ({ initialCategories }) => {
  const [liveCategories, setLiveCategories] = useState<Category[]>(
    (initialCategories ?? CATEGORIES).filter((c) => c.status !== "Unpublished")
  );

  useEffect(() => {
    fetch("/api/categories?published=true")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.categories)) {
          setLiveCategories(data.categories.filter((c: Category) => c.status !== "Unpublished"));
        }
      })
      .catch((err) => console.error("Failed to load categories:", err));
  }, []);

  // Double items for seamless infinite marquee scroll
  const marqueeItems = [...liveCategories, ...liveCategories];

  /* "Drape Unveil": fabric falls into each arch when the section enters, gold star line draws,
     the row drifts slightly with scroll. Hidden states only apply after JS marks the section ready. */
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.anim = "ready";
    let active = false;
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      el.style.setProperty("--zc-p", p.toFixed(3));
    };
    const onScroll = () => {
      if (active && !ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        active = e.isIntersecting;
        if (e.isIntersecting) {
          el.dataset.inview = "1";
          update();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  const count = Math.max(1, liveCategories.length);

  return (
    <section
      ref={sectionRef}
      id="categories"
      className="zc-unveil py-12 sm:py-16 relative overflow-hidden bg-gradient-to-b from-[#f9f5fa] via-[#fdfbfd] to-[#f7f2f8] border-y border-[#7b2d8e]/10"
    >
      {/* Subtle brand ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[250px] bg-gradient-to-b from-[#c2287a]/8 via-[#7b2d8e]/5 to-transparent blur-3xl pointer-events-none" />

      {/* ── Section Header (Centered) ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center mb-7 sm:mb-9">
        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.25em] text-[#a3266a]">
          Shop by Category
        </p>
        <h2 className="font-serif text-[30px] sm:text-4xl lg:text-[44px] font-bold text-[#45112f] tracking-tight mt-2 leading-tight">
          Find Your <span className="italic text-[#a3266a]">Perfect Hijab</span>
        </h2>
        <p className="mt-2.5 text-xs sm:text-sm text-stone-600 font-sans max-w-lg mx-auto leading-relaxed">
          Malaysian chiffon, shimmer organza, satin, Turkish cotton, stonework and luxury – handpicked collections for every moment.
        </p>
        {/* gold lines with signature flower in the center */}
        <div className="flex items-center justify-center gap-3 mt-3.5">
          <div className="h-[1.5px] w-16 sm:w-20 bg-gradient-to-r from-transparent to-[#c9a46a]" />
          <div className="relative w-6 h-6 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/leaf-cursor.png"
              alt=""
              width={22}
              height={22}
              className="w-[22px] h-[22px] object-contain select-none drop-shadow-[0_2px_8px_rgba(177,39,111,0.35)]"
            />
          </div>
          <div className="h-[1.5px] w-16 sm:w-20 bg-gradient-to-l from-transparent to-[#c9a46a]" />
        </div>
      </div>

      {/* ── Auto-Scrolling Marquee Track ── */}
      <div className="relative z-10 overflow-hidden">
        {/* Soft edge gradient fades */}
        <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-20 z-20 pointer-events-none bg-gradient-to-r from-[#f9f5fa] to-transparent" />
        <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-20 z-20 pointer-events-none bg-gradient-to-l from-[#f7f2f8] to-transparent" />

        {/* Marquee Track: auto-scrolls continuously, pauses on hover */}
        <div className="zc-drift">
        <div className="marquee-track pt-3 pb-6">
          {marqueeItems.map((category, idx) => (
            <Link
              key={`${category.id}-${idx}`}
              href={`/category/${category.slug}`}
              className="zc-card group flex flex-col items-center shrink-0 w-[130px] sm:w-[150px] lg:w-[165px] select-none"
              style={{ ["--i" as any]: idx % count }}
            >
              {/* ── Arch Shape Frame with Theme Border & Perfect Fit ── */}
              <div className="relative w-full aspect-square rounded-[22px] overflow-hidden border border-[#ecd3de] bg-[#fdf8fc] shadow-[0_6px_18px_-8px_rgba(108,29,74,0.18)] group-hover:shadow-[0_16px_30px_-10px_rgba(108,29,74,0.32)] group-hover:border-[#d9a3b8] transition-all duration-300 group-hover:-translate-y-1.5">
                <div className="zc-fabric absolute inset-0">
                  <Image
                    src={category.image}
                    alt={category.name}
                    fill
                    className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    sizes="165px"
                  />
                </div>
                {/* gold arch trace */}
                <svg className="zc-trace absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <rect pathLength={1} x="1.5" y="1.5" width="97" height="97" rx="17" />
                </svg>

                {/* Subtle hover gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#7b2d8e]/15 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
              </div>

              {/* ── Category Label with Arrow ── */}
              <div className="mt-2.5 sm:mt-3 text-center px-1">
                <span className="inline-flex items-center justify-center gap-1 font-outfit text-xs sm:text-[13px] font-bold text-[#2d1238] group-hover:text-[#7b2d8e] transition-colors leading-snug">
                  <span className="truncate max-w-[130px] sm:max-w-[150px]">{category.name}</span>
                  <span className="text-xs font-bold text-[#7b2d8e] transition-transform duration-300 group-hover:translate-x-1 shrink-0">
                    →
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
        </div>
      </div>

      {/* ── Prominent Button: Explore All Categories ── */}
      <div className="mt-7 sm:mt-9 text-center relative z-20">
        <Link
          href="/category"
          className="group inline-flex items-center gap-2 px-7 py-3 rounded-full border-2 border-[#6c1d4a] bg-white/85 text-[#6c1d4a] text-sm font-bold shadow-[0_6px_16px_-8px_rgba(108,29,74,0.35)] hover:bg-[#6c1d4a] hover:text-white hover:-translate-y-0.5 transition-all duration-300"
        >
          <span>Shop All Categories</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
};
