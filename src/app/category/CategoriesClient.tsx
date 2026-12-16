"use client";

import React, { useRef, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Leaf,
  Briefcase,
  GraduationCap,
  Gift,
  Coffee,
  Cookie,
  UtensilsCrossed,
  Users,
  Home,
  FlaskConical,
  Zap,
  Sprout,
  Flame,
  Sparkles,
  Heart,
  Sun,
  Package,
} from "lucide-react";
import { ALL_DISPLAY_CATEGORIES } from "@/data/categories";
import { Category } from "@/types";
import { EverydayNeedsData, EverydayNeedItem } from "@/lib/everyday-needs-store";

const ICON_MAP: Record<string, React.ElementType> = {
  coffee: Coffee,
  cookie: Cookie,
  cooking: UtensilsCrossed,
  utensils: UtensilsCrossed,
  family: Users,
  users: Users,
  home: Home,
  leaf: Leaf,
  briefcase: Briefcase,
  "graduation-cap": GraduationCap,
  gift: Gift,
  flame: Flame,
  sparkles: Sparkles,
  sprout: Sprout,
  heart: Heart,
  sun: Sun,
  package: Package,
};

/* ──────────────────────────────────────────────
   Animate on scroll hook
────────────────────────────────────────────── */
function useInView(threshold = 0.08) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/* ──────────────────────────────────────────────
   Lifestyle / needs data
────────────────────────────────────────────── */
const LIFESTYLE_NEEDS = [
  {
    title: "Everyday & Office",
    image: "/images/occasions/occasion_everyday_office.png",
    icon: Coffee,
    href: "/category/cotton-collection",
  },
  {
    title: "College Days",
    image: "/images/occasions/occasion_college_days.png",
    icon: Cookie,
    href: "/category/cotton-collection",
  },
  {
    title: "Weddings & Functions",
    image: "/images/occasions/occasion_weddings_functions.png",
    icon: UtensilsCrossed,
    href: "/category/satin-collection",
  },
  {
    title: "Eid & Occasions",
    image: "/images/occasions/occasion_eid_occasions.png",
    icon: Home,
    href: "/category/luxury-collection",
  },
  {
    title: "Travel & Weekends",
    image: "/images/occasions/occasion_extra_sage.png",
    icon: Users,
    href: "/category/chiffon-collection",
  },
];

/* ──────────────────────────────────────────────
   Category Card — matching reference exactly
────────────────────────────────────────────── */
const CategoryCard: React.FC<{
  slug: string;
  name: string;
  image: string;
  itemCount: number;
  delay?: number;
  inView: boolean;
}> = ({ slug, name, image, itemCount, delay = 0, inView }) => (
  <Link
    href={`/category/${slug}`}
    className="group relative rounded-2xl overflow-hidden bg-white border border-[#e6dee8] hover:border-[#7b2d8e]/40 shadow-sm hover:shadow-[0_12px_32px_rgba(123,45,142,0.16)] transition-all duration-400 hover:-translate-y-1.5 block"
    style={{
      opacity: inView ? 1 : 0,
      transform: inView ? "translateY(0)" : "translateY(24px)",
      transition: `opacity 0.5s ease ${delay}ms, transform 0.5s ease ${delay}ms, box-shadow 0.3s ease, border-color 0.3s ease`,
    }}
  >
    {/* Image: portrait frame (same ratio as the category photos) so the whole picture shows, no cropping */}
    <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#f4eef5]">
      <Image
        src={image}
        alt={name}
        fill
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
      />
      {/* Shine sweep on hover */}
      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 pointer-events-none z-10" />
    </div>

    {/* Bottom Label Bar — dark green */}
    <div className="px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between bg-[#330e3c] group-hover:bg-[#7b2d8e] transition-colors duration-300">
      <div className="flex items-center gap-2 min-w-0">
        <Leaf className="w-3.5 h-3.5 text-[#c2287a] shrink-0" />
        <div className="min-w-0">
          <p className="text-white text-[11px] sm:text-xs font-bold leading-tight truncate">
            {name}
          </p>
          <p className="text-[#c2287a] text-[9px] sm:text-[10px] font-medium">
            {itemCount} {itemCount === 1 ? "Product" : "Products"}
          </p>
        </div>
      </div>
      <div className="w-6 h-6 rounded-full bg-white/15 group-hover:bg-white/30 flex items-center justify-center shrink-0 transition-all ml-1">
        <ArrowRight className="w-3 h-3 text-white transition-transform group-hover:translate-x-0.5" />
      </div>
    </div>
  </Link>
);

export const CategoriesClient: React.FC<{
  initialCategories?: Category[];
  initialEverydayNeeds?: EverydayNeedsData;
  siteImages?: Record<string, string>;
}> = ({ initialCategories, initialEverydayNeeds, siteImages }) => {
  const headerBannerImg = siteImages?.category_banner || "/images/banners/banner_categories.png";
  const bottomBannerImg = siteImages?.category_bottom_banner || "/images/banners/banner_categories.png";
  const lifestyleSection = useInView();
  const categoriesSection = useInView();
  const familySection = useInView();

  const [liveCategories, setLiveCategories] = useState<Category[]>(
    (initialCategories ?? ALL_DISPLAY_CATEGORIES).filter((c) => c.status !== "Unpublished")
  );

  const [everydayNeeds, setEverydayNeeds] = useState<EverydayNeedsData>(
    initialEverydayNeeds || {
      sectionHeading: "Shop by Your Everyday Needs",
      sectionSubtitle: "Find the perfect hijab for every moment of your day.",
      items: [],
    }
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

    fetch(`/api/everyday-needs?t=${Date.now()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setEverydayNeeds(data.data);
        }
      })
      .catch((err) => console.error("Failed to load everyday needs:", err));
  }, []);

  // Only published categories — unpublished stay in CRM only
  const displayCategories = liveCategories;

  return (
    <div className="w-full bg-[#fdf8fa]">
      {/* ═══════════════════════════════════════════
          1. HERO BANNER — Single Static Banner
         ═══════════════════════════════════════════ */}
      <section className="relative w-full overflow-hidden bg-[#2d1238] border-b border-[#e8e4d8]">
        <div className="relative w-full min-h-[380px] sm:min-h-[440px] lg:h-[480px] flex items-center py-14 sm:py-20 lg:py-24">
          
          {/* Static Single Banner Image */}
          <div className="absolute inset-0 z-0">
            <Image
              src={siteImages?.category_banner || headerBannerImg}
              alt="Zuhi Hijabs Collections"
              fill
              priority
              className="object-cover object-right-top"
              sizes="100vw"
            />
          </div>

          {/* Left-focused gradient overlay for crystal-clear readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#2d1238]/90 via-[#2d1238]/50 to-transparent z-[5] pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2d1238]/70 via-transparent to-transparent z-[5] pointer-events-none" />

          {/* Left-aligned Content Container */}
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="max-w-xl lg:max-w-2xl flex flex-col items-start text-left space-y-3.5 sm:space-y-4">
              
              {/* Tag Pill */}
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f7b8d8] text-xs font-bold uppercase tracking-[0.2em] shadow-sm">
                <Leaf className="w-3.5 h-3.5 text-[#f7b8d8]" />
                Our Collections
              </span>

              {/* Headline */}
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[46px] font-bold text-white tracking-tight leading-[1.15] drop-shadow-lg">
                <span>Modest, Elegant </span>
                <span className="text-[#fcd34d] drop-shadow-[0_2px_12px_rgba(252,211,77,0.35)]">&amp; Unique</span>
              </h1>

              {/* Subtitle */}
              <p className="text-xs sm:text-sm md:text-base text-stone-200 leading-relaxed font-normal drop-shadow-md max-w-lg">
                Explore our premium hijab collections — curated fabrics, trending shades and gift-ready sets.
              </p>

              {/* CTA Button: View All Categories */}
              <div className="pt-2">
                <a
                  href="#browse-categories"
                  className="inline-flex items-center gap-2.5 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#7b2d8e] hover:bg-[#8a3a9e] active:scale-95 text-white font-semibold text-xs sm:text-sm transition-all shadow-lg hover:shadow-xl cursor-pointer group"
                >
                  <span>View All Categories</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </a>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          2. SHOP BY EVERYDAY NEEDS — 5 lifestyle cards (Explore All removed)
         ═══════════════════════════════════════════ */}
      <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 bg-white border-b border-[#ece7dc]">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Leaf className="w-4 h-4 text-[#7b2d8e]" />
                <h2 className="font-serif text-xl sm:text-2xl lg:text-[28px] font-bold text-[#2d1238] tracking-tight">
                  {everydayNeeds.sectionHeading}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-stone-500 pl-6">
                {everydayNeeds.sectionSubtitle}
              </p>
            </div>
          </div>

          {/* Dynamic Everyday Needs / Curated Cards Row */}
          <div
            ref={lifestyleSection.ref}
            className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
          >
            {everydayNeeds.items.map((need, i) => {
              const Icon = ICON_MAP[need.iconName] || Leaf;
              return (
                <Link
                  key={need.id || need.title}
                  href={
                    Array.isArray(need.productIds) && need.productIds.length > 0
                      ? `/occasion/${need.id}`
                      : need.href || "/shop"
                  }
                  className="group flex flex-col rounded-2xl overflow-hidden border border-[#e6dee8] hover:border-[#7b2d8e]/40 shadow-sm hover:shadow-[0_8px_24px_rgba(123,45,142,0.12)] transition-all duration-300 hover:-translate-y-1 bg-white"
                  style={{
                    opacity: lifestyleSection.inView ? 1 : 0,
                    transform: lifestyleSection.inView
                      ? "translateY(0)"
                      : "translateY(20px)",
                    transition: `opacity 0.45s ease ${i * 70}ms, transform 0.45s ease ${i * 70}ms, box-shadow 0.3s`,
                  }}
                >
                  {/* Image */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f4eef5]">
                    <Image
                      src={need.image}
                      alt={need.title}
                      fill
                      className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    />
                  </div>

                  {/* Label */}
                  <div className="px-3 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] flex items-center justify-center shrink-0 group-hover:bg-[#7b2d8e] group-hover:text-white transition-all duration-300">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] sm:text-xs font-bold text-[#2d1238] group-hover:text-[#7b2d8e] transition-colors leading-tight line-clamp-2 block">
                          {need.title}
                        </span>
                        {need.subtitle && (
                          <span className="text-[10px] text-stone-400 font-normal line-clamp-1 block">
                            {need.subtitle}
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-3 h-3 text-stone-400 group-hover:text-[#7b2d8e] transition-all group-hover:translate-x-0.5 shrink-0" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          3. BROWSE OUR CATEGORIES — 3 rows × 4
         ═══════════════════════════════════════════ */}
      <section id="browse-categories" className="scroll-mt-6 py-10 sm:py-14 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#f4eef6] via-[#f9f5fa] to-[#fdf8fa]">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Leaf className="w-4 h-4 text-[#7b2d8e]" />
                <h2 className="font-serif text-xl sm:text-2xl lg:text-[28px] font-bold text-[#2d1238] tracking-tight">
                  Browse Our Categories
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-stone-500 pl-6">
                Discover premium hijabs for every mood and moment.
              </p>
            </div>
            <a
              href="#browse-categories"
              className="self-start sm:self-end inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] border-b border-[#7b2d8e]/30 hover:border-[#7b2d8e] pb-0.5 transition-all group whitespace-nowrap"
            >
              View All Categories ({displayCategories.length})
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </a>
          </div>

          {/* 3-row grid (4 × 3 = 12 categories) */}
          <div
            ref={categoriesSection.ref}
            className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5"
          >
            {displayCategories.map((cat, i) => (
              <CategoryCard
                key={cat.id}
                slug={cat.slug}
                name={cat.name}
                image={cat.image}
                itemCount={cat.itemCount}
                delay={i * 50}
                inView={categoriesSection.inView}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          4. GOODNESS FOR EVERY GENERATION — Compact Family Banner
         ═══════════════════════════════════════════ */}
      <section className="py-6 sm:py-8 px-4 sm:px-6 lg:px-8 bg-white border-t border-[#ece7dc]">
        <div className="max-w-7xl mx-auto">
          <div
            ref={familySection.ref}
            className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#faf7f0] via-[#f5efe5] to-[#f2eaf4] border border-[#decfe2] shadow-[0_10px_30px_rgba(123,45,142,0.06)]"
            style={{
              opacity: familySection.inView ? 1 : 0,
              transform: familySection.inView
                ? "translateY(0)"
                : "translateY(24px)",
              transition: "opacity 0.65s ease, transform 0.65s ease",
            }}
          >
            {/* Left Text — Sleek & Compact (Appears 1st on mobile, left on desktop) */}
            <div className="order-1 lg:order-1 lg:col-span-6 p-5 sm:p-7 lg:p-8 xl:p-9 flex flex-col justify-center space-y-2.5 sm:space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] border border-[#7b2d8e]/20 w-fit">
                <Leaf className="w-3 h-3" />
                Why Choose Zuhi Hijabs?
              </span>
              
              <h2 className="font-serif text-xl sm:text-2xl lg:text-[30px] font-bold text-[#2d1238] tracking-tight leading-[1.15]">
                A Drape for Every Occasion
              </h2>
              
              <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed max-w-md line-clamp-2">
                From everyday comfort to festive glamour, Zuhi hijabs bring confidence and grace to every look.
              </p>

              {/* 4 Benefit Badges — Compact */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 pt-1">
                {[
                  { icon: Leaf, label: "Breathable Fabrics" },
                  { icon: FlaskConical, label: "Neatly Finished Edges" },
                  { icon: Zap, label: "All-Day Comfort" },
                  { icon: Sprout, label: "Sustainably Sourced" },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 p-1.5 sm:p-2 rounded-lg bg-white/85 backdrop-blur-sm border border-stone-200/70 shadow-2xs hover:border-[#7b2d8e]/40 hover:bg-white transition-all"
                  >
                    <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#7b2d8e]/10 text-[#7b2d8e] flex items-center justify-center shrink-0">
                      <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#7b2d8e]" />
                    </div>
                    <span className="text-[11px] sm:text-xs font-bold text-stone-800 leading-tight line-clamp-2 break-words">
                      {label}
                    </span>
                  </div>
                ))}
              </div>

              {/* CTA Button */}
              <div className="pt-1">
                <Link
                  href="/about"
                  className="inline-flex items-center justify-center min-h-[44px] gap-2 px-5 py-2.5 rounded-full bg-[#7b2d8e] hover:bg-[#8a3a9e] text-white font-semibold text-xs sm:text-[13px] transition-all shadow-[0_4px_14px_rgba(123,45,142,0.22)] hover:shadow-[0_6px_18px_rgba(123,45,142,0.3)] group active:scale-95"
                >
                  <span>Explore Our Lifestyle</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>

            {/* Right Image — Appears 2nd (below content) on mobile, right on desktop */}
            <div className="order-2 lg:order-2 lg:col-span-6 relative w-full min-w-0 max-w-full h-[220px] sm:h-[260px] lg:h-full lg:min-h-[300px] overflow-hidden group">
              <Image
                src={bottomBannerImg}
                alt="Zuhi Hijabs styles for every occasion"
                fill
                className="object-cover object-right-top group-hover:scale-105 transition-transform duration-700 ease-out"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
              
              {/* Subtle edge blend on desktop */}
              <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#f5efe5]/30 to-transparent hidden lg:block pointer-events-none" />

              {/* Floating Glassmorphic Badge — Fully visible without text cutoff */}
              <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 max-w-[220px] sm:max-w-none bg-white/95 backdrop-blur-md rounded-xl sm:rounded-2xl px-3 py-2 sm:px-3.5 sm:py-3 shadow-[0_8px_24px_rgba(0,0,0,0.12)] border border-white/90 text-right shrink-0">
                <div className="flex items-center justify-end gap-1.5 text-[#7b2d8e] mb-0.5">
                  <Leaf className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#7b2d8e] shrink-0" />
                  <span className="text-[8px] sm:text-[9.5px] font-bold uppercase tracking-wider text-[#7b2d8e] whitespace-nowrap">Certified Pure</span>
                </div>
                <p className="text-[9.5px] sm:text-xs font-bold text-stone-900 leading-tight whitespace-nowrap">
                  Modest Choices
                </p>
                <p className="text-[9.5px] sm:text-xs font-bold text-stone-900 leading-tight whitespace-nowrap">
                  for a Brighter Tomorrow
                </p>
                <p className="text-[8px] sm:text-[10px] text-[#7b2d8e] font-semibold mt-0.5 leading-tight whitespace-nowrap">
                  Loved by 10,000+ Families ♡
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
