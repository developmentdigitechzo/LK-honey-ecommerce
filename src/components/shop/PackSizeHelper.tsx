"use client";

import React from "react";
import { Scale } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { lowestPer100, packRows } from "@/lib/pack-compare";
import { formatINR } from "@/components/brand/PriceTag";

/**
 * "Pick the right size": the pack picker of the product page. Each pack with its real price and price per 100 g (pack price ÷ pack weight).
 * Renders nothing unless there are at least two priced packs with a known weight. No savings claims: it only shows
 * the arithmetic and marks the lowest price per 100 g when it really is lower.
 */
export function PackSizeHelper({ product, value, onChange }: { product: Product; value: string; onChange: (size: string) => void }) {
  const rows = packRows(product);
  if (rows.length < 2) return null;
  const best = lowestPer100(rows);

  return (
    <section aria-labelledby={`pick-size-${product.id}`} className="flex flex-col gap-3 rounded-2xl border border-champagne-500/45 bg-white/80 p-4 sm:p-5" data-testid="pack-helper">
      <div className="flex items-center gap-2">
        <Scale aria-hidden="true" className="size-4 text-leaf-700" />
        <Text weight="semibold" id={`pick-size-${product.id}`} className="text-leaf-900">
          Choose your pack size
        </Text>
      </div>
      <div role="radiogroup" aria-label={`Pack size for ${product.name}`} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
        {rows.map((r) => {
          const selected = r.size === value;
          return (
            <button
              key={r.size}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(r.size)}
              className={`press flex min-h-16 flex-col items-start justify-center rounded-element border px-3 py-2 text-left transition-colors duration-fast motion-reduce:transition-none ${
                selected ? "border-leaf-800 bg-leaf-50 text-leaf-950 ring-1 ring-leaf-800/20" : "border-champagne-500/60 bg-cream text-ink hover:border-leaf-700"
              }`}
            >
              <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-base font-semibold">{r.size}</span>
                <span className="whitespace-nowrap text-base font-semibold tabular-nums">{formatINR(r.price)}</span>
              </span>
              <span className="text-sm tabular-nums opacity-80">{`${formatINR(r.per100)} per 100 g`}</span>
              {best?.size === r.size && <span className="text-sm font-semibold">Lowest per 100 g</span>}
              {!r.purchasable && <span className="text-sm font-semibold">Not available</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
