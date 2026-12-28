import type { Config } from "tailwindcss";
import { palette } from "./src/themes/lk-honey/lkHoneyPalette.generated";

/**
 * LK Honey: Tailwind 3 config backed by the Astryx `lk-honey` theme.
 *
 * 1. Astryx bridge: the same utility names as @astryxdesign/core/tailwind-theme.css
 *    (that file is Tailwind v4 `@theme` syntax and cannot load in Tailwind 3), so
 *    `text-primary`, `bg-surface`, `bg-body`, `border-border`, `bg-accent-bg`,
 *    `rounded-container`, `shadow-med` etc. resolve to live theme tokens.
 * 2. LK brand colours: `ink`, `cream`, `honey`, `champagne`, `rosegold`, `blossom`
 *    read the theme's `--lk-*` local tokens (alpha modifiers like `bg-honey/20` work).
 * 3. MIGRATION SHIM (temporary, delete when wave 2 has migrated the pages):
 *    the previous store remapped emerald/green/lime/teal/forest/brand/sage/cream-N
 *    to its plum palette. Those names now point at LK honey/ink/champagne ramps so
 *    unmigrated pages do not look broken. New code must NOT use them.
 *    See docs/DESIGN_SYSTEM.md → "Tailwind migration shim".
 *
 * Preflight is OFF: Astryx's reset.css (@layer reset) is the single reset.
 * Unlayered Tailwind preflight would override Astryx component styles.
 */

const { neutral, honey, champagne, rosegold, blossom, green } = palette;
const L = <T extends { light: Record<string, string> }>(f: T) => f.light;

/** A CSS-variable colour that still supports Tailwind opacity modifiers. */
const v = (name: string) => `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

/** Standard 50–950 ramp picked from a palette family's light stops. */
const ramp = (f: Record<string, string>, stops: [number, number, number, number, number, number, number, number, number, number, number]) => {
  const keys = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  return Object.fromEntries(keys.map((k, i) => [k, f[String(stops[i])]]));
};

const N = L(neutral);
const H = L(honey);
const C = L(champagne);
const R = L(rosegold);
const B = L(blossom);
const G = L(green);

// ── Permanent LK ramps (hex, so alpha modifiers work everywhere)
const honeyRamp = ramp(H, [95, 90, 85, 80, 70, 60, 50, 40, 30, 20, 10]);
const champagneRamp = { ...ramp(C, [95, 85, 80, 75, 70, 65, 60, 55, 45, 35, 25]), 50: "#fbf6ef", 100: "#f6ecdf" };
const rosegoldRamp = { ...ramp(R, [95, 90, 80, 75, 70, 65, 60, 55, 45, 35, 25]), 100: "#f5ebe3" };
/** LK warm neutral (ink → cream). Replaces Tailwind's stone so `stone-*` reads on-brand. */
const neutralRamp = ramp(N, [95, 90, 85, 80, 65, 45, 40, 30, 20, 10, 5]);

// ── Migration-shim ramps (old plum/magenta names → LK)
/** Old primary (plum/magenta) → honey tints, deep honey text, ink for 900+. */
const shimPrimary = {
  50: "#fdf8ef",
  100: "#f9efdc",
  200: H[90],
  300: H[80],
  400: H[70],
  500: H[50], // #9b6e02: white text 4.5:1
  600: H[40], // #7c5700: white text 6.5:1
  700: H[30],
  800: H[20],
  900: N[10],
  950: N[5],
};
/** Old accent (magenta lime/pink) → rose-gold. */
const shimAccent = rosegoldRamp;
/** Old violet (teal/purple) → champagne. */
const shimSecondary = champagneRamp;

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/theme/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  corePlugins: {
    // Astryx reset.css replaces preflight (see header comment).
    preflight: false,
  },
  theme: {
    screens: {
      xs: "481px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        // ── 1. Astryx semantic bridge (mirrors core/tailwind-theme.css names)
        primary: v("--color-text-primary"),
        secondary: v("--color-text-secondary"),
        disabled: v("--color-text-disabled"),
        accent: {
          DEFAULT: v("--color-text-accent"),
          bg: v("--color-accent"),
          muted: "var(--color-accent-muted)",
        },
        "on-accent": v("--color-on-accent"),
        surface: v("--color-background-surface"),
        body: v("--color-background-body"),
        card: v("--color-background-card"),
        popover: v("--color-background-popover"),
        muted: v("--color-background-muted"),
        inverted: v("--color-background-inverted"),
        overlay: "var(--color-overlay)",
        border: {
          DEFAULT: v("--color-border"),
          strong: v("--color-border-emphasized"),
          control: v("--color-border-control"),
        },
        info: { DEFAULT: v("--color-info"), text: v("--color-text-info"), muted: "var(--color-info-muted)" },
        success: { DEFAULT: v("--color-success"), text: v("--color-text-success"), muted: "var(--color-success-muted)" },
        warning: { DEFAULT: v("--color-warning"), text: v("--color-text-warning"), muted: "var(--color-warning-muted)" },
        error: { DEFAULT: v("--color-error"), text: v("--color-text-error"), muted: "var(--color-error-muted)" },
        skeleton: "var(--color-skeleton)",

        // ── 2. LK brand
        ink: { DEFAULT: v("--lk-ink"), soft: v("--lk-ink-soft") },
        cream: {
          DEFAULT: v("--lk-cream"),
          deep: v("--lk-cream-deep"),
          // shim: old cream-50..300 (were plum-tinted whites)
          50: "#fffbf5",
          100: N[95],
          200: N[90],
          300: N[85],
        },
        honey: {
          ...honeyRamp,
          DEFAULT: v("--lk-honey"),
          light: v("--lk-honey-light"),
          tint: v("--lk-honey-tint"),
          deep: v("--lk-honey-deep"),
        },
        champagne: { ...champagneRamp, DEFAULT: v("--lk-champagne"), light: v("--lk-champagne-light") },
        rosegold: { ...rosegoldRamp, DEFAULT: v("--lk-rosegold"), deep: v("--lk-rosegold-deep") },
        /** Logo outer-ring pink: tiny accents only (never large fills or body text). */
        blossom: { DEFAULT: v("--lk-blossom"), 100: B[95], 600: B[45] },
        leaf: { 50: G[95], 100: G[90], 600: G[35], 700: G[30] },
        stone: neutralRamp,

        // ── 3. MIGRATION SHIM (temporary; see header)
        emerald: shimPrimary,
        green: shimPrimary,
        teal: shimSecondary,
        lime: shimAccent,
        purple: shimSecondary,
        violet: shimSecondary,
        fuchsia: shimAccent,
        pink: shimAccent,
        rose: shimAccent,
        forest: {
          950: N[5],
          900: N[10],
          850: N[15],
          800: N[20],
          700: H[30],
          600: H[40],
          500: H[50],
          400: H[60],
          300: H[70],
          200: H[80],
          100: "#f9efdc",
          50: "#fdf8ef",
        },
        brand: {
          dark: N[10],
          forest: N[20],
          lime: H[70],
          accent: H[70],
          light: "#f9efdc",
          subtle: N[95],
        },
        sage: { 50: N[95], 100: N[90], 200: N[85], 300: N[80] },
      },
      borderColor: {
        DEFAULT: v("--color-border"),
      },
      fontFamily: {
        serif: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
        sans: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
        heading: ["var(--font-family-heading)"],
        body: ["var(--font-family-body)"],
        // shim: old display families now resolve to the LK pair (Dancing Script dropped)
        outfit: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
        jakarta: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
        handwriting: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
        script: ["var(--font-anek)", "var(--font-anek-tamil)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        inner: "var(--radius-inner)",
        element: "var(--radius-element)",
        container: "var(--radius-container)",
        page: "var(--radius-page)",
      },
      spacing: {
        "4.5": "1.125rem",
      },
      boxShadow: {
        low: "var(--shadow-low)",
        med: "var(--shadow-med)",
        high: "var(--shadow-high)",
        // shim names (old plum-tinted shadows) → theme shadows
        subtle: "var(--shadow-low)",
        card: "var(--shadow-low)",
        "card-hover": "var(--shadow-med)",
        dropdown: "var(--shadow-high)",
      },
      transitionDuration: {
        fast: "var(--duration-fast)",
        medium: "var(--duration-medium)",
        slow: "var(--duration-slow)",
      },
      transitionTimingFunction: {
        standard: "var(--ease-standard)",
        entrance: "var(--ease-entrance)",
        exit: "var(--ease-exit)",
        move: "var(--ease-move)",
      },
      animation: {
        // LK motion layer (keyframes live in globals.css; all off under reduced motion)
        "lk-fade-up": "lk-fade-up var(--duration-medium, 360ms) var(--ease-entrance, ease-out) both",
        "lk-fade-in": "lk-fade-in var(--duration-medium, 360ms) var(--ease-standard, ease-out) both",
        "lk-shimmer": "lk-shimmer 1.6s linear infinite",
        "lk-pulse": "lk-cart-pulse 520ms var(--ease-standard, ease-out) 1",
        "lk-float": "lk-float 6s ease-in-out infinite",
        // shim: names used by unmigrated pages, re-pointed to calm LK equivalents
        "fade-in": "lk-fade-in 0.6s ease-out forwards",
        "fade-up": "lk-fade-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        marquee: "lk-marquee 35s linear infinite",
        float: "lk-float 4s ease-in-out infinite",
        "pulse-glow": "lk-float 4s ease-in-out infinite",
        "slide-in-right": "lk-slide-in-right 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "spin-slow": "spin 8s linear infinite",
        shimmer: "lk-shimmer 3.2s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
