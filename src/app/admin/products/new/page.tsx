"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useRouter } from "next/navigation";
import { Upload, Plus, X, Save, ArrowLeft, Loader2, AlertCircle, Trash2, Globe, EyeOff, Lock, Star, Sparkles, Wand2, Check } from "lucide-react";
import Link from "next/link";
import { prepareImageForUpload } from "@/lib/compress-image";
import { AdminVariantEditor, AdminVariantFormItem } from "@/components/admin/AdminVariantEditor";
import { OccasionPicker, saveProductOccasions } from "@/components/admin/OccasionPicker";

/* ── Resize image to compact JPEG base64 for Gemini Vision ── */
async function fileToAiBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const max = 768;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve("");
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    img.src = url;
  });
}

/* ── Field wrapper — defined OUTSIDE component to prevent re-mount on each keystroke ── */
const Field = ({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <div>
    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
      {label}{" "}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const inputCls =
  "w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50/50 text-[#2d1238] focus:outline-none focus:border-[#7b2d8e] focus:bg-white focus:ring-2 focus:ring-[#7b2d8e]/10 transition-all";

interface VariantFormItem {
  size: string;
  price: string;
  mrp: string;
  sku: string;
}

export default function AddProductPage() {
  const router = useRouter();

  /* ── Form state ── */
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [stock, setStock] = useState("50");
  const [hsnCode, setHsnCode] = useState("");
  const [limitEnabled, setLimitEnabled] = useState(false);
  const [maxOrderQuantity, setMaxOrderQuantity] = useState("2");
  const [bulkPricingEnabled, setBulkPricingEnabled] = useState(false);
  const [priceTiers, setPriceTiers] = useState<{ minQty: string; price: string }[]>([
    { minQty: "3", price: "" },
    { minQty: "6", price: "" },
  ]);
  const [status, setStatus] = useState<"Published" | "Unpublished">("Published");
  const [isFeatured, setIsFeatured] = useState(false);
  const [occasionIds, setOccasionIds] = useState<string[]>([]);
  const [occasionsTouched, setOccasionsTouched] = useState(false);
  const [featuredCount, setFeaturedCount] = useState(0);
  const [salesCountMode, setSalesCountMode] = useState<"website" | "manual">("website");
  const [manualSalesCount, setManualSalesCount] = useState<string>("0");
  const [variants, setVariants] = useState<AdminVariantFormItem[]>([
    { size: "", price: "", mrp: "", sku: "" },
  ]);
  const [keyPoints, setKeyPoints] = useState<string[]>([""]);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDesc, setMetaDesc] = useState("");
  const [isMetaTitleCustom, setIsMetaTitleCustom] = useState(false);
  const [isMetaDescCustom, setIsMetaDescCustom] = useState(false);
  const [isNameCustom, setIsNameCustom] = useState(false);
  const [isDescriptionCustom, setIsDescriptionCustom] = useState(false);
  const [isKeyPointsCustom, setIsKeyPointsCustom] = useState(false);
  const [autoWrite, setAutoWrite] = useState(false);
  const [aiWriting, setAiWriting] = useState(false);
  const [aiStatusText, setAiStatusText] = useState("Written by Gemini AI · your manual edits are kept");
  const [aiImageBase64, setAiImageBase64] = useState("");
  const [aiImgPrompt, setAiImgPrompt] = useState("");
  const [aiImgLooks, setAiImgLooks] = useState<string[]>([
    "Clean Studio",
    "Luxury Flat-Lay",
    "Boutique Editorial",
  ]);
  const [aiImgLoading, setAiImgLoading] = useState(false);
  const [aiGeneratedImgs, setAiGeneratedImgs] = useState<
    { id: string; label: string; dataUrl: string; selected: boolean; source: "ai" | "studio" }[]
  >([]);
  const [aiImgNote, setAiImgNote] = useState("");
  const [aiImgError, setAiImgError] = useState("");
  const [aiImgSaving, setAiImgSaving] = useState(false);
  const [videoLinkInput, setVideoLinkInput] = useState("");
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [images, setImages] = useState<{ url: string; preview?: string; aiData?: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [categoriesList, setCategoriesList] = useState<{ id: string; name: string; slug: string }[]>([]);

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.categories)) {
          setCategoriesList(data.categories);
          if (data.categories.length > 0 && !category) {
            setCategory(data.categories[0].name);
          }
        }
      })
      .catch((err) => console.error("Failed to load categories:", err));

    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.products)) {
          const count = data.products.filter((p: any) => p.isFeatured).length;
          setFeaturedCount(count);
        }
      })
      .catch((err) => console.error("Failed to load products for featured count:", err));
  }, []);

  /* ── Auto slug & name change ── */
  const setNameAndSlug = useCallback(
    (val: string, updateMeta = true) => {
      setName(val);
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
      );
      if (updateMeta && !isMetaTitleCustom) {
        setMetaTitle(val);
      }
    },
    [isMetaTitleCustom]
  );

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setIsNameCustom(val.trim().length > 0);
    setNameAndSlug(val, true);
  };

  /* ── Gemini AI Product & SEO Writer ── */
  const runAiWriter = useCallback(
    async (forceRewrite = false, overrideImage?: string) => {
      const imgData = overrideImage ?? aiImageBase64;
      if (name.trim().length < 2 && !imgData) {
        if (forceRewrite) {
          setErrorMessage("Enter a product name or upload a product photo first for Gemini AI.");
        }
        return;
      }
      setAiWriting(true);
      setAiStatusText("Writing with Gemini AI...");
      setErrorMessage("");
      try {
        const res = await fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "product",
            name: name.trim(),
            category,
            categories: categoriesList.map((c) => c.name),
            imageBase64: imgData,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success || !data.draft) {
          throw new Error(data.error || "Gemini AI request failed");
        }
        const d = data.draft;
        if (d.name && (!isNameCustom || !name.trim())) {
          setNameAndSlug(String(d.name), false);
        }
        if (d.category && categoriesList.some((c) => c.name.toLowerCase() === String(d.category).toLowerCase())) {
          const matched = categoriesList.find((c) => c.name.toLowerCase() === String(d.category).toLowerCase());
          if (matched && (forceRewrite || !category)) setCategory(matched.name);
        }
        if (d.description && (forceRewrite || !isDescriptionCustom || !description.trim())) {
          setDescription(String(d.description));
          if (forceRewrite) setIsDescriptionCustom(false);
        }
        if (Array.isArray(d.keyPoints) && d.keyPoints.length > 0 && (forceRewrite || !isKeyPointsCustom || keyPoints.every((k) => !k.trim()))) {
          setKeyPoints(d.keyPoints.map((k: any) => String(k).trim()).filter(Boolean).slice(0, 6));
          if (forceRewrite) setIsKeyPointsCustom(false);
        }
        if (d.metaTitle && (forceRewrite || !isMetaTitleCustom || !metaTitle.trim())) {
          setMetaTitle(String(d.metaTitle));
          if (forceRewrite) setIsMetaTitleCustom(false);
        }
        if (d.metaDescription && (forceRewrite || !isMetaDescCustom || !metaDesc.trim())) {
          setMetaDesc(String(d.metaDescription));
          if (forceRewrite) setIsMetaDescCustom(false);
        }
        setAiStatusText("Written by Gemini AI · your manual edits are kept");
      } catch (err: any) {
        setAiStatusText(err?.message || "Gemini AI unavailable right now");
        if (forceRewrite) setErrorMessage(err?.message || "Gemini AI request failed");
      } finally {
        setAiWriting(false);
      }
    },
    [
      aiImageBase64,
      name,
      category,
      categoriesList,
      isNameCustom,
      isDescriptionCustom,
      description,
      isKeyPointsCustom,
      keyPoints,
      isMetaTitleCustom,
      metaTitle,
      isMetaDescCustom,
      metaDesc,
      setNameAndSlug,
    ]
  );

  // Debounced auto-write when Auto-write toggle is ON and name changes
  useEffect(() => {
    if (!autoWrite) return;
    if (name.trim().length < 3 && !aiImageBase64) return;
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    aiTimerRef.current = setTimeout(() => {
      runAiWriter(false);
    }, 900);
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [autoWrite, name, aiImageBase64]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Variant handlers ── */
  const updateVariant = useCallback(
    (idx: number, key: keyof VariantFormItem, val: string) => {
      setVariants((prev) =>
        prev.map((v, i) => (i === idx ? { ...v, [key]: val } : v))
      );
    },
    []
  );

  const addVariant = () => {
    setVariants((prev) => [...prev, { size: "", price: "", mrp: "", sku: "" }]);
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  /* ── Key Points handlers ── */
  const addKeyPoint = () => {
    setKeyPoints((prev) => [...prev, ""]);
  };

  const updateKeyPoint = (idx: number, val: string) => {
    setKeyPoints((prev) => prev.map((p, i) => (i === idx ? val : p)));
  };

  const removeKeyPoint = (idx: number) => {
    setKeyPoints((prev) => prev.filter((_, i) => i !== idx));
  };

  /* ── Image upload to /api/upload ── */
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setUploading(true);
    setErrorMessage("");

    try {
      for (const rawFile of files) {
        const isVideo = rawFile.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(rawFile.name);
        const file = isVideo ? rawFile : await prepareImageForUpload(rawFile);
        const previewUrl = URL.createObjectURL(file);
        const aiData = isVideo ? "" : await fileToAiBase64(file);
        if (aiData && !aiImageBase64) {
          setAiImageBase64(aiData);
        }
        
        // Immediately show preview in UI without any delay!
        setImages((prev) => [...prev, { url: previewUrl, preview: previewUrl, aiData }]);

        const formData = new FormData();
        formData.append("file", file);

        try {
          const res = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });

          const data = await res.json().catch(() => ({}));
          if (data.success && data.url) {
            setImages((prev) =>
              prev.map((img) =>
                img.preview === previewUrl ? { ...img, url: data.url, preview: previewUrl } : img
              )
            );
          } else {
            // Upload failed: drop the preview so it is not mistaken for a saved image
            setImages((prev) => prev.filter((img) => img.preview !== previewUrl));
            setErrorMessage(`Upload failed for "${file.name}": ${data.error || `server error (${res.status})`}`);
          }
        } catch (singleErr) {
          console.error("Upload error for file:", singleErr);
          setImages((prev) => prev.filter((img) => img.preview !== previewUrl));
          setErrorMessage(`Upload failed for "${file.name}". Check your connection and try again.`);
        }
      }
    } catch (err: any) {
      console.error("Overall upload error:", err);
    } finally {
      setUploading(false);
      // Reset input value so same file can be re-selected if desired
      e.target.value = "";
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setAiImageBase64(next[0]?.aiData || "");
      return next;
    });
  };

  /* ── Built-in Studio Canvas Generator (fast local fallback when Gemini image quota is 0) ── */
  const renderStudioVariation = (
    srcDataUrl: string,
    style: { id: string; label: string; bgTop: string; bgBottom: string; pad: number; zoom: number; tint?: string }
  ): Promise<string> =>
    new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const size = 900;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));

        // Soft studio backdrop gradient
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, style.bgTop);
        grad.addColorStop(1, style.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Subtle radial studio light
        const rad = ctx.createRadialGradient(size * 0.5, size * 0.42, 40, size * 0.5, size * 0.5, size * 0.6);
        rad.addColorStop(0, "rgba(255,255,255,0.55)");
        rad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, size, size);

        // Draw product photo centered with studio framing + soft shadow
        const inner = size - style.pad * 2;
        const r = 36;
        ctx.save();
        ctx.shadowColor = "rgba(45, 18, 56, 0.16)";
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 18;
        ctx.beginPath();
        ctx.roundRect(style.pad, style.pad, inner, inner, r);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(style.pad, style.pad, inner, inner, r);
        ctx.clip();

        const ratio = Math.max(inner / img.width, inner / img.height) * style.zoom;
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        const dx = style.pad + (inner - dw) / 2;
        const dy = style.pad + (inner - dh) / 2;
        ctx.filter = "contrast(1.04) saturate(1.05) brightness(1.02)";
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.filter = "none";

        if (style.tint) {
          ctx.fillStyle = style.tint;
          ctx.fillRect(style.pad, style.pad, inner, inner);
        }
        ctx.restore();

        resolve(canvas.toDataURL("image/png", 0.92));
      };
      img.onerror = () => reject(new Error("Could not load reference image"));
      img.src = srcDataUrl;
    });

  /* ── AI Photo Studio (Generates 3 studio product images below upload) ── */
  const handleGenerateAiImage = async () => {
    const refImg = aiImageBase64 || images[0]?.aiData || images[0]?.preview || images[0]?.url;
    if (!refImg) {
      setAiImgError("Please upload a product photo first.");
      return;
    }
    const chosen = aiImgLooks.length > 0 ? aiImgLooks.slice(0, 3) : ["Clean Studio", "Luxury Flat-Lay", "Boutique Editorial"];
    setAiImgLoading(true);
    setAiImgError("");
    setAiImgNote("");

    const LOOK_PROMPTS: Record<string, string> = {
      "Clean Studio":
        "Clean e-commerce studio photograph of this exact hijab on a soft warm cream background with balanced natural lighting, keeping the exact colour and fabric texture.",
      "Luxury Flat-Lay":
        "Aesthetic boutique flat-lay photograph of this exact hijab neatly folded on warm cream marble with soft shadows, keeping the exact colour and texture.",
      "Boutique Editorial":
        "Luxury boutique studio portrait of a modest female model wearing this exact hijab in soft golden-hour studio lighting, keeping the exact colour and pattern.",
    };

    const STUDIO_FALLBACKS = [
      { id: "clean", label: "Clean Studio", bgTop: "#fdf9fb", bgBottom: "#f4eaf3", pad: 64, zoom: 1.0 },
      { id: "flatlay", label: "Luxury Flat-Lay", bgTop: "#fcf5f2", bgBottom: "#efe2dc", pad: 86, zoom: 1.08, tint: "rgba(255,248,240,0.06)" },
      { id: "editorial", label: "Boutique Editorial", bgTop: "#f9eef6", bgBottom: "#e8d6ec", pad: 52, zoom: 1.12, tint: "rgba(123,45,142,0.04)" },
    ];

    try {
      const results: { id: string; label: string; dataUrl: string; selected: boolean; source: "ai" | "studio" }[] = [];
      let apiFailReason = "";
      const imgPayload = aiImageBase64 || (typeof refImg === "string" && refImg.startsWith("data:") ? refImg : "");

      const aiCalls = await Promise.all(
        chosen.map(async (look, i) => {
          const promptText = aiImgPrompt.trim()
            ? `${aiImgPrompt.trim()} (${look} style)`
            : LOOK_PROMPTS[look] || LOOK_PROMPTS["Clean Studio"];
          try {
            const res = await fetch("/api/admin/ai-image", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ prompt: promptText, name: name.trim(), image: imgPayload || undefined }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success && data.image) {
              return { ok: true as const, id: `ai-${i}`, label: look, dataUrl: data.image };
            }
            return { ok: false as const, error: data?.error || `HTTP ${res.status}` };
          } catch (e: any) {
            return { ok: false as const, error: e?.message || "Network error" };
          }
        })
      );

      for (const r of aiCalls) {
        if (r.ok) {
          results.push({ id: r.id, label: r.label, dataUrl: r.dataUrl, selected: true, source: "ai" });
        } else if (!apiFailReason && r.error) {
          apiFailReason = r.error;
        }
      }

      if (results.length < 3) {
        const needed = 3 - results.length;
        for (let i = 0; i < needed; i++) {
          const preset = STUDIO_FALLBACKS[(results.length + i) % STUDIO_FALLBACKS.length];
          const dataUrl = await renderStudioVariation(refImg, preset);
          results.push({
            id: `studio-${Date.now()}-${i}`,
            label: chosen[results.length] || preset.label,
            dataUrl,
            selected: true,
            source: "studio",
          });
        }
        if (apiFailReason) {
          setAiImgNote(`Built-in Studio mode used (${apiFailReason}). You can still keep any of these 3 studio photos!`);
        }
      }

      setAiGeneratedImgs(results);
    } catch (err: any) {
      setAiImgError(err?.message || "Could not generate images.");
    } finally {
      setAiImgLoading(false);
    }
  };

  const handleUseAiGeneratedImages = async () => {
    const picked = aiGeneratedImgs.filter((g) => g.selected);
    if (picked.length === 0) return;
    setAiImgSaving(true);
    setAiImgError("");
    try {
      const uploadedEntries: { url: string; preview: string; aiData: string }[] = [];
      for (const item of picked) {
        const blob = await (await fetch(item.dataUrl)).blob();
        const file = new File([blob], `zuhi-studio-${Date.now()}.png`, { type: "image/png" });
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && data.url) {
          uploadedEntries.push({ url: data.url, preview: data.url, aiData: item.dataUrl });
        }
      }
      if (uploadedEntries.length === 0) {
        throw new Error("Could not upload generated images.");
      }
      setImages((prev) => [...prev, ...uploadedEntries]);
      setAiGeneratedImgs([]);
    } catch (err: any) {
      setAiImgError(err?.message || "Failed to save generated images.");
    } finally {
      setAiImgSaving(false);
    }
  };

  /* ── Save to /api/products ── */
  const handleSave = async () => {
    if (uploading || images.some((img) => img.url.startsWith("blob:"))) {
      setErrorMessage("Images are still uploading. Please wait a moment for uploads to complete.");
      return;
    }

    if (!name.trim()) {
      setErrorMessage("Please enter a product name.");
      return;
    }

    const firstVar = variants[0];
    const effectivePrice = Number(firstVar?.price);
    const rawFirstMrp = Number(firstVar?.mrp);
    const effectiveMrp = rawFirstMrp > 0 ? rawFirstMrp : 0;
    const effectiveWeight = firstVar?.size?.trim() || "Standard";

    if (!effectivePrice || effectivePrice <= 0) {
      setErrorMessage("Please enter a valid price for the size / colour option.");
      return;
    }
    if (!category) {
      setErrorMessage("Please select a category.");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const cleanVariants = variants
        .filter((v) => v.size.trim() || v.price)
        .map((v) => {
          const vMrp = Number(v.mrp);
          const hasVStock = v.stock !== undefined && String(v.stock).trim() !== "";
          const vStock = hasVStock ? Math.max(0, Math.floor(Number(v.stock) || 0)) : undefined;
          const vMaxLimit =
            v.maxOrderQuantity !== undefined && String(v.maxOrderQuantity).trim() !== ""
              ? Math.floor(Number(v.maxOrderQuantity) || 0)
              : 0;
          return {
            size: v.size.trim() || effectiveWeight,
            price: Number(v.price) || effectivePrice,
            ...(vMrp > 0 ? { mrp: vMrp } : {}),
            ...(vStock !== undefined ? { stock: vStock } : {}),
            ...(vMaxLimit > 0 ? { maxOrderQuantity: vMaxLimit } : {}),
            sku: v.sku.trim(),
            ...(v.color ? { color: v.color } : {}),
            ...(typeof v.imageIndex === "number" ? { imageIndex: v.imageIndex } : {}),
          };
        });

      const hasPerVariantStock = cleanVariants.some((v) => typeof v.stock === "number");
      const computedStock = hasPerVariantStock
        ? cleanVariants.reduce((sum, v) => sum + (typeof v.stock === "number" ? v.stock : 0), 0)
        : Math.max(0, Number(stock) || 0);

      const cleanKeyPoints = keyPoints.map((k) => k.trim()).filter(Boolean);

      const pendingVideo = /^https?:\/\//i.test(videoLinkInput.trim()) ? [videoLinkInput.trim()] : [];
      const finalMediaUrls = [...images.map((img) => img.url), ...pendingVideo];
      const primaryPhoto =
        finalMediaUrls.find(
          (u) => !/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u) && !/(youtube\.com|youtu\.be|instagram\.com|vimeo\.com)/i.test(u)
        ) ||
        finalMediaUrls[0] ||
        "";

      const payload = {
        name: name.trim(),
        slug: slug.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        category,
        description: description.trim(),
        mrp: effectiveMrp,
        price: effectivePrice,
        weight: effectiveWeight,
        stock: computedStock,
        inStock: computedStock > 0,
        status, // "Published" or "Unpublished"
        isFeatured: Boolean(isFeatured),
        salesCountMode,
        manualSalesCount: Math.max(0, parseInt(manualSalesCount, 10) || 0),
        variants:
          cleanVariants.length > 0
            ? cleanVariants
            : [{ size: effectiveWeight, price: effectivePrice, ...(effectiveMrp > 0 ? { mrp: effectiveMrp } : {}) }],
        benefits: cleanKeyPoints,
        hsnCode: hsnCode.trim(),
        maxOrderQuantity: limitEnabled
          ? Math.max(1, Math.floor(Number(maxOrderQuantity) || 1))
          : null,
        priceTiers: bulkPricingEnabled
          ? priceTiers
              .map((t) => ({
                minQty: Math.floor(Number(t.minQty) || 0),
                price: Number(t.price) || 0,
              }))
              .filter((t) => t.minQty >= 2 && t.price > 0)
              .sort((a, b) => a.minQty - b.minQty)
          : [],
        images: finalMediaUrls,
        image: primaryPhoto,
        metaTitle: metaTitle.trim() || name.trim(),
        metaDescription: metaDesc.trim() || description.trim(),
      };

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save product");
      }

      const savedId = data.product?.id;
      if (occasionsTouched && savedId) await saveProductOccasions(savedId, occasionIds);

      setSaved(true);
      setTimeout(() => {
        router.push("/admin/products");
      }, 700);
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred while saving.");
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Add Product">
      <div className="max-w-4xl mx-auto space-y-6 pb-16">
        {/* ── Top Header Bar ── */}
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="p-2.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-500 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-[#2d1238]">Add New Product</h1>
            <p className="text-xs text-stone-500">
              Fill in product information, stock, and size / colour pricing.
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* ── Card 1: Basic Information + Stock ── */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
          <h2 className="font-bold text-[#2d1238] text-base pb-3 border-b border-stone-100 flex items-center justify-between">
            <span>Basic Information</span>
            <span className="text-xs font-normal text-stone-400">Core details &amp; inventory</span>
          </h2>

          {/* ── AI SEO writer bar (Gemini AI) ── */}
          <div className="rounded-2xl border border-stone-200/90 bg-stone-50/50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full border border-[#e7bfd0] bg-[#fdf6f9] text-[#a3266a] flex items-center justify-center shrink-0">
                {aiWriting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#2d1238] leading-tight">AI SEO writer</p>
                <p className="text-xs text-stone-500 mt-0.5 truncate">{aiStatusText}</p>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0 self-end sm:self-center">
              <button
                type="button"
                disabled={aiWriting}
                onClick={() => runAiWriter(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-[#2d1238] shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
              >
                {aiWriting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#7b2d8e]" /> : <Wand2 className="w-3.5 h-3.5 text-[#7b2d8e]" />}
                Rewrite all
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={autoWrite}
                onClick={() => {
                  const next = !autoWrite;
                  setAutoWrite(next);
                  if (next && (name.trim().length >= 2 || aiImageBase64)) {
                    runAiWriter(false);
                  }
                }}
                className="inline-flex items-center gap-2.5 cursor-pointer select-none"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${
                    autoWrite ? "bg-[#7b2d8e]" : "bg-stone-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                      autoWrite ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
                <span className="text-xs font-bold text-[#2d1238]">Auto-write</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Product Name" required>
              <input
                value={name}
                onChange={handleNameChange}
                placeholder="e.g. Mauve Premium Modal Hijab"
                className={inputCls}
              />
            </Field>

            <Field label="Slug (Auto-generated View Only)">
              <div className="relative">
                <input
                  value={slug}
                  readOnly
                  disabled
                  tabIndex={-1}
                  placeholder="auto-generated-from-name"
                  className={inputCls + " font-mono text-xs pl-9 bg-stone-100 text-stone-500 cursor-not-allowed select-none border-stone-200 focus:ring-0 focus:border-stone-200 focus:bg-stone-100"}
                />
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Category" required>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {categoriesList.length > 0 ? (
                  categoriesList.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))
                ) : (
                  <option value="">Create a category first</option>
                )}
              </select>
            </Field>

            {/* Stock Quantity */}
            <Field label="Stock Quantity" required>
              <input
                type="number"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="50"
                className={inputCls}
              />
            </Field>

            {/* HSN Code (Optional) */}
            <Field label="HSN Code (Optional)">
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 04059020"
                className={inputCls}
              />
            </Field>
          </div>

          {/* Max Purchase Limit per Order */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#2d1238]">
                Max Purchase Limit per Order
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Restrict how many units of this product (across all colours/sizes) a customer can buy in one order. Turn OFF for unlimited (up to stock).
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={limitEnabled}
                onClick={() => setLimitEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                  limitEnabled ? "bg-[#7b2d8e]" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    limitEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
              {limitEnabled ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-stone-600">Max:</span>
                  <input
                    type="number"
                    min="1"
                    value={maxOrderQuantity}
                    onChange={(e) => setMaxOrderQuantity(e.target.value)}
                    className="w-20 px-2.5 py-1.5 text-sm font-bold text-center rounded-lg border border-stone-300 bg-white text-[#2d1238] focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>
              ) : (
                <span className="text-xs font-medium text-stone-400">Unlimited</span>
              )}
            </div>
          </div>

          {/* Bulk / Tiered Quantity Pricing */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#2d1238]">
                  Bulk Quantity Pricing (Buy More, Save More)
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Offer lower per-piece prices when customers buy 3+, 6+, etc. (works across all colours of this product).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={bulkPricingEnabled}
                onClick={() => setBulkPricingEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  bulkPricingEnabled ? "bg-[#7b2d8e]" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    bulkPricingEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {bulkPricingEnabled && (
              <div className="space-y-2 pt-2 border-t border-stone-200">
                {priceTiers.map((tier, idx) => (
                  <div key={idx} className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-stone-600 font-medium">Buy</span>
                    <input
                      type="number"
                      min="2"
                      value={tier.minQty}
                      onChange={(e) => {
                        const next = [...priceTiers];
                        next[idx] = { ...next[idx], minQty: e.target.value };
                        setPriceTiers(next);
                      }}
                      placeholder="3"
                      className="w-20 px-2.5 py-1.5 text-sm font-bold text-center rounded-lg border border-stone-300 bg-white text-[#2d1238]"
                    />
                    <span className="text-xs text-stone-600 font-medium">+ pcs → ₹</span>
                    <input
                      type="number"
                      min="1"
                      value={tier.price}
                      onChange={(e) => {
                        const next = [...priceTiers];
                        next[idx] = { ...next[idx], price: e.target.value };
                        setPriceTiers(next);
                      }}
                      placeholder="260"
                      className="w-24 px-2.5 py-1.5 text-sm font-bold text-center rounded-lg border border-stone-300 bg-white text-[#2d1238]"
                    />
                    <span className="text-xs text-stone-500">/ piece</span>
                    {priceTiers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPriceTiers(priceTiers.filter((_, i) => i !== idx))}
                        className="p-1.5 text-stone-400 hover:text-red-500 cursor-pointer"
                        title="Remove tier"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPriceTiers([...priceTiers, { minQty: "", price: "" }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b2d8e] hover:underline cursor-pointer pt-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Another Tier
                </button>
              </div>
            )}
          </div>

          <Field label="Description">
            <textarea
              value={description}
              onChange={(e) => {
                setIsDescriptionCustom(e.target.value.trim().length > 0);
                setDescription(e.target.value);
              }}
              rows={4}
              placeholder="Describe the fabric, feel, size, drape and occasions..."
              className={inputCls + " resize-none"}
            />
          </Field>
        </div>

        {/* ── Card 2: Product Images ── */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <h2 className="font-bold text-[#2d1238] text-base">
              Product Images
            </h2>
            {uploading && (
              <span className="text-xs text-[#7b2d8e] flex items-center gap-1 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading image...
              </span>
            )}
          </div>

          {/* Preview grid */}
          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {images.map((img, i) => {
                const isDirectVideo = /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(img.url);
                const isYt = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i.exec(img.url);
                const isIg = /instagram\.com\/(reel|reels|p|tv)\//i.test(img.url);
                const isVimeo = /vimeo\.com\//i.test(img.url);
                const showVideo = isDirectVideo || !!isYt || isIg || isVimeo;
                return (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-stone-200 group bg-stone-50">
                  {isDirectVideo ? (
                    <video
                      src={img.preview || img.url}
                      muted
                      playsInline
                      preload="metadata"
                      className="object-cover w-full h-full bg-black"
                    />
                  ) : isYt ? (
                    <img
                      src={`https://img.youtube.com/vi/${isYt[1]}/hqdefault.jpg`}
                      alt="YouTube video"
                      className="object-cover w-full h-full bg-black"
                    />
                  ) : isIg || isVimeo ? (
                    <div className={`w-full h-full flex flex-col items-center justify-center text-white text-xs font-bold ${isIg ? "bg-gradient-to-br from-[#833ab4] via-[#fd1d1d] to-[#fcb045]" : "bg-sky-700"}`}>
                      {isIg ? "Instagram Reel" : "Vimeo Video"}
                    </div>
                  ) : (
                    <img
                      src={img.preview || img.url}
                      alt={`Product image ${i + 1}`}
                      className="object-cover w-full h-full"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  {showVideo ? (
                    <span className="absolute bottom-1.5 left-1.5 text-[9px] bg-stone-900/85 text-white px-2 py-0.5 rounded font-bold shadow">
                      Video
                    </span>
                  ) : i === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 text-[9px] bg-[#7b2d8e] text-white px-2 py-0.5 rounded font-bold shadow">
                      Main
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setImages((prev) => {
                          const item = prev[i];
                          const remaining = prev.filter((_, idx) => idx !== i);
                          return [item, ...remaining];
                        });
                      }}
                      className="absolute bottom-1.5 left-1.5 text-[9px] bg-stone-900/80 hover:bg-[#7b2d8e] text-white px-1.5 py-0.5 rounded font-semibold opacity-0 group-hover:opacity-100 transition-opacity shadow cursor-pointer"
                    >
                      Set Main
                    </button>
                  )}
                </div>
                );
              })}
            </div>
          )}

          {/* Upload zone */}
          <label className="border-2 border-dashed border-stone-200 rounded-xl p-6 flex flex-col items-center justify-center gap-2 hover:border-[#7b2d8e] hover:bg-[#f8edf5]/20 transition-all cursor-pointer">
            <div className="w-10 h-10 rounded-full bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-stone-700">
              Click to upload product photos &amp; videos
            </p>
            <p className="text-xs text-stone-400">
              PNG, JPG, WebP (Max 4MB) · MP4, WebM, MOV Videos (Max 25MB)
            </p>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              multiple
              className="hidden"
              onChange={handleImageUpload}
            />
          </label>

          {/* Add Video URL (YouTube, Instagram Reel, Vimeo, MP4) */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={videoLinkInput}
              onChange={(e) => setVideoLinkInput(e.target.value)}
              placeholder="Paste YouTube, Shorts, Instagram Reel or MP4 video link..."
              className={inputCls + " flex-1"}
            />
            <button
              type="button"
              onClick={() => {
                const link = videoLinkInput.trim();
                if (!link) return;
                if (!/^https?:\/\//i.test(link)) {
                  setErrorMessage("Please enter a valid video URL starting with https://");
                  return;
                }
                setImages((prev) => [...prev, { url: link }]);
                setVideoLinkInput("");
                setErrorMessage("");
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f8edf5] hover:bg-[#f0dcec] text-[#7b2d8e] text-xs font-bold border border-[#7b2d8e]/20 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Video Link
            </button>
          </div>

          {/* ── AI Photo Studio (3-Image Studio Generator like Sanjanaa reference) ── */}
          {images.length > 0 && (
            <div className="mt-4 rounded-2xl border border-[#7b2d8e]/20 bg-gradient-to-br from-[#fdf6fb] to-white p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#2d1238]">AI Photo Studio</p>
                    <p className="text-[11px] text-stone-500">
                      Generate 3 studio-ready product variations right below your uploaded photo.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#f8edf5] text-[#7b2d8e] border border-[#7b2d8e]/20">
                  3 Studio Looks
                </span>
              </div>

              {/* 1. Reference Photo + 2. Prompt + Generate button */}
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <div className="w-24 h-24 rounded-xl overflow-hidden border border-stone-200 bg-white shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={images[0]?.preview || images[0]?.url}
                    alt="Reference"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 w-full">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={aiImgPrompt}
                      onChange={(e) => setAiImgPrompt(e.target.value)}
                      placeholder="Optional custom prompt (e.g. pastel cream studio, soft drape)..."
                      className={inputCls + " flex-1 bg-white"}
                    />
                    <button
                      type="button"
                      onClick={handleGenerateAiImage}
                      disabled={aiImgLoading}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold shadow-xs transition disabled:opacity-60 shrink-0 cursor-pointer"
                    >
                      {aiImgLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating 3 images...
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3.5 h-3.5" /> {aiGeneratedImgs.length > 0 ? "Create again" : "Generate 3 Images"}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {aiImgNote && (
                <p className="text-[11px] text-[#7b2d8e] bg-[#f8edf5] px-3 py-2 rounded-xl font-medium">
                  {aiImgNote}
                </p>
              )}
              {aiImgError && <p className="text-xs text-red-600 font-medium">{aiImgError}</p>}

              {/* 4. 3 Generated Output Cards with Tick Selection */}
              {aiGeneratedImgs.length > 0 && (
                <div className="pt-3 border-t border-[#7b2d8e]/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#2d1238]">
                      Tick the ones to keep ({aiGeneratedImgs.filter((g) => g.selected).length} selected)
                    </p>
                    <button
                      type="button"
                      disabled={aiImgSaving || aiGeneratedImgs.filter((g) => g.selected).length === 0}
                      onClick={handleUseAiGeneratedImages}
                      className="px-4 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shadow-xs"
                    >
                      {aiImgSaving
                        ? "Adding..."
                        : `Add Selected (${aiGeneratedImgs.filter((g) => g.selected).length}) to Product`}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {aiGeneratedImgs.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setAiGeneratedImgs((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, selected: !x.selected } : x))
                          )
                        }
                        className={`relative rounded-2xl overflow-hidden border-2 text-left transition cursor-pointer bg-white ${
                          item.selected
                            ? "border-[#7b2d8e] shadow-md"
                            : "border-stone-200 opacity-70 hover:opacity-100"
                        }`}
                      >
                        <div className="aspect-square w-full overflow-hidden bg-stone-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.dataUrl}
                            alt={item.label}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center shadow-sm bg-white/95 border border-stone-200">
                          {item.selected ? (
                            <span className="w-5 h-5 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : (
                            <span className="w-4 h-4 rounded-full border border-stone-300" />
                          )}
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                          <span className="text-xs font-semibold text-[#2d1238] truncate">{item.label}</span>
                          <span className="text-[10px] font-medium text-stone-400 uppercase">
                            {item.source === "ai" ? "AI" : "Studio"}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Card 3: Variant / Sizes & Pricing ── */}
        <AdminVariantEditor
          variants={variants}
          onChange={setVariants}
          images={images}
          inputCls={inputCls}
        />

        {/* ── Card: Key Highlights & Benefits (Key Points) ── */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div>
              <h2 className="font-bold text-[#2d1238] text-base">
                Key Highlights &amp; Benefits (Key Points)
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Add points for product highlights. Only the points you enter here will appear on the view page.
              </p>
            </div>
            <button
              type="button"
              onClick={addKeyPoint}
              className="inline-flex items-center gap-1.5 text-xs text-[#7b2d8e] font-semibold bg-[#f8edf5] px-3.5 py-1.5 rounded-xl hover:bg-[#f2dcec] transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Point
            </button>
          </div>

          <div className="space-y-2.5">
            {keyPoints.map((point, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-400 w-5 text-right">{i + 1}.</span>
                <input
                  value={point}
                  onChange={(e) => {
                    setIsKeyPointsCustom(true);
                    updateKeyPoint(i, e.target.value);
                  }}
                  placeholder="e.g. Breathable modal, Opaque weave, Non-slip"
                  className={inputCls + " flex-1"}
                />
                {keyPoints.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeKeyPoint(i)}
                    className="p-2 rounded-xl text-stone-400 hover:text-red-500 hover:bg-red-50 transition"
                    title="Remove Point"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={addVariant}
              className="inline-flex items-center gap-1.5 text-xs text-[#7b2d8e] font-semibold bg-[#f8edf5] hover:bg-[#f2dcec] px-4 py-2 rounded-xl transition shadow-2xs border border-[#7b2d8e]/20"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Option
            </button>
            <span className="text-[11px] text-stone-400">
              {variants.length} option{variants.length > 1 ? "s" : ""} configured (Unlimited)
            </span>
          </div>
        </div>

        {/* ── Shop by Occasion ── */}
        <OccasionPicker
          productId={undefined}
          value={occasionIds}
          onChange={(ids, byUser) => {
            setOccasionIds(ids);
            if (byUser) setOccasionsTouched(true);
          }}
        />

        {/* ── Featured & Social Proof Settings Card ── */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 border border-amber-200 flex items-center justify-center shrink-0 mt-0.5">
                <Star className={`w-5 h-5 ${isFeatured ? "fill-amber-400" : ""}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-[#2d1238] text-base">
                    Feature on Homepage (Customer Favorites)
                  </h2>
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                    {featuredCount}/4 Selected
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Showcase this item in the "Customer Favorites" section on the homepage. Maximum 4 products allowed.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isFeatured && featuredCount >= 4) {
                  alert("Maximum 4 featured products reached! Please un-feature an existing product first.");
                  return;
                }
                setIsFeatured(!isFeatured);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                isFeatured
                  ? "bg-amber-500 text-white shadow-md hover:bg-amber-600"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              <Star className={`w-4 h-4 ${isFeatured ? "fill-white" : ""}`} />
              {isFeatured ? "Featured Active (Included)" : "Not Featured"}
            </button>
          </div>

          {featuredCount >= 4 && !isFeatured && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              All 4 featured product slots are currently filled. If you want to feature this product, un-feature another product first.
            </p>
          )}

          {/* ── Social Proof / Buyers Count Mode (Website vs Manual) ── */}
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🔥 Buyers Count Display (Social Proof)</span>
                </label>
                <p className="text-xs text-stone-500 mt-0.5">
                  Configure how the &quot;X Bought This Week&quot; badge is calculated for this product on the Homepage.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Option 1: Website (Automatic) */}
              <label
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  salesCountMode === "website"
                    ? "border-[#7b2d8e] bg-[#7b2d8e]/5"
                    : "border-stone-200 hover:border-stone-300 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="salesCountMode"
                  value="website"
                  checked={salesCountMode === "website"}
                  onChange={() => setSalesCountMode("website")}
                  className="mt-0.5 text-[#7b2d8e] focus:ring-[#7b2d8e]"
                />
                <div>
                  <div className="text-xs font-bold text-[#2d1238] flex items-center gap-1.5">
                    <span>🌐 Website (Automatic)</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 font-semibold">Real Orders</span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                    Counts real purchases from website orders placed in the last 7 days (cancelled orders excluded).
                  </p>
                </div>
              </label>

              {/* Option 2: Manual */}
              <label
                className={`relative flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                  salesCountMode === "manual"
                    ? "border-[#7b2d8e] bg-[#7b2d8e]/5"
                    : "border-stone-200 hover:border-stone-300 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="salesCountMode"
                  value="manual"
                  checked={salesCountMode === "manual"}
                  onChange={() => setSalesCountMode("manual")}
                  className="mt-0.5 text-[#7b2d8e] focus:ring-[#7b2d8e]"
                />
                <div>
                  <div className="text-xs font-bold text-[#2d1238] flex items-center gap-1.5">
                    <span>✍️ Manual Override</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">Custom Count</span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                    Type a custom number of buyers to display on the homepage (e.g. 50).
                  </p>
                </div>
              </label>
            </div>

            {/* Manual count input if manual mode is selected */}
            {salesCountMode === "manual" ? (
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-2 mt-2">
                <label className="block text-xs font-bold text-[#8a4b08]">
                  Manual Buyers Count (e.g. 50):
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    value={manualSalesCount}
                    onChange={(e) => setManualSalesCount(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-40 px-3.5 py-2 text-sm font-semibold rounded-lg border border-amber-300 bg-white text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                  <span className="text-xs text-amber-900 font-medium">
                    Preview on Homepage: <strong className="font-bold underline">🔥 {Number(manualSalesCount) || 0}+ Bought This Week</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-[11px] text-stone-600">
                💡 <strong>Website Mode Active:</strong> Whenever customers buy this product online, the live order count will be automatically displayed on the Homepage Customer Favorites card.
              </div>
            )}
          </div>
        </div>

        {/* ── Card 4: SEO Settings ── */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
          <h2 className="font-bold text-[#2d1238] text-base pb-3 border-b border-stone-100">
            SEO Settings
          </h2>
          <div className="space-y-4">
            <Field label="Meta Title">
              <input
                value={metaTitle}
                onChange={(e) => {
                  setIsMetaTitleCustom(true);
                  setMetaTitle(e.target.value);
                }}
                placeholder="SEO page title"
                className={inputCls}
              />
            </Field>
            <Field label="Meta Description">
              <textarea
                value={metaDesc}
                onChange={(e) => {
                  setIsMetaDescCustom(true);
                  setMetaDesc(e.target.value);
                }}
                rows={2}
                placeholder="Brief SEO description..."
                className={inputCls + " resize-none"}
              />
            </Field>
            <p className="text-xs text-stone-400">
              Live URL:{" "}
              <span className="font-mono text-[#7b2d8e]">
                /product/{slug || "your-product-slug"}
              </span>
            </p>
          </div>
        </div>

        {/* ── Action Bar: Publish Status + Cancel + Save Buttons ── */}
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-md p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Publish Status Toggle */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <span className="text-xs font-bold text-stone-700 uppercase tracking-wider shrink-0">
              Status:
            </span>
            <div className="flex bg-stone-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setStatus("Published")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  status === "Published"
                    ? "bg-[#7b2d8e] text-white shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Published
              </button>
              <button
                type="button"
                onClick={() => setStatus("Unpublished")}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  status === "Unpublished"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                Unpublished
              </button>
            </div>
            <span className="text-xs text-stone-500 hidden md:inline">
              {status === "Published" ? (
                <span className="text-emerald-700 font-medium">✓ Visible in Shop &amp; CRM</span>
              ) : (
                <span className="text-amber-700 font-medium">🔒 Hidden from Shop (CRM Only)</span>
              )}
            </span>
          </div>

          {/* Cancel & Save Buttons */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <Link
              href="/admin/products"
              className="px-5 py-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 text-sm font-semibold transition-all"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || saved || uploading}
              className={`inline-flex items-center gap-2 px-7 py-2.5 rounded-xl text-sm font-bold transition-all shadow-md hover:shadow-lg ${
                saved
                  ? "bg-emerald-600 text-white"
                  : "bg-[#7b2d8e] hover:bg-[#5e2170] text-white"
              }`}
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </>
              ) : saved ? (
                "✓ Saved Successfully!"
              ) : (
                <>
                  <Save className="w-4 h-4" /> Save Product
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
