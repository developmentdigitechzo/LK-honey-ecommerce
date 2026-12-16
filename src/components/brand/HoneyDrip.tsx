"use client";

import { useId, useRef } from "react";
import { useInView } from "./useInView";

export interface HoneyDripProps {
  /** Number of falling drops (0–6). Default 3. */
  drops?: number;
  /** Fill colour token. Default "honey". */
  color?: "honey" | "champagne";
  /** Flip to drip upward from a bottom edge. */
  flip?: boolean;
  className?: string;
}

const FILL = { honey: "var(--lk-honey)", champagne: "var(--lk-champagne)" } as const;

/** Drop x-positions (viewBox 0–1200) and start delays, spread unevenly so it feels natural. */
const DROPS = [
  { x: 180, delay: 0 },
  { x: 610, delay: 1.3 },
  { x: 965, delay: 2.4 },
  { x: 395, delay: 3.1 },
  { x: 800, delay: 0.7 },
  { x: 1080, delay: 1.9 },
];

/**
 * Decorative honey edge: a wavy honey rim with slow falling drops.
 * Place it at the top of a band (absolute, full width). Purely decorative
 * (aria-hidden), transform/opacity only, paused off-screen and static under
 * reduced motion.
 *
 * @example <div className="relative"><HoneyDrip className="absolute inset-x-0 top-0 h-16" /></div>
 */
export function HoneyDrip({ drops = 3, color = "honey", flip = false, className = "" }: HoneyDripProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const gid = useId().replace(/:/g, "");
  const fill = FILL[color];

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-lk-paused={inView ? undefined : "true"}
      className={`pointer-events-none select-none ${flip ? "rotate-180" : ""} ${className}`}
    >
      <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="block h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`lk-drip-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fill} stopOpacity="1" />
            <stop offset="100%" stopColor={fill} stopOpacity="0.85" />
          </linearGradient>
        </defs>
        {/* Rim with hanging lobes */}
        <path
          fill={`url(#lk-drip-${gid})`}
          d="M0 0H1200V22C1150 22 1140 48 1110 48C1080 48 1078 26 1040 26C1000 26 990 62 960 62C930 62 925 28 890 28C850 28 845 40 805 40C770 40 770 24 730 24C690 24 690 70 640 70C595 70 600 30 560 30C520 30 515 44 470 44C430 44 432 26 395 26C355 26 352 56 318 56C285 56 280 28 240 28C200 28 196 50 160 50C125 50 122 24 85 24C50 24 40 36 0 36Z"
        />
        {DROPS.slice(0, Math.max(0, Math.min(6, drops))).map((d, i) => (
          <ellipse
            key={i}
            className="lk-drip-drop"
            cx={d.x}
            cy={58}
            rx={7}
            ry={10}
            fill={fill}
            style={{ animationDelay: `${d.delay}s` }}
          />
        ))}
      </svg>
    </div>
  );
}
