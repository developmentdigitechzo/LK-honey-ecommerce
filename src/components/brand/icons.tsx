/** LK's own line icons, drawn on the same 24 px grid and stroke as the Lucide set used beside them. */
export interface LkIconProps {
  className?: string;
  strokeWidth?: number | string;
  /** 0 to 1: how much honey is in the cell or jar. */
  level?: number;
}

const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false } as const;
const HONEY = { stroke: "none", fill: "var(--lk-honey)", className: "lk-icon-level" } as const;

/** Search: a magnifier whose lens is one honeycomb cell. The cell fills when there is something to show. */
export function CombSearchIcon({ className, strokeWidth = 1.8, level = 0 }: LkIconProps) {
  return (
    <svg {...base} strokeWidth={strokeWidth} className={className}>
      <path {...HONEY} d="M10.5 3.2 16.8 6.8V14L10.5 17.6 4.2 14V6.8Z" style={{ clipPath: `inset(${(1 - level) * 100}% 0 0 0)` }} />
      <path d="M10.5 3.2 16.8 6.8V14L10.5 17.6 4.2 14V6.8Z" />
      <path d="m15.4 15.6 4.8 4.9" />
    </svg>
  );
}

/** Honey jar: lid, glass, and the honey inside. */
export function JarIcon({ className, strokeWidth = 1.8 }: LkIconProps) {
  return (
    <svg {...base} strokeWidth={strokeWidth} className={className}>
      <path d="M7 3h10v3.4H7Z" />
      <path d="M8 6.4C6 7.4 5 8.8 5 10.8V18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7.2c0-2-1-3.4-3-4.4" />
      <path d="M5 13.2c2.3 1.5 4.7-1.5 7 0s4.7 1.5 7 0" />
    </svg>
  );
}
