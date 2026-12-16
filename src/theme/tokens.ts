/**
 * LK Honey design tokens for JavaScript (server-safe, no React).
 *
 * The source of truth for styling is the Astryx `lk-honey` theme
 * (src/themes/lk-honey/lkHoneyTheme.ts → built lk-honey.css). Components style
 * through CSS variables (`var(--color-text-primary)`, `var(--lk-honey)`) or the
 * token-backed Tailwind utilities in tailwind.config.ts. Use the hex values here
 * ONLY where a CSS variable cannot work: <meta name="theme-color">, the web
 * manifest, OG images, emails, canvas/SVG exports.
 */
import {palette} from "@/themes/lk-honey/lkHoneyPalette.generated";

const {neutral, honey, champagne, rosegold, blossom} = palette;

/** Astryx theme name: must match `data-astryx-theme` on <html> in the root layout. */
export const LK_THEME_NAME = "lk-honey" as const;

/** Brand anchors (exact hex). */
export const LK_HEX = {
  ink: neutral.light[10], // #151619
  inkSoft: neutral.light[20], // #2a2b2f
  cream: neutral.light[95], // #fff8ef
  creamDeep: neutral.light[90], // #f2eae0
  white: neutral.light[100], // #ffffff
  honey: honey.light[70], // #d9a441
  honeyLight: honey.light[85], // #face84
  honeyDeep: honey.light[40], // #7c5700 (AA text on cream/white)
  champagne: champagne.light[75], // #d9b995
  rosegold: rosegold.light[70], // #c9a080
  blossom: blossom.light[45], // #b22c79 (logo ring; sparingly)
} as const;

/** Brand CSS variables emitted by the lk-honey theme (theme `localTokens`). */
export const LK_VAR = {
  ink: "var(--lk-ink)",
  inkSoft: "var(--lk-ink-soft)",
  cream: "var(--lk-cream)",
  creamDeep: "var(--lk-cream-deep)",
  white: "var(--lk-white)",
  honey: "var(--lk-honey)",
  honeyLight: "var(--lk-honey-light)",
  honeyTint: "var(--lk-honey-tint)",
  honeyDeep: "var(--lk-honey-deep)",
  champagne: "var(--lk-champagne)",
  champagneLight: "var(--lk-champagne-light)",
  rosegold: "var(--lk-rosegold)",
  rosegoldDeep: "var(--lk-rosegold-deep)",
  blossom: "var(--lk-blossom)",
  gradientGold: "var(--lk-gradient-gold)",
  gradientHoney: "var(--lk-gradient-honey)",
} as const;

/** Browser chrome colour (address bar on mobile). Cream page, ink in dark UI. */
export const THEME_COLOR = { light: LK_HEX.cream, dark: LK_HEX.ink } as const;

/** Motion durations (ms) mirrored from the theme's motion scale, for JS timers. */
export const LK_MOTION = {
  fast: 160,
  medium: 360,
  slow: 800,
  /** Scroll-reveal stagger step between siblings. */
  stagger: 80,
} as const;

/** Re-export of the full reviewed palette for charts (admin) and exports. */
export { palette as lkPalette };
