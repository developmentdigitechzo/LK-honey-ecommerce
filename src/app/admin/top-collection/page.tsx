"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Film,
  Image as ImageIcon,
  Upload,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Play,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import type { TopCollectionItem } from "@/lib/top-collection-store";

export default function AdminTopCollectionPage() {
  const [items, setItems] = useState<TopCollectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/top-collection")
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.items)) {
          setItems(data.items);
        } else {
          setError(data.error || "Failed to load Top Collection.");
        }
      })
      .catch(() => setError("Network error while loading Top Collection."))
      .finally(() => setLoading(false));
  }, []);

  const updateSlot = (idx: number, patch: Partial<TopCollectionItem>) => {
    setSaved(false);
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addSlot = () => {
    setSaved(false);
    setItems((prev) => [
      ...prev,
      {
        id: `slot-${Date.now().toString(36)}`,
        title: `Collection Look #${prev.length + 1}`,
        subtitle: "",
        coverImage: "",
        videoUrl: "",
        ctaLink: "/shop",
      },
    ]);
  };

  const removeSlot = (idx: number) => {
    setSaved(false);
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async (
    idx: number,
    field: "coverImage" | "videoUrl",
    file: File | undefined
  ) => {
    if (!file) return;
    const key = `${idx}-${field}`;
    setUploadingSlot(key);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || "Upload failed");
      }
      updateSlot(idx, { [field]: data.url });
    } catch (err: any) {
      setError(err?.message || "Upload failed. Please try again.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch("/api/top-collection", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save Top Collection");
      }
      if (Array.isArray(data.items)) setItems(data.items);
      setSaved(true);
    } catch (err: any) {
      setError(err?.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Top Collection Videos">
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div>
            <h1 className="text-xl font-bold text-[#2d1238] flex items-center gap-2">
              <Film className="w-5 h-5 text-[#7b2d8e]" />
              Top Collection ({items.length} Videos)
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              Ethana video venalum add pannalam (4-ku mela add panna website-la horizontal scroll aagum). Cover image click panna video play aagum.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={addSlot}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7b2d8e]/10 hover:bg-[#7b2d8e]/20 text-[#7b2d8e] text-xs font-bold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Video
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-700"
            >
              Preview Home <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {saved && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Top Collection saved! Home page-la ippo update aayirukkum.</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-16 flex flex-col items-center justify-center gap-3 text-stone-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#7b2d8e]" />
            <p className="text-sm font-medium">Loading Top Collection slots...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {items.map((item, idx) => (
              <div
                key={item.id || idx}
                className="bg-white rounded-2xl border border-stone-200/90 p-5 shadow-2xs space-y-4"
              >
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#7b2d8e]">
                    Video Slot #{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    {item.videoUrl && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        <Play className="w-3 h-3 fill-current" /> Video Ready
                      </span>
                    )}
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSlot(idx)}
                        title="Remove video slot"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Title & Subtitle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateSlot(idx, { title: e.target.value })}
                      placeholder="e.g. Shimmer Organza"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Subtitle (Optional)
                    </label>
                    <input
                      type="text"
                      value={item.subtitle || ""}
                      onChange={(e) => updateSlot(idx, { subtitle: e.target.value })}
                      placeholder="e.g. Festive Drape"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                </div>

                {/* Cover Image */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Cover Pic (Image shown before click)
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-20 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
                      {item.coverImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.coverImage}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-stone-400" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <input
                        type="text"
                        value={item.coverImage}
                        onChange={(e) => updateSlot(idx, { coverImage: e.target.value })}
                        placeholder="/uploads/... or https://..."
                        className="w-full px-3 py-1.5 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-[#7b2d8e]"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer transition-colors">
                        {uploadingSlot === `${idx}-coverImage` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Upload Cover Image
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif"
                          className="hidden"
                          onChange={(e) => handleUpload(idx, "coverImage", e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Video Upload / URL */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Video (MP4 Upload or Instagram / YouTube / Vimeo URL)
                  </label>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={item.videoUrl}
                      onChange={(e) => updateSlot(idx, { videoUrl: e.target.value })}
                      placeholder="/videos/reels/reel-1.mp4 or https://..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-[#7b2d8e]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7b2d8e]/10 hover:bg-[#7b2d8e]/20 text-[#7b2d8e] text-xs font-semibold cursor-pointer transition-colors">
                      {uploadingSlot === `${idx}-videoUrl` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Upload MP4 Video (max 25MB)
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        onChange={(e) => handleUpload(idx, "videoUrl", e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                {/* Optional Collection / Product Link */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Shop Link (Optional, e.g. /shop)
                  </label>
                  <input
                    type="text"
                    value={item.ctaLink || ""}
                    onChange={(e) => updateSlot(idx, { ctaLink: e.target.value })}
                    placeholder="/shop"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Save Bar */}
        {!loading && (
          <div className="bg-white rounded-2xl border border-stone-200/90 shadow-md p-4 sm:p-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !!uploadingSlot}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] disabled:opacity-60 text-white text-sm font-bold shadow-md transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" /> Save Top Collection
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
