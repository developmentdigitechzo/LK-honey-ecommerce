"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Undo2 } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import type { CartItem } from "@/types";
import { getAvailability } from "@/lib/catalog";
import { packRows } from "@/lib/pack-compare";
import { useCart } from "@/context/CartContext";
import { formatINR } from "@/components/brand/PriceTag";
import { ProductImage } from "./ProductImage";
import { QuantityStepper } from "./QuantityStepper";

const sizeOf = (i: CartItem) => i.selectedWeight || i.product.weight || "";

/** Line items with pack size, stepper, remove (with an Undo bar for 5 s). Shared by the drawer and the cart page. */
export function CartLines({ onNavigate, compact = false, pageStyle = false }: { onNavigate?: () => void; compact?: boolean; pageStyle?: boolean }) {
  const { cart, updateQuantity, removeFromCart, restoreItem, changeLineSize, getItemUnitPrice, getLineMax } = useCart();
  const [removed, setRemoved] = useState<{ item: CartItem; index: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const remove = (item: CartItem) => {
    const index = cart.indexOf(item);
    removeFromCart(item.product.id, sizeOf(item));
    setRemoved({ item, index });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRemoved(null), 5000);
  };

  return (
    <div className="flex flex-col gap-3">
      {removed && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-element border border-border bg-muted px-3 py-2">
          <Text size="sm" maxLines={1}>{`Removed ${removed.item.product.name}`}</Text>
          <Button
            size="sm"
            variant="ghost"
            label="Undo"
            icon={<Undo2 size={14} />}
            onClick={() => {
              restoreItem(removed.item, removed.index);
              setRemoved(null);
            }}
          />
        </div>
      )}
      <ul className={pageStyle ? "flex flex-col gap-4" : "flex flex-col divide-y divide-border"} data-testid="cart-lines">
        {cart.map((item) => {
          const size = sizeOf(item);
          const a = getAvailability(item.product, size || null);
          const unit = getItemUnitPrice(item);
          const max = getLineMax(item);
          const label = `${item.product.name} ${size}`;
          return (
            <li key={`${item.product.id}-${size}`} className={pageStyle ? "flex gap-4 rounded-3xl border border-champagne-500/45 bg-cream p-4 shadow-low sm:p-5" : "flex gap-3 py-3 first:pt-0"} data-testid="cart-line">
              <Link
                href={`/product/${item.product.slug}`}
                onClick={onNavigate}
                className={`relative shrink-0 overflow-hidden border border-border ${pageStyle ? "size-24 rounded-2xl sm:size-28" : compact ? "size-16 rounded-element" : "size-20 rounded-element sm:size-24"}`}
                aria-label={item.product.name}
              >
                <ProductImage src={item.product.image} slug={item.product.slug} name={item.product.name} sizes="96px" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/product/${item.product.slug}`} onClick={onNavigate} className="min-w-0">
                    <Text weight="semibold" maxLines={2}>
                      {item.product.name}
                    </Text>
                  </Link>
                  <Text weight="bold" hasTabularNumbers>
                    {a.purchasable ? formatINR(unit * item.quantity) : "—"}
                  </Text>
                </div>
                <Text size="sm" color="secondary">
                  {a.purchasable ? `${size} · ${formatINR(unit)} each` : size}
                </Text>
                {!a.purchasable && (
                  <span className="flex items-center gap-1.5 text-error-text">
                    <AlertTriangle size={14} aria-hidden />
                    <Text size="sm" color="inherit">{`${a.label}. Please remove it to check out.`}</Text>
                  </span>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <QuantityStepper
                    size="sm"
                    value={item.quantity}
                    max={Math.max(item.quantity, max)}
                    onChange={(q) => updateQuantity(item.product.id, q, size)}
                    onRemove={() => remove(item)}
                    itemLabel={label}
                    isDisabled={!a.purchasable}
                  />
                  <span className="shrink-0"><Button variant="ghost" label="Remove" className="min-h-12" onClick={() => remove(item)} /></span>
                </div>
                {a.purchasable && !compact && <SizeNudge item={item} size={size} onSwitch={(to) => changeLineSize(item.product.id, size, to)} />}
                {a.purchasable && item.quantity > max && (
                  <Text size="sm" color="primary">{`Only ${max} available. Please reduce the quantity.`}</Text>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "Pick the right size" in the cart: only when another pack really costs less per 100 g (computed from the real prices). */
function SizeNudge({ item, size, onSwitch }: { item: CartItem; size: string; onSwitch: (to: string) => void }) {
  const rows = packRows(item.product);
  const here = rows.find((r) => r.size === size);
  if (!here || rows.length < 2) return null;
  const better = rows
    .filter((r) => r.size !== size && r.purchasable && r.per100 < here.per100 * 0.995)
    .sort((a, b) => a.per100 - b.per100)[0];
  if (!better) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-element bg-honey-tint px-3 py-2" data-testid="size-nudge">
      <Text size="sm">{`${better.size}: ${formatINR(better.per100)} per 100 g (this pack ${formatINR(here.per100)})`}</Text>
      <Button size="sm" variant="secondary" label={`Switch to ${better.size}`} onClick={() => onSwitch(better.size)} />
    </div>
  );
}
