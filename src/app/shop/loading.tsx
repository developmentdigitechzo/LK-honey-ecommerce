import { ProductCardSkeleton, Skeleton } from "@/components/brand";

/**
 * Loading state for /shop only. There is deliberately NO root loading.tsx: it wraps every page in a streaming boundary, which sends HTTP 200
 * before notFound() runs, so unknown /product/x and /category/x URLs became soft 404s (bug hunt BH-19).
 */
/** Route loading state: a honey-toned skeleton of a page header and product grid. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex min-h-screen flex-col bg-cream">
      <div className="flex h-16 items-center gap-3 border-b border-border bg-surface px-4 md:h-20 md:px-8">
        <Skeleton width={40} height={40} radius="rounded" />
        <Skeleton width={120} height={20} />
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex max-w-xl flex-col gap-3">
          <Skeleton width={120} height={12} />
          <Skeleton width="80%" height={40} />
          <Skeleton width="60%" height={18} />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <ProductCardSkeleton key={i} index={i * 3} />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
