"use client";

import React, { useState } from "react";
import { Plus, Trash2, Sparkles, Loader2, Palette } from "lucide-react";

export interface AdminVariantFormItem {
  size: string;
  price: string;
  mrp: string;
  stock?: string;
  maxOrderQuantity?: string;
  sku: string;
  color?: string;
  imageIndex?: number;
}

interface AdminVariantEditorProps {
  variants: AdminVariantFormItem[];
  onChange: (next: AdminVariantFormItem[]) => void;
  images: { url: string; preview?: string }[];
  inputCls: string;
}

const isPhotoUrl = (url: string) =>
  Boolean(url) &&
  !/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) &&
  !/(youtube\.com|youtu\.be|instagram\.com|vimeo\.com)/i.test(url);

const getCardLabel = (idx: number) =>
  idx === 0 ? "Main" : `Card ${String.fromCharCode(64 + idx)}`;

export const AdminVariantEditor: React.FC<AdminVariantEditorProps> = ({
  variants,
  onChange,
  images,
  inputCls,
}) => {
  const [extractingIdx, setExtractingIdx] = useState<number | null>(null);
  const [extractMsg, setExtractMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [syncPriceToAll, setSyncPriceToAll] = useState(true);

  const photoEntries = images
    .map((img, idx) => ({ url: img.url, preview: img.preview || img.url, idx }))
    .filter((entry) => isPhotoUrl(entry.url));

  const addVariant = () => {
    const first = variants[0];
    onChange([
      ...variants,
      {
        size: "",
        price: first?.price || "",
        mrp: first?.mrp || "",
        stock: first?.stock || "",
        maxOrderQuantity: first?.maxOrderQuantity || "",
        sku: first?.sku || "",
        color: "",
        imageIndex: undefined,
      },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length <= 1) return;
    onChange(variants.filter((_, i) => i !== index));
  };

  const updateVariant = <K extends keyof AdminVariantFormItem>(
    index: number,
    field: K,
    value: AdminVariantFormItem[K]
  ) => {
    if (
      syncPriceToAll &&
      index === 0 &&
      (field === "price" || field === "mrp" || field === "stock" || field === "maxOrderQuantity")
    ) {
      onChange(variants.map((v) => ({ ...v, [field]: value })));
      return;
    }
    onChange(variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)));
  };

  const applyFirstPriceToAll = () => {
    const basePrice = variants[0]?.price ?? "";
    const baseMrp = variants[0]?.mrp ?? "";
    const baseStock = variants[0]?.stock ?? "";
    const baseMax = variants[0]?.maxOrderQuantity ?? "";
    onChange(
      variants.map((v) => ({
        ...v,
        price: basePrice,
        mrp: baseMrp,
        stock: baseStock,
        maxOrderQuantity: baseMax,
      }))
    );
  };

  const handleExtractShades = async (imageIdx: number, imageUrl: string) => {
    setExtractingIdx(imageIdx);
    setExtractMsg(null);
    try {
      const res = await fetch("/api/admin/extract-shades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.shades)) {
        throw new Error(data.error || "Could not extract shades from image");
      }

      const cardLabel = getCardLabel(imageIdx);
      const basePrice = variants[0]?.price || "499";
      const baseMrp = variants[0]?.mrp || "";

      const extracted: AdminVariantFormItem[] = data.shades.map(
        (s: { name: string; hex: string }) => ({
          size: s.name,
          price: basePrice,
          mrp: baseMrp,
          sku: cardLabel,
          color: s.hex,
          imageIndex: imageIdx,
        })
      );

      // Remove empty starter row if present, and replace any previous shades on this same Card
      const kept = variants.filter(
        (v) =>
          (v.size.trim() !== "" || v.color) &&
          v.imageIndex !== imageIdx
      );
      onChange([...kept, ...extracted]);
      setExtractMsg({
        type: "ok",
        text: `${cardLabel}: ${extracted.length} shades extracted with colours!`,
      });
    } catch (err: any) {
      setExtractMsg({
        type: "err",
        text: err?.message || "Shade extraction failed.",
      });
    } finally {
      setExtractingIdx(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <h2 className="font-bold text-[#2d1238] text-base">
            Variants (Size / Shade Colour) &amp; Pricing
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Size / Colour add pannalam, Colour picker-la swatch set pannalam, or uploaded shade card image-la irunthu AI moolama auto-extract pannalam.
          </p>
        </div>
        <button
          type="button"
          onClick={addVariant}
          className="inline-flex items-center gap-1.5 text-xs text-[#7b2d8e] font-semibold bg-[#f8edf5] px-3.5 py-2 rounded-xl hover:bg-[#f2dcec] transition shadow-2xs shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Another Option
        </button>
      </div>

      {/* ── AI Auto-Extract Shades from Uploaded Card Images ── */}
      {photoEntries.length > 0 && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#f8edf5] to-[#fdf7f9] border border-[#7b2d8e]/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#2d1238]">
            <Sparkles className="w-4 h-4 text-[#7b2d8e]" />
            <span>Auto-Extract Shades from Card Image (AI)</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {photoEntries.map((entry) => {
              const cardLabel = getCardLabel(entry.idx);
              const busy = extractingIdx === entry.idx;
              return (
                <button
                  key={entry.idx}
                  type="button"
                  disabled={extractingIdx !== null}
                  onClick={() => handleExtractShades(entry.idx, entry.url)}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#7b2d8e] hover:text-white text-[#2d1238] border border-stone-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={entry.preview}
                    alt={cardLabel}
                    className="w-6 h-6 rounded-md object-cover border border-stone-200"
                  />
                  {busy ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting {cardLabel}...</span>
                    </>
                  ) : (
                    <span>Extract {cardLabel}</span>
                  )}
                </button>
              );
            })}
          </div>
          {extractMsg && (
            <p
              className={`text-xs font-semibold ${
                extractMsg.type === "ok" ? "text-emerald-700" : "text-red-600"
              }`}
            >
              {extractMsg.text}
            </p>
          )}
        </div>
      )}

      {/* ── Variant Rows ── */}
      <div className="space-y-3">
        {variants.map((v, i) => (
          <div
            key={i}
            className="p-4 rounded-xl border border-stone-200/90 bg-stone-50/50 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {v.color && (
                  <span
                    className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                    style={{ backgroundColor: v.color }}
                  />
                )}
                <span className="text-xs font-bold text-[#7b2d8e]">
                  {i === 0 ? "Default Option (Displayed in Storefront)" : `Option #${i + 1}`}
                </span>
                {typeof v.imageIndex === "number" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e]">
                    {getCardLabel(v.imageIndex)}
                  </span>
                )}
              </div>
              {variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeVariant(i)}
                  className="text-stone-400 hover:text-red-500 p-1 rounded-lg transition cursor-pointer"
                  title="Remove Option"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[2fr_1.3fr_1.1fr_1fr_1fr_1fr_1fr] gap-2">
              {/* Size / Shade Name */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Size / Shade Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={v.size}
                  onChange={(e) => updateVariant(i, "size", e.target.value)}
                  placeholder="e.g. Dusty Rose or Standard"
                  className={inputCls}
                />
              </div>

              {/* Colour Swatch Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Colour <span className="text-stone-400 font-normal">(Opt.)</span>
                </label>
                <div className="flex items-center gap-1.5 h-[42px] px-2 rounded-xl border border-stone-200 bg-white">
                  <input
                    type="color"
                    value={v.color || "#7b2d8e"}
                    onChange={(e) => updateVariant(i, "color", e.target.value.toUpperCase())}
                    title="Pick shade colour"
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                  {v.color ? (
                    <button
                      type="button"
                      onClick={() => updateVariant(i, "color", "")}
                      className="text-[10px] text-stone-500 hover:text-red-600 font-semibold truncate cursor-pointer"
                      title="Clear colour"
                    >
                      Clear
                    </button>
                  ) : (
                    <span className="text-[11px] text-stone-400 flex items-center gap-1">
                      <Palette className="w-3 h-3" /> None
                    </span>
                  )}
                </div>
              </div>

              {/* Card Link (A, B, C...) */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Card Link
                </label>
                <select
                  value={typeof v.imageIndex === "number" ? String(v.imageIndex) : ""}
                  onChange={(e) =>
                    updateVariant(
                      i,
                      "imageIndex",
                      e.target.value === "" ? undefined : Number(e.target.value)
                    )
                  }
                  className={inputCls}
                >
                  <option value="">All Photos</option>
                  {photoEntries.map((entry) => (
                    <option key={entry.idx} value={String(entry.idx)}>
                      {getCardLabel(entry.idx)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selling Price */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Price (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={v.price}
                  onChange={(e) => updateVariant(i, "price", e.target.value)}
                  placeholder="499"
                  className={inputCls + " font-semibold"}
                />
              </div>

              {/* MRP */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  MRP (₹) <span className="text-stone-400 font-normal">(Opt.)</span>
                </label>
                <input
                  type="number"
                  value={v.mrp}
                  onChange={(e) => updateVariant(i, "mrp", e.target.value)}
                  placeholder="Optional"
                  className={inputCls}
                />
              </div>

              {/* Per-Colour Stock */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Stock <span className="text-stone-400 font-normal">(Opt.)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={v.stock ?? ""}
                  onChange={(e) => updateVariant(i, "stock", e.target.value)}
                  placeholder="Auto"
                  className={inputCls}
                />
              </div>

              {/* Per-Colour Max Purchase Limit */}
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Max Limit <span className="text-stone-400 font-normal">(Opt.)</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={v.maxOrderQuantity ?? ""}
                  onChange={(e) => updateVariant(i, "maxOrderQuantity", e.target.value)}
                  placeholder="Unlim."
                  className={inputCls}
                />
              </div>
            </div>
            {i === 0 && variants.length > 1 && (
              <div className="mt-2 pt-2 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#7b2d8e] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncPriceToAll}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSyncPriceToAll(next);
                      if (next) applyFirstPriceToAll();
                    }}
                    className="w-3.5 h-3.5 accent-[#7b2d8e]"
                  />
                  <span>Auto-apply 1st Price, MRP, Stock &amp; Max Limit to all {variants.length} options below</span>
                </label>
                <button
                  type="button"
                  onClick={applyFirstPriceToAll}
                  className="text-[11px] font-bold text-[#7b2d8e] hover:underline cursor-pointer"
                >
                  Apply to All Now
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="pt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={addVariant}
          className="inline-flex items-center gap-1.5 text-xs text-[#7b2d8e] font-semibold bg-[#f8edf5] hover:bg-[#f2dcec] px-4 py-2 rounded-xl transition shadow-2xs border border-[#7b2d8e]/20 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Another Option
        </button>
        <span className="text-[11px] text-stone-400">
          {variants.length} option{variants.length > 1 ? "s" : ""} configured
        </span>
      </div>
    </div>
  );
};
