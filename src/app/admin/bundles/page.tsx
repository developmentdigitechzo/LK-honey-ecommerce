"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { prepareImageForUpload } from "@/lib/compress-image";
import type { HijabBundleItem } from "@/lib/bundles-store";
import { parseBundleCardShades } from "@/lib/bundle-shades";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Loader2,
  Save,
  X,
  PackageCheck,
  Sparkles,
} from "lucide-react";

const inputCls =
  "w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50/50 text-[#2d1238] focus:outline-none focus:border-[#7b2d8e] focus:bg-white focus:ring-2 focus:ring-[#7b2d8e]/10 transition-all";

const EMPTY_FORM: Partial<HijabBundleItem> = {
  title: "",
  badge: "10 Hijabs Box",
  packCount: "10 Hijabs",
  shadesIncluded: "",
  description: "",
  price: 0,
  mrp: 0,
  image: "",
  images: [],
  stock: 20,
  status: "Published",
  featured: true,
  maxOrderQuantity: null,
  cardLimits: {},
};

const getCardLabel = (idx: number) => `Card ${String.fromCharCode(65 + idx)}`;

export default function AdminBundlesPage() {
  const [bundles, setBundles] = useState<HijabBundleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<HijabBundleItem> | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [extractingIdx, setExtractingIdx] = useState<number | null>(null);
  const [extractMsg, setExtractMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [syncLimitToAll, setSyncLimitToAll] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bundles", { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.bundles)) setBundles(data.bundles);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Separate optional Cover Image (`editing.image` when distinct from `editing.images[0]`) and Shade Card images (`editing.images` = Card A, Card B, ...)
  const cardImages: string[] = editing
    ? editing.images && editing.images.length > 0
      ? editing.images
      : []
    : [];
  const hasSeparateCover = Boolean(
    editing?.image && (cardImages.length === 0 || editing.image !== cardImages[0])
  );
  const coverImage = hasSeparateCover ? editing?.image || "" : "";

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw || !editing) return;
    setUploading(true);
    setError("");
    try {
      const file = await prepareImageForUpload(raw);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.url) {
        setEditing((prev) => (prev ? { ...prev, image: data.url } : prev));
      } else {
        throw new Error(data.error || "Cover image upload failed");
      }
    } catch (err: any) {
      setError(err.message || "Cover image upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeCoverImage = () => {
    setEditing((prev) => {
      if (!prev) return prev;
      const cards = prev.images && prev.images.length > 0 ? prev.images : [];
      return { ...prev, image: cards[0] || "" };
    });
  };

  const handleCardImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !editing) return;
    setUploading(true);
    setError("");
    try {
      const uploadedUrls: string[] = [];
      for (const raw of files) {
        const file = await prepareImageForUpload(raw);
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (data.success && data.url) {
          uploadedUrls.push(data.url);
        } else {
          throw new Error(data.error || "Image upload failed");
        }
      }
      if (uploadedUrls.length > 0) {
        setEditing((prev) => {
          if (!prev) return prev;
          const prevCards = prev.images && prev.images.length > 0 ? prev.images : [];
          const nextCards = [...prevCards, ...uploadedUrls];
          const hadSeparateCover = Boolean(
            prev.image && (prevCards.length === 0 || prev.image !== prevCards[0])
          );
          const nextLimits = { ...(prev.cardLimits || {}) };
          if (syncLimitToAll && prev.maxOrderQuantity && prev.maxOrderQuantity > 0) {
            nextCards.forEach((_, cIdx) => {
              const lbl = getCardLabel(cIdx);
              if (nextLimits[lbl] === undefined) {
                nextLimits[lbl] = prev.maxOrderQuantity!;
              }
            });
          }
          return {
            ...prev,
            image: hadSeparateCover ? prev.image : nextCards[0] || "",
            images: nextCards,
            cardLimits: nextLimits,
          };
        });
      }
    } catch (err: any) {
      setError(err.message || "Image upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeCardImage = (idx: number) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const prevCards = prev.images && prev.images.length > 0 ? prev.images : [];
      const hadSeparateCover = Boolean(
        prev.image && (prevCards.length === 0 || prev.image !== prevCards[0])
      );
      const nextCards = prevCards.filter((_, i) => i !== idx);
      return {
        ...prev,
        image: hadSeparateCover ? prev.image : nextCards[0] || "",
        images: nextCards,
      };
    });
  };

  const cardShadesMap = editing ? parseBundleCardShades(editing.shadesIncluded) : {};

  const updateCardShades = (cardLabel: string, shadesText: string, prevRaw?: string) => {
    const parsed = parseBundleCardShades(prevRaw !== undefined ? prevRaw : editing?.shadesIncluded);
    delete parsed._default;
    const cleaned = shadesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (cleaned.length > 0) {
      parsed[cardLabel] = cleaned;
    } else {
      delete parsed[cardLabel];
    }
    const keys = Object.keys(parsed).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return keys.map((k) => `${k}: ${parsed[k].join(", ")}`).join("\n");
  };

  const handleExtractShades = async (imageIdx: number, imageUrl: string) => {
    setExtractingIdx(imageIdx);
    setExtractMsg(null);
    setError("");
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
      const extractedNames: string[] = data.shades
        .map((s: { name: string }) => s.name?.trim())
        .filter(Boolean);
      const cardLabel = getCardLabel(imageIdx);
      setEditing((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          shadesIncluded: updateCardShades(cardLabel, extractedNames.join(", "), prev.shadesIncluded),
        };
      });
      setExtractMsg({
        type: "ok",
        text: `${cardLabel}: ${extractedNames.length} shades extracted!`,
      });
    } catch (err: any) {
      const msg = err?.message || "Shade extraction failed";
      setExtractMsg({ type: "err", text: msg });
      setError(msg);
    } finally {
      setExtractingIdx(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !Number(editing.price)) {
      setError("Please enter bundle title and selling price.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/bundles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save");
      setEditing(null);
      await load();
    } catch (err: any) {
      setError(err.message || "Failed to save bundle");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete bundle "${title}"?`)) return;
    await fetch(`/api/bundles?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  };

  return (
    <AdminShell title="Hijab Bundles">
      <div className="max-w-6xl mx-auto space-y-6 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#2d1238]">Hijab Set Bundles (Bulk / Shade Boxes)</h1>
            <p className="text-xs text-stone-500 mt-0.5">
              Create and manage curated hijab shade boxes and bulk sets for your storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError("");
              setExtractMsg(null);
              setEditing({ ...EMPTY_FORM });
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Hijab Bundle
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {error}
          </div>
        )}

        {editing && (
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h2 className="font-bold text-[#2d1238] text-base">
                {editing.id ? "Edit Hijab Bundle" : "Add New Hijab Bundle"}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Bundle Title *</label>
                <input
                  value={editing.title || ""}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="e.g. Special Edition Shades — 10 Hijab Box"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Pack / Box Size</label>
                  <input
                    value={editing.packCount || ""}
                    onChange={(e) => setEditing({ ...editing, packCount: e.target.value })}
                    placeholder="e.g. 10 Hijabs"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Badge</label>
                  <input
                    value={editing.badge || ""}
                    onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                    placeholder="e.g. Chart B • Best Value"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-stone-700">
                  {cardImages.length > 0
                    ? "Shades & Max Limit per Card (Auto-filled on Extract)"
                    : "Shades / Items Included (comma-separated)"}
                </label>
                {cardImages.length > 0 && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7b2d8e] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncLimitToAll}
                      onChange={(e) => setSyncLimitToAll(e.target.checked)}
                      className="rounded text-[#7b2d8e]"
                    />
                    Sync Card A / top limit to all cards
                  </label>
                )}
              </div>
              {cardImages.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {cardImages.map((_, idx) => {
                    const cardLabel = getCardLabel(idx);
                    const val = (cardShadesMap[cardLabel] || []).join(", ");
                    const cardLim = editing.cardLimits?.[cardLabel];
                    return (
                      <div key={cardLabel} className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[#7b2d8e] bg-[#f8edf5] px-2 py-1.5 rounded-lg shrink-0 w-16 text-center">
                          {cardLabel}
                        </span>
                        <input
                          value={val}
                          onChange={(e) =>
                            setEditing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    shadesIncluded: updateCardShades(
                                      cardLabel,
                                      e.target.value,
                                      prev.shadesIncluded
                                    ),
                                  }
                                : prev
                            )
                          }
                          placeholder={`Shades in ${cardLabel}...`}
                          className={inputCls + " py-1.5 text-xs flex-1 min-w-0"}
                        />
                        <input
                          type="number"
                          min={0}
                          title={`Max order limit for ${cardLabel} (blank = unlimited)`}
                          value={cardLim !== null && cardLim !== undefined && cardLim > 0 ? cardLim : ""}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const num = raw === "" ? null : Math.max(0, Math.floor(Number(raw)));
                            const cleanNum = num && num > 0 ? num : null;
                            setEditing((prev) => {
                              if (!prev) return prev;
                              const nextLimits = { ...(prev.cardLimits || {}) };
                              if (syncLimitToAll && idx === 0) {
                                cardImages.forEach((_, cIdx) => {
                                  const lbl = getCardLabel(cIdx);
                                  if (cleanNum) nextLimits[lbl] = cleanNum;
                                  else delete nextLimits[lbl];
                                });
                                return { ...prev, maxOrderQuantity: cleanNum, cardLimits: nextLimits };
                              }
                              if (cleanNum) nextLimits[cardLabel] = cleanNum;
                              else delete nextLimits[cardLabel];
                              return { ...prev, cardLimits: nextLimits };
                            });
                          }}
                          placeholder="∞"
                          className="w-14 px-2 py-1.5 text-xs text-center rounded-xl border border-stone-200 bg-stone-50/50 text-[#2d1238] focus:outline-none focus:border-[#7b2d8e] focus:bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <input
                  value={editing.shadesIncluded || ""}
                  onChange={(e) => setEditing({ ...editing, shadesIncluded: e.target.value })}
                  placeholder="e.g. Dusty Blue, Pearl Grey, Plum, Orchid Pink, Mauve, Wine, Aubergine, Taupe, Rose Pink, Lilac Grey"
                  className={inputCls}
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={editing.description || ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Describe the fabric, box contents, and why customers will love buying this bundle..."
                className={inputCls + " resize-none"}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Selling Price (₹) *</label>
                <input
                  type="number"
                  value={editing.price || ""}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">MRP (₹)</label>
                <input
                  type="number"
                  value={editing.mrp || ""}
                  onChange={(e) => setEditing({ ...editing, mrp: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Stock</label>
                <input
                  type="number"
                  value={editing.stock ?? 20}
                  onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Max Limit / Card
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={
                    editing.maxOrderQuantity !== null &&
                    editing.maxOrderQuantity !== undefined &&
                    editing.maxOrderQuantity > 0
                      ? editing.maxOrderQuantity
                      : ""
                  }
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const num = raw === "" ? null : Math.max(0, Math.floor(Number(raw)));
                    const cleanNum = num && num > 0 ? num : null;
                    setEditing((prev) => {
                      if (!prev) return prev;
                      if (!syncLimitToAll) {
                        return { ...prev, maxOrderQuantity: cleanNum };
                      }
                      const nextLimits: Record<string, number | null> = {};
                      if (cleanNum) {
                        cardImages.forEach((_, cIdx) => {
                          nextLimits[getCardLabel(cIdx)] = cleanNum;
                        });
                      }
                      return { ...prev, maxOrderQuantity: cleanNum, cardLimits: nextLimits };
                    });
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
                <select
                  value={editing.status || "Published"}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as "Published" | "Unpublished" })}
                  className={inputCls}
                >
                  <option value="Published">Published</option>
                  <option value="Unpublished">Unpublished</option>
                </select>
              </div>
            </div>

            <div className="space-y-4 pt-3 border-t border-stone-100">
              {/* 1. Optional Cover Image */}
              <div className="p-3.5 rounded-xl bg-stone-50/70 border border-stone-200/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {coverImage ? (
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-stone-200 group shrink-0 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverImage} alt="Cover" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={removeCoverImage}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow cursor-pointer"
                        title="Remove Cover Image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : null}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700">
                      Cover Image <span className="text-stone-400 font-normal">(Optional)</span>
                    </label>
                    <p className="text-[11px] text-stone-400">
                      Cover image kudukalana, automatically <strong>Card A</strong> cover-aa display aagum.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[#7b2d8e]" />}
                  {coverImage ? "Change Cover Image" : "Upload Cover Image"}
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
                </label>
              </div>

              {/* 2. Shade Card Images (Card A, Card B, Card C...) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Shade Card Images (Card A, Card B, Card C, ...)
                  </label>
                  <p className="text-[11px] text-stone-400">
                    Upload shade card images below — Card A, Card B, Card C... nu label aagi AI shade extraction-ku varum.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[#7b2d8e]" />}
                  {uploading ? "Uploading..." : "Upload Card Images"}
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handleCardImagesUpload} />
                </label>
              </div>

              {cardImages.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-3">
                  {cardImages.map((imgUrl, idx) => {
                    const cardLabel = getCardLabel(idx);
                    return (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative aspect-square rounded-xl overflow-hidden border border-stone-200 group bg-stone-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={cardLabel}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeCardImage(idx)}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow cursor-pointer"
                          title={`Remove ${cardLabel}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <span className="absolute bottom-1.5 left-1.5 text-[9px] px-2 py-0.5 rounded font-bold shadow bg-stone-900/85 text-white">
                          {cardLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {cardImages.length > 0 && (
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#f8edf5] to-[#fdf7f9] border border-[#7b2d8e]/20 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#2d1238]">
                    <Sparkles className="w-4 h-4 text-[#7b2d8e]" />
                    <span>Auto-Extract Shades from Card Image (AI)</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {cardImages.map((imgUrl, idx) => {
                      const cardLabel = getCardLabel(idx);
                      const busy = extractingIdx === idx;
                      return (
                        <button
                          key={`extract-${idx}`}
                          type="button"
                          disabled={extractingIdx !== null}
                          onClick={() => handleExtractShades(idx, imgUrl)}
                          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#7b2d8e] hover:text-white text-[#2d1238] border border-stone-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-60"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgUrl}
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-4 pt-2 border-t border-stone-100">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                    className="rounded text-[#7b2d8e]"
                  />
                  Highlight on Homepage CTA
                </label>

                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Saving..." : "Save Bundle"}
                </button>
              </div>
            </div>
          </form>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-stone-400">Loading bundles...</div>
        ) : bundles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
            <PackageCheck className="w-10 h-10 text-[#7b2d8e] mx-auto" />
            <p className="text-sm font-semibold text-stone-700">No hijab bundles added yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {bundles.map((b) => (
              <div key={b.id} className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
                <div className="relative aspect-[4/3] bg-stone-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.image} alt={b.title} className="w-full h-full object-cover" />
                  <span
                    className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      b.status === "Published" ? "bg-emerald-600 text-white" : "bg-stone-700 text-white"
                    }`}
                  >
                    {b.status}
                  </span>
                  {b.featured && (
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#7b2d8e] text-white inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Homepage
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    {b.packCount && <p className="text-[11px] font-bold uppercase tracking-wider text-[#a3266a]">{b.packCount}</p>}
                    <h3 className="font-bold text-[#2d1238] text-base mt-0.5">{b.title}</h3>
                    {b.shadesIncluded && (
                      <p className="text-xs text-stone-500 mt-1 line-clamp-2">{b.shadesIncluded}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                    <div>
                      <span className="font-bold text-lg text-[#6c1d4a]">₹{b.price}</span>
                      {b.mrp > b.price && <s className="ml-2 text-xs text-stone-400">₹{b.mrp}</s>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setExtractMsg(null);
                          setEditing({
                            ...b,
                            images: b.images && b.images.length > 0 ? b.images : b.image ? [b.image] : [],
                          });
                        }}
                        className="p-2 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b.id, b.title)}
                        className="p-2 rounded-lg border border-stone-200 text-red-500 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
