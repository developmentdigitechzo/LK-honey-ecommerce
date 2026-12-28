import type { Product } from "@/types";
import { getAvailability } from "./catalog";

/**
 * Per-100 g comparison of a product's packs, computed ONLY from the real pack prices and sizes.
 * Pure functions: safe on server and client. Nothing here is a claim about quality; it is arithmetic.
 */
export interface PackRow {
  size: string;
  grams: number;
  price: number;
  /** Price per 100 g, rounded to 2 decimals. */
  per100: number;
  purchasable: boolean;
}

/** Grams for a pack: the variant's weightGrams, else parsed from a label such as "500 g", "1 kg", "1.5 kg", "250gm". */
export function gramsOf(size: string, weightGrams?: number): number {
  if (weightGrams && weightGrams > 0) return Math.round(weightGrams);
  const m = /^\s*(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|gram|grams)\b/i.exec(String(size || ""));
  if (!m) return 0;
  const n = Number(m[1]);
  return /^k/i.test(m[2]) ? Math.round(n * 1000) : Math.round(n);
}

/** Priced packs with a known weight, smallest first. Fewer than 2 rows means there is nothing to compare. */
export function packRows(product: Product): PackRow[] {
  const rows: PackRow[] = [];
  for (const v of product.variants || []) {
    const price = Number(v.price);
    const grams = gramsOf(v.size, v.weightGrams);
    if (!(price > 0) || !(grams > 0)) continue;
    rows.push({
      size: v.size,
      grams,
      price,
      per100: Math.round((price / grams) * 100 * 100) / 100,
      purchasable: getAvailability(product, v.size).purchasable,
    });
  }
  return rows.sort((a, b) => a.grams - b.grams);
}

/** The pack with the lowest price per 100 g, only when it is meaningfully lower (more than 0.5%) than another pack. */
export function lowestPer100(rows: PackRow[]): PackRow | null {
  if (rows.length < 2) return null;
  const sorted = [...rows].sort((a, b) => a.per100 - b.per100);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return worst.per100 > 0 && (worst.per100 - best.per100) / worst.per100 > 0.005 ? best : null;
}
