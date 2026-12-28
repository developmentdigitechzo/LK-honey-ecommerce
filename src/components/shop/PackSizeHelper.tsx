"use client";

import React from "react";
import { Scale } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import type { Product } from "@/types";
import { lowestPer100, packRows } from "@/lib/pack-compare";
import { formatINR } from "@/components/brand/PriceTag";

/**
 * "Pick the right size": each pack with its real price and price per 100 g (pack price ÷ pack weight).
 * Renders nothing unless there are at least two priced packs with a known weight. No savings claims: it only shows
 * the arithmetic and marks the lowest price per 100 g when it really is lower.
 */
export function PackSizeHelper({ product, value, onChange }: { product: Product; value: string; onChange: (size: string) => void }) {
  const rows = packRows(product);
  if (rows.length < 2) return null;
  const best = lowestPer100(rows);

  return (
    <section aria-labelledby={`pick-size-${product.id}`} className="flex flex-col gap-3 rounded-2xl border border-champagne-500/45 bg-white/70 p-4 sm:p-5" data-testid="pack-helper">
      <div className="flex items-center gap-2">
        <Scale size={18} aria-hidden className="text-leaf-700" />
        <Text weight="semibold" id={`pick-size-${product.id}`} className="text-leaf-900">
          Choose your pack size
        </Text>
      </div>
      <div role="radiogroup" aria-labelledby={`pick-size-${product.id}`} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
        {rows.map((r) => {
          const selected = r.size === value;
          return (
            <button
              key={r.size}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!r.purchasable}
              onClick={() => onChange(r.size)}
              className={`flex min-h-14 flex-col items-start gap-0.5 rounded-element border px-3 py-2 text-left transition-colors duration-fast motion-reduce:transition-none disabled:opacity-60 ${
                selected ? "border-leaf-700 bg-leaf-50 ring-1 ring-leaf-700/20" : "border-champagne-500/50 bg-surface hover:border-leaf-700"
              }`}
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="font-semibold text-primary">{r.size}</span>
                <span className="whitespace-nowrap tabular-nums text-primary">{formatINR(r.price)}</span>
              </span>
              <span className="flex w-full items-baseline justify-between gap-2 text-sm text-secondary">
                <span className="tabular-nums">{`${formatINR(r.per100)} per 100 g`}</span>
                {best?.size === r.size && <span className="font-semibold text-leaf-700">Lowest per 100 g</span>}
                {!r.purchasable && <span>Not available</span>}
              </span>
            </button>
          );
        })}
      </div>
      <Text size="sm" color="secondary">
        Smaller pack to try it, larger pack to keep stocked. Price per 100 g is the pack price divided by the pack weight.
      </Text>
    </section>
  );
}
