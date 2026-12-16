"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles, ArrowRight, Feather, Gem, CheckCircle2, Star } from "lucide-react";
import { Reveal } from "@/components/zuhi/Motion";

const PILLARS = [
  {
    num: "01",
    icon: Feather,
    title: "Cloud-Soft Breathability",
    desc: "Featherlight modal & airy chiffon weaves that let your skin breathe freely all day without trapped heat.",
    badge: "Air-Flow Fabric",
  },
  {
    num: "02",
    icon: Sparkles,
    title: "Flawless All-Day Drape",
    desc: "Gentle non-slip micro-texture that holds crisp folds and elegant shape from morning to night without constant adjusting.",
    badge: "Zero-Slip Texture",
  },
  {
    num: "03",
    icon: Gem,
    title: "Boutique Quality Finish",
    desc: "Precision baby-hems, rich colour depth, and completely opaque weaves crafted to withstand countless washes.",
    badge: "100% Opaque",
  },
];

const TRUST_POINTS = [
  { label: "10,000+ Hijabis Served", sub: "Loved across India" },
  { label: "100% Handpicked", sub: "Inspected piece-by-piece" },
  { label: "Free Shipping on 10+ Hijabs", sub: "Safe prepaid delivery" },
  { label: "Coimbatore Boutique", sub: "Touch & feel offline" },
];

interface BrandPromiseProps {
  imageSrc?: string;
}

export const BrandPromise: React.FC<BrandPromiseProps> = ({ imageSrc }) => {
  const custom = imageSrc && !imageSrc.startsWith("/images/zuhi/") ? imageSrc : null;
  const displayImage = custom || "/images/zuhi-promise-model.jpg";

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-b from-[#fdf7f9] via-white to-[#fbf2f6] py-14 sm:py-20 lg:py-24 border-y border-[#f3d6e5]/60">
      {/* Soft luxury ambient glows */}
      <div
        aria-hidden
        className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#b1276f]/5 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#7b2d8e]/5 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── 2-Column Split: Left Side Content, Right Side Image ── */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          
          {/* ── Left Column: Editorial Content & 3 Pillars ── */}
          <div className="lg:col-span-7">
            <Reveal>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#b1276f]/10 border border-[#b1276f]/20 text-[#b1276f] text-xs font-bold uppercase tracking-[0.2em] shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#b1276f]" />
                <span>The Zuhi Standard</span>
              </div>

              <h2 className="font-outfit font-extrabold text-3xl sm:text-4xl lg:text-5xl text-[#2d1238] tracking-tight leading-[1.12] mt-3.5">
                Premium Fabrics,{" "}
                <span className="bg-gradient-to-r from-[#7b2d8e] via-[#8d2560] to-[#b1276f] bg-clip-text text-transparent">
                  You Can Trust.
                </span>
              </h2>

              <p className="mt-3.5 text-sm sm:text-base text-stone-600 leading-relaxed font-sans max-w-xl">
                Crafted for comfort, styled with effortless grace. Every Zuhi hijab is handpicked to drape like a dream from morning till night.
              </p>
            </Reveal>

            {/* ── 3 Sleek Luxury Feature Rows ── */}
            <div className="mt-7 sm:mt-8 space-y-3.5">
              {PILLARS.map((p, i) => {
                const Icon = p.icon;
                return (
                  <Reveal key={p.num} delay={i * 90}>
                    <div className="group flex items-start gap-4 p-4 rounded-2xl bg-white border border-[#f2d8e8] hover:border-[#b1276f]/50 hover:shadow-md transition-all duration-300 hover:translate-x-1">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#663a8b] via-[#8d2560] to-[#b1276f] flex items-center justify-center text-white shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                        <Icon className="w-5 h-5 text-[#f7c6dd]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-outfit font-bold text-base sm:text-lg text-[#2d1238] group-hover:text-[#b1276f] transition-colors">
                            {p.title}
                          </h3>
                          <span className="text-[10px] font-bold text-[#b1276f] uppercase tracking-wider bg-[#fdf2f7] px-2 py-0.5 rounded-full border border-[#b1276f]/20 shrink-0">
                            {p.badge}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed font-sans">
                          {p.desc}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>

            {/* ── Action Buttons & Trust ── */}
            <Reveal delay={300}>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-gradient-to-r from-[#b1276f] to-[#7b2d8e] text-white font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  <span>Explore Fabrics</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7b2d8e]">
                  <CheckCircle2 className="w-4 h-4 text-[#b1276f]" />
                  <span>Free shipping on 10+ hijabs</span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* ── Right Column: High-End Boutique Portrait Image ── */}
          <div className="lg:col-span-5 relative mt-8 lg:mt-0">
            <Reveal variant="zoom">
              <div className="relative mx-auto max-w-[360px] sm:max-w-[420px]">
                {/* Soft ambient back-glow */}
                <div
                  aria-hidden
                  className="absolute -inset-4 rounded-[40px] bg-gradient-to-tr from-[#b1276f]/20 via-[#7b2d8e]/15 to-transparent blur-2xl pointer-events-none"
                />

                {/* Portrait Card */}
                <div className="relative w-full aspect-[3/3.8] rounded-[32px] overflow-hidden border-4 border-white bg-white shadow-[0_20px_50px_rgba(45,18,56,0.12)] p-1.5 group">
                  <div className="relative w-full h-full rounded-[26px] overflow-hidden bg-[#fdf2f7]">
                    <Image
                      src={displayImage}
                      alt="Zuhi Hijabs Modest Queen"
                      fill
                      priority
                      className="object-cover object-top group-hover:scale-105 transition-transform duration-700 ease-out"
                      sizes="(max-width: 640px) 340px, 420px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#2d1238]/30 via-transparent to-transparent pointer-events-none" />
                  </div>
                </div>

                {/* Floating Badge 1 (Top-Right): 100% Handpicked */}
                <div className="absolute -right-2 sm:-right-4 top-6 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2 shadow-xl border border-[#f2d8e8] text-[#2d1238] flex items-center gap-2 z-20">
                  <span className="w-7 h-7 rounded-full bg-[#b1276f] flex items-center justify-center text-white text-xs shadow-sm">
                    ✨
                  </span>
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-[#b1276f] tracking-wider leading-none">
                      Collection
                    </span>
                    <span className="block text-xs font-bold text-[#2d1238] mt-0.5">
                      100% Handpicked
                    </span>
                  </div>
                </div>

                {/* Floating Badge 2 (Bottom-Left): 10,000+ Hijabis Served */}
                <div className="absolute -left-2 sm:-left-4 bottom-6 bg-white/95 backdrop-blur-md rounded-2xl px-4 py-2.5 shadow-xl border border-[#f2d8e8] text-[#2d1238] flex items-center gap-2.5 z-20">
                  <div className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center text-amber-500 shadow-sm">
                    <Star className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-[#2d1238] leading-none">
                      10,000+ Hijabis
                    </span>
                    <span className="block text-[10px] text-stone-500 mt-0.5">
                      Served since 2022
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

        </div>

        {/* ── Bottom Reassurance Strip ── */}
        <div className="mt-14 sm:mt-18 rounded-[26px] bg-gradient-to-r from-[#2d1238] via-[#3a1240] to-[#2d1238] text-white p-6 sm:p-7 shadow-xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-white/15">
            {TRUST_POINTS.map((t, idx) => (
              <div key={t.label} className={idx > 1 ? "pt-4 md:pt-0" : ""}>
                <p className="font-outfit font-extrabold text-sm sm:text-base text-[#f7c6dd]">
                  {t.label}
                </p>
                <p className="text-[11px] sm:text-xs text-white/70 mt-0.5">
                  {t.sub}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};
