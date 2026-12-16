"use client";

import React from "react";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Switch } from "@astryxdesign/core/Switch";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ProductVariant } from "@/types";

/**
 * Pack-size editor (500 g, 1 kg, …). Every field is kept as text while editing so an empty price means
 * "price pending" (enquiry only) instead of 0, and an empty stock with tracking off means "not tracked".
 */
export interface PackFormItem {
  /** Stable key for React lists (not saved). */
  key: string;
  size: string;
  price: string;
  mrp: string;
  sku: string;
  trackStock: boolean;
  stock: string;
  maxOrderQuantity: string;
  weightGrams: string;
  /** Stock as loaded from the server (undefined for a new pack). Stock is only sent when it changed. */
  loadedStock?: number | null;
}

let seq = 0;
const newKey = () => `pack-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const blankPack = (size = ""): PackFormItem => ({
  key: newKey(),
  size,
  price: "",
  mrp: "",
  sku: "",
  trackStock: false,
  stock: "",
  maxOrderQuantity: "",
  weightGrams: "",
});

const str = (v: unknown) => (v === null || v === undefined || v === 0 ? "" : String(v));

export function packsFromVariants(variants?: ProductVariant[]): PackFormItem[] {
  return (variants || []).map((v) => ({
    key: newKey(),
    size: v.size || "",
    price: str(v.price),
    mrp: str(v.mrp),
    sku: v.sku || "",
    trackStock: typeof v.stock === "number",
    stock: typeof v.stock === "number" ? String(v.stock) : "",
    maxOrderQuantity: str(v.maxOrderQuantity),
    weightGrams: str(v.weightGrams),
    loadedStock: typeof v.stock === "number" ? v.stock : null,
  }));
}

const num = (s: string): number | undefined => {
  const t = s.trim();
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Converts the form rows to API variants. `stock` is only included when it was edited (or the pack is new):
 * the API keeps the current stock for a variant sent without a `stock` key, so a price edit can never undo
 * sales that happened while the editor was open. Untracked stock is sent as null.
 */
export function variantsFromPacks(packs: PackFormItem[]): ProductVariant[] {
  return packs
    .filter((p) => p.size.trim())
    .map((p) => {
      const v: ProductVariant = { size: p.size.trim() };
      const price = num(p.price);
      if (price !== undefined && price > 0) v.price = price;
      const mrp = num(p.mrp);
      if (mrp !== undefined && mrp > 0) v.mrp = mrp;
      if (p.sku.trim()) v.sku = p.sku.trim();
      const stock = p.trackStock ? Math.max(0, Math.floor(num(p.stock) || 0)) : null;
      if (p.loadedStock === undefined || stock !== p.loadedStock) v.stock = stock;
      const max = num(p.maxOrderQuantity);
      if (max !== undefined && max > 0) v.maxOrderQuantity = Math.floor(max);
      const g = num(p.weightGrams);
      if (g !== undefined && g > 0) v.weightGrams = Math.floor(g);
      return v;
    });
}

/** Field-level problems, keyed by pack key. Empty object = valid. */
export function validatePacks(packs: PackFormItem[]): Record<string, Partial<Record<keyof PackFormItem, string>>> {
  const errors: Record<string, Partial<Record<keyof PackFormItem, string>>> = {};
  const seen = new Set<string>();
  for (const p of packs) {
    const e: Partial<Record<keyof PackFormItem, string>> = {};
    const size = p.size.trim().toLowerCase();
    if (!size) e.size = "Enter a pack size, e.g. 500 g";
    else if (seen.has(size)) e.size = "This pack size is listed twice";
    seen.add(size);
    const price = num(p.price);
    if (price !== undefined && (Number.isNaN(price) || price < 0)) e.price = "Enter a price in ₹ (or leave empty)";
    const mrp = num(p.mrp);
    if (mrp !== undefined && (Number.isNaN(mrp) || mrp < 0)) e.mrp = "Enter MRP in ₹ (or leave empty)";
    else if (mrp && price && mrp < price) e.mrp = "MRP should not be lower than the price";
    if (p.trackStock) {
      const s = num(p.stock);
      if (s === undefined || Number.isNaN(s) || s < 0 || !Number.isInteger(s)) e.stock = "Enter a whole number";
    }
    const max = num(p.maxOrderQuantity);
    if (max !== undefined && (Number.isNaN(max) || max < 1 || !Number.isInteger(max))) e.maxOrderQuantity = "Whole number, 1 or more";
    if (Object.keys(e).length) errors[p.key] = e;
  }
  return errors;
}

const status = (msg?: string) => (msg ? { type: "error" as const, message: msg } : undefined);

export function AdminVariantEditor({
  packs,
  onChange,
  errors = {},
}: {
  packs: PackFormItem[];
  onChange: (packs: PackFormItem[]) => void;
  errors?: Record<string, Partial<Record<keyof PackFormItem, string>>>;
}) {
  const update = (key: string, patch: Partial<PackFormItem>) => onChange(packs.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= packs.length) return;
    const next = [...packs];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <VStack gap={3}>
      {packs.length === 0 && <Text color="secondary">No pack sizes yet. Add one, e.g. 500 g.</Text>}
      {packs.map((p, i) => {
        const e = errors[p.key] || {};
        const priced = Number(p.price) > 0;
        return (
          <Card key={p.key} padding={3} variant="muted" data-testid="pack-row">
            <VStack gap={3}>
              <HStack gap={2} hAlign="between" vAlign="center">
                <HStack gap={2} vAlign="center">
                  <Text weight="semibold">{p.size.trim() || `Pack ${i + 1}`}</Text>
                  {!priced && <Badge variant="warning" label="Price pending" />}
                </HStack>
                <HStack gap={0.5}>
                  <IconButton label="Move up" size="sm" variant="ghost" icon={<Icon icon={ArrowUp} />} isDisabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton label="Move down" size="sm" variant="ghost" icon={<Icon icon={ArrowDown} />} isDisabled={i === packs.length - 1} onClick={() => move(i, 1)} />
                  <IconButton label={`Remove ${p.size || "pack"}`} size="sm" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => onChange(packs.filter((x) => x.key !== p.key))} />
                </HStack>
              </HStack>
              <Grid columns={{ minWidth: 140, repeat: "fill" }} gap={3}>
                <TextInput label="Pack size" placeholder="500 g" value={p.size} onChange={(v) => update(p.key, { size: v })} status={status(e.size)} width="100%" />
                <TextInput
                  label="Price (₹)"
                  inputMode="decimal"
                  placeholder="Empty = enquiry"
                  value={p.price}
                  onChange={(v) => update(p.key, { price: v.replace(/[^\d.]/g, "") })}
                  status={status(e.price)}
                  width="100%"
                />
                <TextInput label="MRP (₹)" isOptional inputMode="decimal" value={p.mrp} onChange={(v) => update(p.key, { mrp: v.replace(/[^\d.]/g, "") })} status={status(e.mrp)} width="100%" />
                <TextInput label="SKU" isOptional value={p.sku} onChange={(v) => update(p.key, { sku: v })} width="100%" />
                <TextInput
                  label="Max per order"
                  isOptional
                  inputMode="numeric"
                  value={p.maxOrderQuantity}
                  onChange={(v) => update(p.key, { maxOrderQuantity: v.replace(/\D/g, "") })}
                  status={status(e.maxOrderQuantity)}
                  width="100%"
                />
                <TextInput
                  label="Weight for shipping (g)"
                  isOptional
                  inputMode="numeric"
                  value={p.weightGrams}
                  onChange={(v) => update(p.key, { weightGrams: v.replace(/\D/g, "") })}
                  width="100%"
                />
              </Grid>
              <HStack gap={3} vAlign="end" wrap="wrap">
                <Switch
                  label="Track stock"
                  description={p.trackStock ? "Sells out at 0" : "Not tracked: always available"}
                  value={p.trackStock}
                  onChange={(v) => update(p.key, { trackStock: v, stock: v ? p.stock || "0" : "" })}
                />
                {p.trackStock && (
                  <TextInput
                    label="In stock"
                    inputMode="numeric"
                    value={p.stock}
                    onChange={(v) => update(p.key, { stock: v.replace(/\D/g, "") })}
                    status={status(e.stock)}
                    width={140}
                  />
                )}
              </HStack>
            </VStack>
          </Card>
        );
      })}
      <HStack>
        <Button label="Add pack size" icon={<Icon icon={Plus} />} onClick={() => onChange([...packs, blankPack(packs.length === 0 ? "500 g" : "")])} />
      </HStack>
    </VStack>
  );
}

export default AdminVariantEditor;
