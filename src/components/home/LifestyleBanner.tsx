"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sun, Moon, Sparkles, Gift } from "lucide-react";
import { Reveal } from "@/components/zuhi/Motion";

const BENEFITS = [
  {
    icon: Sun,
    title: "Everyday",
    subtitle: "Office & College",
  },
  {
    icon: Sparkles,
    title: "Weddings",
    subtitle: "& Functions",
  },
  {
    icon: Moon,
    title: "Eid",
    subtitle: "& Festive Nights",
  },
  {
    icon: Gift,
    title: "Gifting",
    subtitle: "For Loved Ones",
  },
];

interface LifestyleBannerProps {
  imageSrc?: string;
}

export const LifestyleBanner: React.FC<LifestyleBannerProps> = ({ imageSrc }) => {
  const bgImage = (imageSrc && !imageSrc.endsWith(".svg"))
    ? imageSrc
    : "/images/lifestyle-banner-bg.jpg";

  return (
    <section className="relative w-full overflow-hidden min-h-[480px] sm:min-h-[540px] lg:min-h-[580px] flex items-center border-t border-[#e8e0ea]">
      {/* ── Full-Bleed User Uploaded Lifestyle Background Image ── */}
      <div className="absolute inset-0 z-0">
        <Image
          src={bgImage}
          alt="Zuhi Hijabs styles for every occasion"
          fill
          priority
          className="object-cover object-right-top"
          sizes="100vw"
        />
        {/* Soft luxury frosted fade on left for crystal-clear text readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-transparent lg:w-[65%]" />
        {/* Mobile overlay for small screen legibility */}
        <div className="absolute inset-0 bg-white/70 lg:hidden" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">

          {/* ── Left Column: Editorial Occasion Copy & Interactive Chips ── */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <Reveal>
              {/* Eyebrow Pill Tag */}
              <div className="inline-flex items-center gap-2 mb-4 px-3.5 py-1 rounded-full bg-[#7b2d8e]/10 border border-[#7b2d8e]/20 text-[#7b2d8e] text-[11px] font-bold uppercase tracking-[0.2em] shadow-xs self-start">
                <Sparkles className="w-3.5 h-3.5 text-[#b1276f]" />
                <span>Every Mood • Every Moment</span>
              </div>

              {/* Heading */}
              <div className="relative pl-5 mb-4">
                <span className="absolute left-0 top-1 bottom-1 w-1.5 rounded-full bg-gradient-to-b from-[#7b2d8e] to-[#c2287a]" />
                <h2 className="font-outfit font-extrabold text-3xl sm:text-4xl lg:text-5xl text-[#2d1238] tracking-tight leading-[1.12]">
                  A Hijab for <br className="hidden sm:inline" />
                  <span className="bg-gradient-to-r from-[#7b2d8e] via-[#8d2560] to-[#b1276f] bg-clip-text text-transparent">
                    Every Occasion
                  </span>
                </h2>
              </div>

              {/* Description */}
              <p className="text-sm sm:text-base text-stone-700 leading-relaxed max-w-lg mb-6 pl-1 font-sans">
                From busy weekday mornings to wedding evenings and Eid celebrations, Zuhi hijabs bring{" "}
                <span className="font-semibold text-[#7b2d8e]">comfort, confidence</span> and a little sparkle to every look.
              </p>

              {/* CTA Button */}
              <div className="mb-8 pl-1">
                <Link
                  href="/shop"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3 min-h-[44px] rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-bold text-sm tracking-wide transition-all duration-200 shadow-[0_4px_16px_rgba(123,45,142,0.35)] hover:shadow-[0_8px_24px_rgba(123,45,142,0.45)] hover:-translate-y-0.5 active:scale-95 group"
                >
                  <span>Find Your Style</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </Reveal>

            {/* 4 Benefit Cards with Luxury Glassmorphism & Animated Icons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 max-w-xl">
              {BENEFITS.map((item, index) => {
                const IconComponent = item.icon;
                const ringSpinClass = index % 2 === 0 ? "animate-[spin_7s_linear_infinite]" : "animate-[spin_9s_linear_infinite_reverse]";
                
                // Specific custom continuous icon animation
                const getIconAnim = (title: string) => {
                  switch (title) {
                    case "Everyday":
                      return "animate-[spin_9s_linear_infinite] group-hover:[animation-duration:2s]";
                    case "Weddings":
                      return "animate-pulse group-hover:scale-125 transition-transform";
                    case "Eid":
                      return "animate-bounce [animation-duration:2.6s] group-hover:[animation-duration:1s]";
                    case "Gifting":
                      return "animate-pulse group-hover:-rotate-12 group-hover:scale-115 transition-transform";
                    default:
                      return "animate-pulse";
                  }
                };

                return (
                  <Reveal key={item.title} delay={index * 80}>
                    <div className="group flex flex-col items-center text-center bg-white/95 backdrop-blur-md border border-[#dbc6e0]/80 rounded-2xl p-3 sm:p-3.5 hover:border-[#7b2d8e] hover:shadow-lg transition-all duration-300 hover:-translate-y-1.5 shadow-xs cursor-pointer">
                      {/* Animated Outer Ring + Icon Container */}
                      <div className="relative mb-2.5">
                        {/* Continuous Rotating Dashed Accent Ring */}
                        <div
                          className={`absolute -inset-1 rounded-full border-2 border-dashed border-[#7b2d8e]/40 group-hover:border-[#b1276f] ${ringSpinClass}`}
                        />
                        {/* Icon Circle */}
                        <div className="relative w-10 h-10 rounded-full bg-gradient-to-tr from-[#7b2d8e] to-[#b1276f] text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                          <IconComponent className={`w-5 h-5 stroke-[2] ${getIconAnim(item.title)}`} />
                        </div>
                      </div>
                      <span className="text-[12px] font-bold text-[#2d1238] leading-tight">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-[#6a5b6e] mt-0.5 leading-tight font-sans">
                        {item.subtitle}
                      </span>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>

          {/* ── Right Column: Open Space highlighting the stacked hijabs from the background photo ── */}
          <div className="lg:col-span-5 hidden lg:flex justify-end items-end h-full">
            <Reveal delay={200}>
              <div className="bg-white/90 backdrop-blur-md border border-[#f3d3e6] px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 text-xs font-bold text-[#7b2d8e]">
                <span>✨ Handcrafted Elegance · Festive &amp; Daily Collections</span>
              </div>
            </Reveal>
          </div>

        </div>
      </div>
    </section>
  );
};
