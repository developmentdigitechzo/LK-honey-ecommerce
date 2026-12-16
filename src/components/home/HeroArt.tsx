"use client";

import { useRef } from "react";
import { useInView } from "@/components/brand";

/**
 * Hero signature moment: a honey dipper pours a thread of honey into a jar.
 * Sequence (once, ~2.6s): dipper settles → stream extends (scaleY) → honey
 * level rises inside the jar (translateY) → a slow ripple and sheen keep it
 * alive. Transform/opacity only, paused off-screen, and under reduced motion
 * it renders the final poured state (see the "home" block in globals.css).
 * Purely decorative: aria-hidden.
 */
export function HeroArt({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  // One hero per page, so fixed clip-path ids are safe.
  const jarClip = "lk-hero-jar-clip";
  const streamClip = "lk-hero-stream-clip";

  return (
    <div ref={ref} aria-hidden="true" data-lk-paused={inView ? undefined : "true"} className={`lk-hero-art relative ${className}`}>
      <svg viewBox="0 0 400 480" className="block h-auto w-full overflow-visible">
        <defs>
          <clipPath id={jarClip}>
            <rect x="96" y="232" width="208" height="214" rx="44" />
          </clipPath>
          <clipPath id={streamClip}>
            <rect x="195" y="150" width="10" height="120" rx="5" />
          </clipPath>
        </defs>

        {/* halo */}
        <circle cx="200" cy="270" r="186" className="fill-honey-tint" />
        <circle cx="200" cy="270" r="186" className="fill-none stroke-champagne-300" strokeWidth="1.5" strokeDasharray="2 8" />

        {/* ground shadow */}
        <ellipse cx="200" cy="456" rx="118" ry="12" className="fill-ink/10" />

        {/* jar glass */}
        <rect x="90" y="226" width="220" height="226" rx="50" className="fill-surface stroke-champagne-500" strokeWidth="3" />

        {/* honey inside: rises after the pour */}
        <g clipPath={`url(#${jarClip})`}>
          <g className="lk-hero-fill">
            <path d="M96 300c26 10 52 10 78 0s52-10 78 0 36 8 52 2v160H96z" className="fill-honey" />
            <path d="M96 380c30 10 60 10 104 0s74-10 104 0v80H96z" className="fill-honey-600" opacity="0.55" />
            <path d="M96 300c26 10 52 10 78 0s52-10 78 0 36 8 52 2" className="fill-none stroke-honey-300" strokeWidth="3" />
          </g>
          {/* landing ripple */}
          <ellipse cx="200" cy="303" rx="26" ry="5" className="lk-hero-ripple fill-none stroke-honey-200" strokeWidth="2" />
        </g>

        {/* label */}
        <rect x="128" y="330" width="144" height="76" rx="12" className="fill-cream stroke-champagne-500" strokeWidth="1.5" />
        <text x="200" y="364" textAnchor="middle" className="fill-ink font-serif" fontSize="22" fontWeight="700">
          LK Honey
        </text>
        <text x="200" y="386" textAnchor="middle" className="fill-honey-700 font-sans" fontSize="9" letterSpacing="3">
          TIRUNELVELI
        </text>

        {/* glass shine */}
        <rect x="106" y="246" width="12" height="176" rx="6" className="fill-surface" opacity="0.6" />

        {/* jar mouth (open, no lid) */}
        <rect x="112" y="210" width="176" height="24" rx="10" className="fill-cream-deep stroke-champagne-500" strokeWidth="2.5" />

        {/* honey stream */}
        <g clipPath={`url(#${streamClip})`}>
          <rect x="196" y="150" width="8" height="120" rx="4" className="lk-hero-stream fill-honey" />
          <rect x="198" y="150" width="2" height="40" rx="1" className="lk-hero-sheen fill-honey-100" opacity="0.8" />
        </g>

        {/* dipper */}
        <g className="lk-hero-dipper">
          <path d="M214 132L330 22" className="stroke-ink" strokeWidth="10" strokeLinecap="round" />
          <path d="M318 34L338 14" className="stroke-champagne-500" strokeWidth="12" strokeLinecap="round" />
          <g transform="rotate(-42 200 132)">
            <ellipse cx="200" cy="132" rx="34" ry="22" className="fill-honey-500" />
            {[-22, -11, 0, 11, 22].map((dx) => (
              <ellipse key={dx} cx={200 + dx} cy="132" rx="3.5" ry={22 - Math.abs(dx) * 0.35} className="fill-honey-700" opacity="0.55" />
            ))}
            <ellipse cx="190" cy="124" rx="10" ry="5" className="fill-honey-200" opacity="0.7" />
          </g>
          <path d="M194 148c0 8 6 10 6 18 0-8 6-10 6-18z" className="fill-honey" />
        </g>
      </svg>
    </div>
  );
}
