import { Skeleton as AstryxSkeleton } from "@astryxdesign/core/Skeleton";

export interface SkeletonProps {
  /** px number or CSS length. Default "100%". */
  width?: number | string;
  /** px number or CSS length. Default 16. */
  height?: number | string;
  /** Astryx radius step: 0–4, "none", or "rounded" (pill/circle). Default 3. */
  radius?: "none" | 0 | 1 | 2 | 3 | 4 | "rounded";
  /** Stagger index for a wave across siblings. */
  index?: number;
  /** Render N stacked text lines instead of one block (last line 60% wide). */
  lines?: number;
}

/**
 * Loading placeholder (Astryx Skeleton, themed with `--color-skeleton`).
 * Mark the loading region with `aria-busy`; skeletons are aria-hidden.
 * For Tailwind-sized blocks inside existing markup, the `.lk-skeleton` class
 * (globals.css) gives the same look with a shimmer.
 *
 * @example <Skeleton height={220} radius={4} /> <Skeleton lines={2} />
 */
export function Skeleton({ width = "100%", height = 16, radius = 3, index = 0, lines }: SkeletonProps) {
  if (lines && lines > 1) {
    return (
      <span className="flex w-full flex-col gap-2">
        {Array.from({ length: lines }, (_, i) => (
          <AstryxSkeleton key={i} width={i === lines - 1 ? "60%" : width} height={height} radius={radius} index={index + i} />
        ))}
      </span>
    );
  }
  return <AstryxSkeleton width={width} height={height} radius={radius} index={index} />;
}

/** Product-card shaped placeholder (image, title, price) for grids and rails. */
export function ProductCardSkeleton({ index = 0 }: { index?: number }) {
  return (
    <span className="flex w-full flex-col gap-3" aria-hidden="true">
      <span className="relative block aspect-square w-full">
        <span className="absolute inset-0">
          <AstryxSkeleton width="100%" height="100%" radius={4} index={index} />
        </span>
      </span>
      <AstryxSkeleton width="80%" height={16} radius={2} index={index + 1} />
      <AstryxSkeleton width="40%" height={20} radius={2} index={index + 2} />
    </span>
  );
}
