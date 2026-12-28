"use client";

import { useId, useRef } from "react";
import { useInView } from "./useInView";

export interface HoneyFlowProps {
  /** Ribbon colour. Default "honey". */
  color?: "honey" | "champagne";
  className?: string;
}

const FILL = { honey: "var(--lk-honey)", champagne: "var(--lk-champagne)" } as const;

/**
 * Decorative honey ribbon / divider: a soft wave with a slow light sheen
 * flowing along it (translate only). Use between bands or under a hero.
 * aria-hidden, paused off-screen, static under reduced motion.
 *
 * @example <HoneyFlow className="h-10 w-full" />
 */
export function HoneyFlow({ color = "honey", className = "" }: HoneyFlowProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const gid = useId().replace(/:/g, "");
  const fill = FILL[color];
  const wave = "M0 34C150 10 300 10 450 30C600 50 750 54 900 34C1050 14 1125 14 1200 24V60H0Z";

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-lk-paused={inView ? undefined : "true"}
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="block h-full w-full">
        <defs>
          <clipPath id={`lk-flow-clip-${gid}`}>
            <path d={wave} />
          </clipPath>
          <linearGradient id={`lk-flow-sheen-${gid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--lk-white)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--lk-white)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--lk-white)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={wave} fill={fill} />
        <g clipPath={`url(#lk-flow-clip-${gid})`}>
          <rect className="lk-flow-sheen" x="300" y="0" width="600" height="60" fill={`url(#lk-flow-sheen-${gid})`} />
        </g>
      </svg>
    </div>
  );
}
