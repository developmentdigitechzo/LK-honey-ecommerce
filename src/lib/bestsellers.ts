import { getProductSalesCountMap } from "./orders-store";

/**
 * "Most ordered" products, from REAL sales only:
 *  - orders that are Paid or Delivered (unpaid COD, failed / pending payments and cancelled orders never count),
 *  - a product needs at least BESTSELLER_MIN_UNITS units in the last BESTSELLER_WINDOW_DAYS days to be listed,
 *  - the answer is cached in this process for 10 minutes (the endpoint is public and runs a GROUP BY over order_items).
 * Only product ids leave this module, never counts or customers.
 */
export const BESTSELLER_MIN_UNITS = 5;
export const BESTSELLER_WINDOW_DAYS = 180;
export const BESTSELLER_MAX_IDS = 4;
export const BESTSELLER_TTL_MS = 10 * 60_000;

let cache: { at: number; ids: string[] } | null = null;
let inflight: Promise<string[]> | null = null;

export function resetBestsellerCache(): void {
  cache = null;
  inflight = null;
}

export async function getBestsellerIds(now = Date.now()): Promise<string[]> {
  if (cache && now - cache.at < BESTSELLER_TTL_MS) return [...cache.ids];
  if (!inflight) {
    inflight = getProductSalesCountMap(BESTSELLER_WINDOW_DAYS, { settledOnly: true })
      .then((map) => {
        const ids = Object.entries(map)
          .filter(([, units]) => units >= BESTSELLER_MIN_UNITS)
          .sort((a, b) => b[1] - a[1])
          .slice(0, BESTSELLER_MAX_IDS)
          .map(([id]) => id);
        cache = { at: Date.now(), ids };
        return ids;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return [...(await inflight)];
}
