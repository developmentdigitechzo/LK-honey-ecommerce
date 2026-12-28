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
    <section aria-labelledby={`pick-size-${product.id}`} className="flex flex-col gap-3 rounded-container border border-border bg-surface p-4" data-testid="pack-helper">
      <div className="flex items-center gap-2">
        <Scale size={18} aria-hidden className="text-honey-deep" />
        <Text weight="semibold" id={`pick-size-${product.id}`}>
          Pick the right size
        </Text>
      </div>
      <div role="radiogroup" aria-labelledby={`pick-size-${product.id}`} className="grid gap-2 sm:grid-cols-2">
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
                selected ? "border-ink bg-honey-tint" : "border-border-control bg-surface hover:border-ink"
              }`}
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="font-semibold text-primary">{r.size}</span>
                <span className="tabular-nums text-primary">{formatINR(r.price)}</span>
              </span>
              <span className="flex w-full items-baseline justify-between gap-2 text-sm text-secondary">
                <span className="tabular-nums">{`${formatINR(r.per100)} per 100 g`}</span>
                {best?.size === r.size && <span className="font-semibold text-honey-deep">Lowest per 100 g</span>}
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
