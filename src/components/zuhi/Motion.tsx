"use client";

import React, { useEffect, useRef } from "react";

/** Fades/slides children in when they scroll into view (one IntersectionObserver per element, unobserved after first reveal). */
export const Reveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: "up" | "left" | "right" | "zoom";
  as?: keyof React.JSX.IntrinsicElements;
}> = ({ children, className = "", delay = 0, variant = "up", as = "div" }) => {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-visible");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Tag = as as any;
  const v = variant === "up" ? "" : `reveal-${variant}`;
  return (
    <Tag ref={ref} className={`reveal ${v} ${className}`} style={{ ["--reveal-delay" as any]: `${delay}ms` }}>
      {children}
    </Tag>
  );
};

const FLOWER_COLORS = ["#f3a6cf", "#e8a3c7", "#d06ea8", "#f7c6dd", "#b1276f", "#e0b4d4"];

/** Pure-CSS falling flowers with golden centre. Deterministic positions so server and client markup match. */
export const Petals: React.FC<{ count?: number; className?: string }> = ({ count = 16, className = "" }) => (
  <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
    {Array.from({ length: count }).map((_, i) => {
      const left = (i * 31 + 5) % 95;
      const size = 18 + ((i * 7) % 12); // 18px to 30px visible flowers
      const dur = 10 + ((i * 5) % 9);
      const delay = -((i * 3.3) % dur);
      const drift = ((i % 2 === 0 ? 1 : -1) * (25 + ((i * 13) % 55)));
      const color = FLOWER_COLORS[i % FLOWER_COLORS.length];
      return (
        <span
          key={i}
          className="zuhi-petal inline-block"
          style={{
            left: `${left}%`,
            ["--size" as any]: `${size}px`,
            ["--dur" as any]: `${dur}s`,
            ["--delay" as any]: `${delay}s`,
            ["--drift" as any]: `${drift}px`,
          }}
        >
          {/* Authentic 5-petal blossom flower with sunflower gold centre */}
          <svg viewBox="0 0 30 30" className="w-full h-full drop-shadow-xs select-none">
            {[0, 72, 144, 216, 288].map((angle) => (
              <circle
                key={angle}
                cx="15"
                cy="9"
                r="5.5"
                fill={color}
                opacity="0.88"
                transform={`rotate(${angle} 15 15)`}
              />
            ))}
            <circle cx="15" cy="15" r="3.2" fill="#f0e86c" />
          </svg>
        </span>
      );
    })}
  </div>
);

/** Decorative flowing silk ribbons (SVG strokes with animated dash offset). */
export const SilkRibbons: React.FC<{ className?: string }> = ({ className = "" }) => (
  <svg aria-hidden="true" className={`pointer-events-none absolute ${className}`} viewBox="0 0 1440 400" preserveAspectRatio="none">
    <path d="M0 260 C 240 140 420 360 720 230 S 1200 120 1440 220" fill="none" stroke="#b1276f" strokeOpacity=".22" strokeWidth="3" className="zuhi-ribbon" />
    <path d="M0 300 C 260 200 480 380 760 270 S 1220 170 1440 270" fill="none" stroke="#663a8b" strokeOpacity=".18" strokeWidth="2" className="zuhi-ribbon" style={{ animationDuration: "9s" }} />
    <path d="M0 340 C 300 260 520 400 800 320 S 1240 230 1440 320" fill="none" stroke="#e8a3c7" strokeOpacity=".5" strokeWidth="6" />
  </svg>
);
