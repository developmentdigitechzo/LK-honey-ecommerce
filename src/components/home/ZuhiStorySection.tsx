import React from "react";
import Link from "next/link";
import { ArrowRight, Crown, Feather, Shirt, Users } from "lucide-react";
import { Reveal } from "@/components/zuhi/Motion";
import { StoryWindPhoto } from "@/components/home/StoryWindPhoto";

/**
 * "The Zuhi Story" — Modest. Strong. Unapologetically You. (24 Nov 2026 design)
 * Desktop: copy + 2×2 values on the left, full-bleed portrait on the right that melts into the backdrop.
 * Mobile: portrait first (face kept in frame), then copy, then a compact 2×2 grid and a full-width CTA.
 */
const VALUES = [
  { icon: Crown, title: "Confidence", desc: "Feel empowered, beautiful and ready for anything." },
  { icon: Feather, title: "Everyday Comfort", desc: "Breathable, lightweight fabrics that move with you." },
  { icon: Shirt, title: "Your Own Style", desc: "Versatile designs for work, college, travel and special days." },
  { icon: Users, title: "A Community That Belongs", desc: "A safe, positive space for modest women like you." },
];

export const ZuhiStorySection: React.FC<{ imageSrc?: string }> = ({ imageSrc }) => (
  <section
    aria-labelledby="zuhi-story-title"
    className="relative w-full overflow-hidden bg-gradient-to-r from-[#fcf3f6] via-[#f9ebf0] to-[#f3dde5]"
  >
    <style>{`
      .zuhi-story-photo{-webkit-mask-image:linear-gradient(to bottom,#000 62%,transparent 100%);mask-image:linear-gradient(to bottom,#000 62%,transparent 100%)}
      @media (min-width:1024px){.zuhi-story-photo{-webkit-mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.6) 16%,#000 36%);mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.6) 16%,#000 36%)}}
      @keyframes zuhi-icon-float{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-4px) scale(1.07)}}
      .zuhi-story-icon{animation:zuhi-icon-float 3.4s ease-in-out infinite}
      @media (prefers-reduced-motion:reduce){.zuhi-story-icon{animation:none!important}}
    `}</style>

    {/* Portrait: top block on mobile, right half (full height) on desktop */}
    <div className="zuhi-story-photo relative h-[380px] sm:h-[460px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[56%]">
      <StoryWindPhoto imageSrc={imageSrc} alt="A smiling woman in a flowing mauve Zuhi hijab with a blush handbag, in a garden of pink flowers" />
    </div>

    <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-12 -mt-14 sm:-mt-20 lg:mt-0 pb-14 sm:pb-16 lg:py-24">
      <div className="lg:max-w-[540px]">
        <Reveal>
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] text-[#a3266a]">The Zuhi Story</p>
          <h2
            id="zuhi-story-title"
            className="mt-3 font-serif font-bold leading-[1.08] tracking-[-0.01em] text-[#45112f] text-[34px] sm:text-[46px] lg:text-[54px]"
          >
            Modest. Strong.
            <span className="block text-[#a3266a]">Unapologetically You.</span>
          </h2>
          <p className="mt-4 sm:mt-5 text-[14px] sm:text-base lg:text-[17px] leading-relaxed text-[#5b4a55] max-w-[470px]">
            More than just hijabs &mdash; Zuhi Hijabs is for women who embrace modesty with confidence, comfort and their own unique style, every single day.
          </p>
        </Reveal>

        <ul className="mt-7 sm:mt-9 grid grid-cols-2 gap-x-3 gap-y-3 sm:gap-x-0 sm:gap-y-0 sm:border-y sm:border-[#e9c9d6]/70">
          {VALUES.map(({ icon: Icon, title, desc }, i) => (
            <li
              key={title}
              className={`group rounded-2xl bg-white/70 backdrop-blur-sm p-3.5 shadow-[0_6px_18px_-12px_rgba(69,17,47,0.35)] sm:rounded-none sm:bg-transparent sm:backdrop-blur-0 sm:shadow-none sm:p-5 sm:pl-0 ${
                i % 2 === 1 ? "sm:pl-6 sm:border-l sm:border-[#e9c9d6]/70" : "sm:pr-6"
              } ${i < 2 ? "sm:border-b sm:border-[#e9c9d6]/70" : ""}`}
            >
              <Reveal delay={i * 90}>
                <span
                  className="zuhi-story-icon inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/85 border border-[#e5bfd0] shadow-[0_6px_16px_-8px_rgba(163,38,106,0.35)] transition-transform duration-300 group-hover:scale-110"
                  style={{ animationDelay: `${i * 0.45}s` }}
                >
                  <Icon
                    className="w-5 h-5 sm:w-6 sm:h-6 text-[#a3266a]"
                    strokeWidth={1.6}
                    aria-hidden
                  />
                </span>
                <h3 className="mt-2.5 sm:mt-3 font-serif font-bold text-[15px] sm:text-[17px] leading-snug text-[#45112f]">{title}</h3>
                <p className="mt-1 text-[12px] sm:text-[13px] leading-snug text-[#6f5d68]">{desc}</p>
              </Reveal>
            </li>
          ))}
        </ul>

        <Reveal delay={200}>
          <Link
            href="/about"
            className="group mt-8 sm:mt-10 flex sm:inline-flex w-full sm:w-auto items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-[#6c1d4a] text-white text-sm font-semibold shadow-[0_12px_26px_-10px_rgba(108,29,74,0.7)] hover:bg-[#5a1640] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300"
          >
            Discover the Zuhi Story
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </Link>
        </Reveal>
      </div>
    </div>
  </section>
);
