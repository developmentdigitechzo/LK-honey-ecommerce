/**
 * LK Honey brand primitives (shared by storefront and admin).
 * Built on Astryx components + lk-honey theme tokens. Keep these APIs small
 * and stable; request changes from the design-system owner.
 */

/** Brand logo badge (+ optional serif wordmark). Never alters the artwork. */
export { Logo, type LogoProps, type LogoSize } from "./Logo";
/** Page band (tone, rhythm, container) and its eyebrow + serif title header. */
export { Section, SectionHeading, type SectionProps, type SectionHeadingProps, type SectionTone } from "./Section";
/** Scroll-reveal wrapper: opacity/transform only, no layout shift, reduced-motion safe. */
export { Reveal, type RevealProps } from "./Reveal";
/** Decorative honey rim with falling drops (aria-hidden, paused off-screen). */
export { HoneyDrip, type HoneyDripProps } from "./HoneyDrip";
/** Decorative honey ribbon/divider with a flowing sheen (aria-hidden, paused off-screen). */
export { HoneyFlow, type HoneyFlowProps } from "./HoneyFlow";
/** ₹ price (en-IN) with optional MRP strike-through; `null` renders an enquiry fallback. */
export { PriceTag, formatINR, type PriceTagProps } from "./PriceTag";
/** WhatsApp chat CTA using the store number from src/config/brand.ts. */
export { WhatsAppButton, type WhatsAppButtonProps } from "./WhatsAppButton";
/** Icon + short label trust marker (chip or tile). */
export { TrustBadge, type TrustBadgeProps } from "./TrustBadge";
/** Loading placeholders (Astryx Skeleton). */
export { Skeleton, ProductCardSkeleton, type SkeletonProps } from "./Skeleton";
/** Motion helpers for custom components. */
export { usePrefersReducedMotion } from "./usePrefersReducedMotion";
export { useInView } from "./useInView";
/** Illustrated SVG product placeholder (jar / nuts bowl) tinted per product slug; use when a photo is missing. */
export { ProductVisual, type ProductVisualProps } from "./ProductVisual";
