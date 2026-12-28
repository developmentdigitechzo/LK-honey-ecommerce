import { Text } from "@astryxdesign/core/Text";

const INR_WHOLE = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const INR_PAISE = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "₹1,250" / "₹1,24,999.50" (Indian digit grouping). Returns "" for null/NaN. */
export function formatINR(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "";
  return (Number.isInteger(amount) ? INR_WHOLE : INR_PAISE).format(amount);
}

export interface PriceTagProps {
  /** Selling price in rupees. `null` = price not set (e.g. pending/enquiry-only): shows `fallback`. */
  amount: number | null | undefined;
  /** Original/MRP price. Shown struck through only when greater than `amount`. */
  compareAt?: number | null;
  /** Show "x% off" next to the price when `compareAt` applies. */
  showSavings?: boolean;
  size?: "sm" | "md" | "lg";
  /** Text when `amount` is null. Default "Price on request". */
  fallback?: string;
  className?: string;
}

const SIZE = { sm: "sm", md: "base", lg: "2xl" } as const;

/**
 * Price display in ₹ (en-IN). Never invent a price: pass `null` when unknown
 * and the fallback label renders instead (pair it with a WhatsAppButton).
 *
 * @example <PriceTag amount={349} compareAt={399} showSavings />
 */
export function PriceTag({
  amount,
  compareAt,
  showSavings = false,
  size = "md",
  fallback = "Price on request",
  className = "",
}: PriceTagProps) {
  if (amount == null || !Number.isFinite(amount)) {
    return (
      <span className={className}>
        <Text size={SIZE[size]} weight="semibold" color="secondary">
          {fallback}
        </Text>
      </span>
    );
  }
  const hasCompare = compareAt != null && Number.isFinite(compareAt) && compareAt > amount;
  const pct = hasCompare ? Math.round(((compareAt! - amount) / compareAt!) * 100) : 0;

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 ${className}`}>
      <Text size={SIZE[size]} weight="bold" color="primary" hasTabularNumbers>
        {formatINR(amount)}
      </Text>
      {hasCompare && (
        <>
          <span className="sr-only">Original price</span>
          <Text size={size === "lg" ? "base" : "sm"} color="secondary" hasStrikethrough hasTabularNumbers>
            {formatINR(compareAt)}
          </Text>
          {showSavings && pct > 0 && (
            <Text size="sm" weight="semibold" color="accent">
              {`${pct}% off`}
            </Text>
          )}
        </>
      )}
    </span>
  );
}
