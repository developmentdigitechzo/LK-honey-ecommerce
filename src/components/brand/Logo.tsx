import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/config/brand";

const SIZES = { xs: 32, sm: 40, md: 56, lg: 80, xl: 120, hero: 200 } as const;
export type LogoSize = keyof typeof SIZES;

export interface LogoProps {
  /** Badge diameter preset (xs 32 · sm 40 · md 56 · lg 80 · xl 120 · hero 200 px) or a pixel number. */
  size?: LogoSize | number;
  /** "badge" = circular crop (transparent bg, default). "full" = original artwork on white. */
  variant?: "badge" | "full";
  /** Show the "LK Honey" serif wordmark (and tagline when `showTagline`) beside the badge. */
  withWordmark?: boolean;
  /** Show "Honey & Honey Mixed Nuts" under the wordmark. Ignored without `withWordmark`. */
  showTagline?: boolean;
  /** Wordmark colour: "ink" on cream/white, "cream" on ink sections. */
  tone?: "ink" | "cream";
  /** Preload: set true for the above-the-fold header/hero logo only. */
  priority?: boolean;
  /** Wrap in a Next link (usually "/"). */
  href?: string;
  className?: string;
}

/**
 * The LK Honey logo. The artwork is never altered, recoloured or re-drawn:
 * only scaled. Always keep clear space ≥ 1/4 of the badge diameter.
 *
 * @example <Logo size="sm" withWordmark priority href="/" />
 */
export function Logo({
  size = "md",
  variant = "badge",
  withWordmark = false,
  showTagline = false,
  tone = "ink",
  priority = false,
  href,
  className = "",
}: LogoProps) {
  const px = typeof size === "number" ? size : SIZES[size];
  const isFull = variant === "full";
  const src = isFull ? BRAND.logo.full : BRAND.logo.badge;
  // Full artwork is 1600×1498; badge is square.
  const height = isFull ? Math.round((px * 1498) / 1600) : px;

  const content = (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <Image
        src={src}
        alt={withWordmark ? "" : `${BRAND.name} logo`}
        width={px}
        height={height}
        priority={priority}
        sizes={`${px}px`}
        className={isFull ? "h-auto shrink-0" : "h-auto shrink-0 rounded-full"}
      />
      {withWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif text-lg font-bold tracking-tight sm:text-xl ${tone === "cream" ? "text-cream" : "text-ink"}`}
          >
            {BRAND.shortName}
          </span>
          {showTagline && (
            <span
              className={`mt-1 text-xs font-medium uppercase tracking-widest ${
                tone === "cream" ? "text-champagne" : "text-honey-deep"
              }`}
            >
              {BRAND.tagline}
            </span>
          )}
          {/* The link below carries the full name as its aria-label; repeating it here would break label-in-name. */}
          {!href && <span className="sr-only">{BRAND.name}</span>}
        </span>
      )}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} aria-label={withWordmark ? undefined : `${BRAND.name} home`} className="inline-flex rounded-element">
      {content}
    </Link>
  );
}
