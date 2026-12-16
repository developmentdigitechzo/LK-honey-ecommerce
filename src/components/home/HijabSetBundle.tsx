import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/zuhi/Motion";

/**
 * "Hijab Set Bundle" CTA banner (24 Nov 2026 design).
 * Prices come from the cheapest live combo (Admin → Combos), never hard-coded.
 *
 * Small animations (all off under prefers-reduced-motion):
 *  - a slow gold light that travels around the card border
 *  - the gift box floats gently, its bow sways, and a soft shine sweeps across the lid
 *  - sparkles twinkle around the bow; baby's-breath sprigs sway
 *  - the "Save x%" pill pops in, and the button arrow nudges on hover
 *
 * To use a photo instead of the illustration, put it at /public/images/zuhi/bundle/bundle-box.webp
 * and pass imageSrc="/images/zuhi/bundle/bundle-box.webp".
 */
interface Props {
  price?: number;
  mrp?: number;
  href?: string;
  imageSrc?: string;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const HijabSetBundle: React.FC<Props> = ({ price, mrp, href = "#hijab-sets", imageSrc }) => {
  const save = price && mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <section aria-labelledby="hijab-bundle-title" className="w-full bg-[#fdf7f9] px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
      <style>{`
        @property --zb-angle{syntax:'<angle>';inherits:false;initial-value:0deg}
        .zb-frame{background:conic-gradient(from var(--zb-angle),#ecd9a6 0deg,#ecd9a6 300deg,#fff6d8 330deg,#c9a14a 345deg,#ecd9a6 360deg);animation:zb-spin 7s linear infinite}
        @keyframes zb-spin{to{--zb-angle:360deg}}
        .zb-float{animation:zb-float 5.5s ease-in-out infinite}
        @keyframes zb-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
        .zb-bow{transform-origin:50% 90%;transform-box:fill-box;animation:zb-bow 4.5s ease-in-out infinite}
        @keyframes zb-bow{0%,100%{transform:rotate(0)}50%{transform:rotate(-3deg)}}
        .zb-shine{animation:zb-shine 5.5s ease-in-out infinite}
        @keyframes zb-shine{0%,55%{transform:translateX(-260px)}85%,100%{transform:translateX(420px)}}
        .zb-twinkle{transform-box:fill-box;transform-origin:center;animation:zb-tw 2.6s ease-in-out infinite}
        @keyframes zb-tw{0%,100%{opacity:0;transform:scale(.4)}45%{opacity:1;transform:scale(1)}}
        .zb-sway{transform-box:fill-box;transform-origin:50% 100%;animation:zb-sway 6s ease-in-out infinite}
        @keyframes zb-sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(3deg)}}
        .is-visible .zb-pop{animation:zb-pop .6s cubic-bezier(.34,1.56,.64,1) .45s both}
        @keyframes zb-pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
        .zb-kenburns{animation:zb-kb 14s ease-in-out infinite alternate;transform-origin:65% 40%}
        @keyframes zb-kb{from{transform:scale(1.02)}to{transform:scale(1.09)}}
        .zb-photo-shine{animation:zb-pshine 6.5s ease-in-out infinite}
        @keyframes zb-pshine{0%,60%{transform:translateX(0) skewX(-18deg)}90%,100%{transform:translateX(420%) skewX(-18deg)}}
        @media (prefers-reduced-motion:reduce){.zb-kenburns,.zb-photo-shine{animation:none!important}.zb-frame,.zb-float,.zb-bow,.zb-shine,.zb-twinkle,.zb-sway,.is-visible .zb-pop{animation:none!important}.zb-twinkle{opacity:.8}}
      `}</style>

      <Reveal className="max-w-[1320px] mx-auto">
        {/* Gold frame (animated light travels around it) */}
        <div className="zb-frame rounded-[22px] sm:rounded-[26px] p-[1.5px] shadow-[0_18px_40px_-24px_rgba(108,29,74,0.45)]">
          <div className="relative overflow-hidden rounded-[21px] sm:rounded-[25px] bg-gradient-to-r from-[#fbeef2] via-[#fcf3f5] to-[#fdf8f9] grid md:grid-cols-[1.05fr_1fr] items-center">
            {/* ── Visual ── */}
            <div className="relative h-[210px] sm:h-[260px] md:h-full md:min-h-[260px] overflow-hidden">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_40%_60%,#fff_0%,#f6dfe7_55%,#f1d3de_100%)]" />
              {imageSrc ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageSrc}
                    srcSet={`${imageSrc} 1024w, ${imageSrc.replace(".webp", "@2x.webp")} 2048w`}
                    sizes="(min-width: 768px) 52vw, 100vw"
                    alt="Zuhi Hijabs gift box with a gold ribbon, folded hijabs and pearl pins"
                    width={1024}
                    height={765}
                    loading="lazy"
                    decoding="async"
                    className="zb-kenburns absolute inset-0 w-full h-full object-cover object-[60%_45%]"
                  />
                  {/* soft light sweep across the photo */}
                  <span aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
                    <span className="zb-photo-shine absolute -inset-y-4 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent skew-x-[-18deg]" />
                  </span>
                  {/* sparkles */}
                  <svg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {[[64, 18, 0], [80, 30, 0.9], [52, 34, 1.7], [88, 62, 2.3], [30, 22, 1.2]].map(([x, y, d], i) => (
                      <circle key={i} className="zb-twinkle" style={{ animationDelay: `${d}s` }} cx={x} cy={y} r="0.9" fill="#fff7dc" />
                    ))}
                  </svg>
                </>
              ) : (
                <GiftBoxArt />
              )}
              {/* soft edge into the copy side on desktop */}
              <div aria-hidden className="hidden md:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#fcf3f5] to-transparent" />
            </div>

            {/* ── Copy ── */}
            <div className="relative px-5 pb-6 pt-1 sm:px-8 sm:pb-8 md:py-8 md:pl-4 md:pr-10 lg:pr-14 text-center md:text-left">
              <span className="inline-block px-3 py-1 rounded-full bg-[#f6dbe6] text-[#9b2a63] text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em]">
                Value Bundle
              </span>
              <h2 id="hijab-bundle-title" className="mt-2.5 font-serif font-bold text-[#45112f] text-[28px] sm:text-[34px] lg:text-[38px] leading-tight">
                Hijab Set Bundle
              </h2>
              <p className="mt-1.5 text-[13.5px] sm:text-[15px] text-[#5b4a55]">
                Curated hijab sets for everyday wear and special occasions.
              </p>

              <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row items-center md:items-center justify-center md:justify-start gap-4 sm:gap-6">
                {price ? (
                  <p className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="text-[13px] font-semibold text-[#9b2a63]">From</span>
                    <b className="text-[26px] sm:text-[28px] font-bold text-[#9b2a63] leading-none">{inr(price)}</b>
                    {mrp && mrp > price && <s className="text-[13px] text-stone-400">{inr(mrp)}</s>}
                    {save > 0 && (
                      <span className="zb-pop inline-block self-center rounded-md bg-[#fbe7c6] text-[#7a4b12] text-[11px] font-bold px-2 py-0.5">
                        Save {save}%
                      </span>
                    )}
                  </p>
                ) : null}
                <Link
                  href={href}
                  className="group inline-flex w-full sm:w-auto items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#7b1f55] to-[#a3266a] text-white text-sm font-semibold shadow-[0_12px_24px_-10px_rgba(123,31,85,0.75)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300"
                >
                  Shop Hijab Sets
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
};

/** Plum gift box with gold ribbon and folded hijabs (placeholder until an HD photo is supplied). */
const GiftBoxArt: React.FC = () => (
  <svg viewBox="10 30 510 232" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" role="img" aria-label="Zuhi Hijabs gift box with a gold ribbon and folded hijabs">
    <defs>
      <linearGradient id="zbBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7d3a6c" /><stop offset="1" stopColor="#4f1d45" /></linearGradient>
      <linearGradient id="zbLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8d4579" /><stop offset="1" stopColor="#6a2a5c" /></linearGradient>
      <linearGradient id="zbGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3d79a" /><stop offset=".5" stopColor="#d4a756" /><stop offset="1" stopColor="#b8862f" /></linearGradient>
      <linearGradient id="zbShine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <clipPath id="zbLidClip"><path d="M70 92 L300 62 L372 150 L140 182 Z" /></clipPath>
      <filter id="zbSoft" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#45112f" floodOpacity=".22" /></filter>
    </defs>

    {/* baby's breath, left */}
    <g className="zb-sway" style={{ animationDelay: "-1.5s" }}>
      <path d="M38 258 C44 220 40 190 52 160" stroke="#9aa77a" strokeWidth="1.6" fill="none" />
      {[[52,158],[44,176],[60,170],[48,192],[36,186],[58,150],[42,166]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="3.6" fill="#fff" opacity=".95" />))}
    </g>

    <g className="zb-float" filter="url(#zbSoft)">
      {/* box body */}
      <path d="M140 182 L372 150 L372 196 L140 232 Z" fill="#4a1a40" />
      <path d="M70 92 L140 182 L140 232 L70 140 Z" fill="#5d2350" />
      {/* lid */}
      <path d="M70 92 L300 62 L372 150 L140 182 Z" fill="url(#zbLid)" />
      <g clipPath="url(#zbLidClip)">
        <rect className="zb-shine" x="0" y="40" width="70" height="200" fill="url(#zbShine)" transform="skewX(-20)" />
      </g>
      <text x="268" y="142" fill="#f1d9a0" fontFamily="Georgia, serif" fontStyle="italic" fontSize="14" transform="rotate(-7 268 142)">Zuhi Hijabs</text>
      {/* ribbon */}
      <path d="M108 136 L330 106" stroke="url(#zbGold)" strokeWidth="9" />
      <path d="M186 76 L254 172" stroke="url(#zbGold)" strokeWidth="9" />
      <g className="zb-bow">
        <path d="M218 124 C184 92 160 102 170 124 C178 140 204 134 218 124 Z" fill="url(#zbGold)" />
        <path d="M218 124 C238 88 268 96 262 118 C256 136 230 132 218 124 Z" fill="url(#zbGold)" />
        <path d="M216 126 C206 150 196 168 190 184" stroke="url(#zbGold)" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M222 126 C236 148 248 162 258 176" stroke="url(#zbGold)" strokeWidth="6" fill="none" strokeLinecap="round" />
        <circle cx="219" cy="125" r="7" fill="#c99a45" />
      </g>
    </g>

    {/* folded hijabs */}
    <g className="zb-float" style={{ animationDelay: "-1.2s" }}>
      {[
        { x: 304, c1: "#c97a98", c2: "#b4677f" },
        { x: 372, c1: "#e2b4c2", c2: "#d39fb0" },
        { x: 438, c1: "#f1dfd9", c2: "#e4cdc6" },
      ].map((h, i) => (
        <g key={i} transform={`translate(${h.x} ${200 - i * 4})`}>
          <rect x="-34" y="0" width="68" height="44" rx="16" fill={h.c1} />
          <path d="M-34 18 C-10 10 10 10 34 18" stroke={h.c2} strokeWidth="3" fill="none" />
          <path d="M-34 32 C-10 24 10 24 34 32" stroke={h.c2} strokeWidth="3" fill="none" />
        </g>
      ))}
    </g>

    {/* baby's breath, right */}
    <g className="zb-sway">
      <path d="M490 258 C484 226 494 200 486 176" stroke="#9aa77a" strokeWidth="1.6" fill="none" />
      {[[486,174],[496,190],[478,186],[492,206],[480,200],[498,176]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="3.4" fill="#fff" opacity=".95" />))}
    </g>

    {/* sparkles */}
    {[[160,70,0],[282,52,.8],[338,96,1.6],[118,118,2.1]].map(([x,y,d],i)=>(
      <path key={i} className="zb-twinkle" style={{ animationDelay: `${d}s` }} d={`M${x} ${y-7} L${x+2} ${y-2} L${x+7} ${y} L${x+2} ${y+2} L${x} ${y+7} L${x-2} ${y+2} L${x-7} ${y} L${x-2} ${y-2} Z`} fill="#e9c46a" />
    ))}
  </svg>
);
