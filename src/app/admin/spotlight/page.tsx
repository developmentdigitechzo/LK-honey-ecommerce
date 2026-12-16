"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Sparkles,
  Save,
  Upload,
  Plus,
  Trash2,
  CheckCircle,
  Eye,
  RefreshCw,
  Package,
  Layers,
  Leaf,
  Droplet,
  FlaskConical,
  Flame,
  Heart,
  Award,
} from "lucide-react";
import { SpotlightProductData, SpotlightVariant, SpotlightFeature } from "@/lib/spotlight-store";
import { Product } from "@/types";

export default function AdminSpotlightPage() {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);

  // Store products for quick-load
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");

  // Spotlight form state
  const [formData, setFormData] = useState<SpotlightProductData>({
    enabled: true,
    badge: "OUR SIGNATURE PRODUCT",
    title: "Zuhi Signature Modal Hijab",
    description:
      "Feather-light modal with a soft matte finish and a drape that falls just right.",
    image: "/images/zuhi/cat-modal-hijabs.svg",
    rating: 4.9,
    reviewCount: 184,
    features: [
      { title: "Soft Matte Finish", icon: "sparkles" },
      { title: "Feather Light", icon: "leaf" },
      { title: "Premium Fabric", icon: "award" },
    ],
    variants: [
      { size: "Free Size", mrp: 749, price: 549, isPopular: true },
      { size: "Large (200 x 75 cm)", mrp: 849, price: 649, isPopular: false },
    ],
    trustBadges: {
      securePackagingText: "Secure Packaging",
      freshDeliveryText: "Fast delivery",
    },
  });

  // Fetch initial data
  useEffect(() => {
    async function loadData() {
      try {
        const [spotlightRes, productsRes] = await Promise.all([
          fetch("/api/spotlight"),
          fetch("/api/products"),
        ]);

        if (spotlightRes.ok) {
          const sJson = await spotlightRes.json();
          if (sJson.success && sJson.data) {
            setFormData(sJson.data);
          }
        }

        if (productsRes.ok) {
          const pJson = await productsRes.json();
          if (pJson.products) {
            setProducts(pJson.products);
          }
        }
      } catch (err) {
        console.error("Failed to load spotlight config:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Handle Quick Load from catalog product
  const handleLoadFromCatalog = (productId: string) => {
    setSelectedCatalogId(productId);
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;

    // Build variants from product variants or default
    let newVariants: SpotlightVariant[] = [];
    if (prod.variants && prod.variants.length > 0) {
      newVariants = prod.variants.map((v, i) => ({
        size: v.size || `Pack ${i + 1}`,
        price: v.price || prod.price,
        mrp: v.mrp || prod.mrp || prod.price + 50,
        isPopular: i === 0,
      }));
    } else {
      newVariants = [
        {
          size: prod.weight || "Standard",
          price: prod.price,
          mrp: prod.mrp || prod.originalPrice || prod.price,
          isPopular: true,
        },
      ];
    }

    setFormData((prev) => ({
      ...prev,
      title: prod.name,
      description: prod.description || prev.description,
      image: prod.image || prev.image,
      variants: newVariants,
    }));
  };

  // Image Upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: data,
      });

      const json = await res.json();
      if (json.success && json.url) {
        setFormData((prev) => ({ ...prev, image: json.url }));
      } else {
        alert(json.error || "Failed to upload image");
      }
    } catch (err: any) {
      alert("Image upload error: " + err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  // Save changes
  const handleSave = async () => {
    try {
      setSaving(true);
      setSavedSuccess(false);

      const res = await fetch("/api/spotlight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const json = await res.json();
      if (json.success) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 4000);
      } else {
        alert(json.error || "Failed to save configuration");
      }
    } catch (err: any) {
      alert("Error saving: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Variant operations
  const addVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        { size: "Free Size", price: 499, mrp: 649, isPopular: false },
      ],
    }));
  };

  const removeVariant = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const updateVariant = (index: number, field: keyof SpotlightVariant, value: any) => {
    setFormData((prev) => {
      const next = [...prev.variants];
      next[index] = { ...next[index], [field]: value };
      if (field === "isPopular" && value === true) {
        // Only one popular variant
        next.forEach((v, i) => {
          if (i !== index) v.isPopular = false;
        });
      }
      return { ...prev, variants: next };
    });
  };

  // Feature operations
  const addFeature = () => {
    setFormData((prev) => ({
      ...prev,
      features: [...prev.features, { title: "New Feature", icon: "leaf" }],
    }));
  };

  const removeFeature = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }));
  };

  const updateFeature = (index: number, field: keyof SpotlightFeature, value: any) => {
    setFormData((prev) => {
      const next = [...prev.features];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, features: next };
    });
  };

  if (loading) {
    return (
      <AdminShell title="Signature Product Spotlight">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="w-8 h-8 border-2 border-[#7b2d8e] border-t-transparent rounded-full animate-spin" />
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell title="Signature Product Spotlight">
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        
        {/* Header Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-amber-50 text-[#7b2d8e] border border-amber-200/60">
                <Sparkles className="w-5 h-5 text-[#7b2d8e]" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-stone-900 leading-tight">
                  Home Signature Product Spotlight
                </h1>
                <p className="text-xs text-stone-500">
                  Manage the featured spotlight section displayed directly after the Home Banner.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {savedSuccess && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 animate-fade-in">
                <CheckCircle className="w-4 h-4" />
                Updated on Home Page!
              </span>
            )}

            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] text-white text-sm font-semibold shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </div>

        {/* Section Visibility & Quick Catalog Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Module Toggle */}
          <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-stone-800">Display Section on Home Page</p>
              <p className="text-xs text-stone-500">
                {formData.enabled
                  ? "Section is currently LIVE and visible to customers."
                  : "Section is HIDDEN from customers."}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enabled}
                onChange={(e) => setFormData((p) => ({ ...p, enabled: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7b2d8e]"></div>
            </label>
          </div>

          {/* Quick-Load from Store Catalog */}
          <div className="bg-white p-5 rounded-2xl border border-stone-200/80 shadow-xs">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#7b2d8e]" />
              <span>Load Product from Catalog (One-Click Switch)</span>
            </label>
            <select
              value={selectedCatalogId}
              onChange={(e) => handleLoadFromCatalog(e.target.value)}
              className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-stone-300 bg-stone-50 text-stone-800 focus:outline-none focus:border-[#7b2d8e] transition-colors"
            >
              <option value="">-- Choose a product to auto-fill (Optional) --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.weight} &bull; ₹{p.price})
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* Two-Column Editor: Form Controls on Left, Live Preview on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Form Details (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* General Information Card */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-stone-800 border-b border-stone-100 pb-2 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#7b2d8e]" />
                <span>Product Headline &amp; Story</span>
              </h2>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Eyebrow Badge Label
                </label>
                <input
                  type="text"
                  value={formData.badge}
                  onChange={(e) => setFormData((p) => ({ ...p, badge: e.target.value }))}
                  placeholder="OUR SIGNATURE PRODUCT"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-[#7b2d8e]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Product Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Zuhi Signature Modal Hijab"
                  className="w-full px-3.5 py-2 text-sm font-bold rounded-xl border border-stone-300 focus:outline-none focus:border-[#7b2d8e]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the fabric, feel, drape and why this hijab is your signature pick..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:border-[#7b2d8e]"
                />
              </div>
            </div>

            {/* Product Image Section */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-stone-800 border-b border-stone-100 pb-2 flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#7b2d8e]" />
                <span>Product Showcase Image</span>
              </h2>

              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                  <Image
                    src={formData.image}
                    alt={formData.title}
                    fill
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#f8edf5] text-[#7b2d8e] hover:bg-[#e8d8ec] text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? "Uploading..." : "Upload New Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={formData.image}
                      onChange={(e) => setFormData((p) => ({ ...p, image: e.target.value }))}
                      placeholder="/images/zuhi/cat-modal-hijabs.svg or URL"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-300 font-mono text-stone-600"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Key Features / Pills */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h2 className="text-sm font-bold text-stone-800 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#7b2d8e]" />
                  <span>Key Highlight Pills (3-4 Features)</span>
                </h2>
                <button
                  type="button"
                  onClick={addFeature}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b2d8e] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Feature
                </button>
              </div>

              <div className="space-y-2.5">
                {formData.features?.map((feat, i) => (
                  <div key={i} className="flex items-center gap-2 min-w-0">
                    <select
                      value={feat.icon || "leaf"}
                      onChange={(e) => updateFeature(i, "icon", e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-stone-300 bg-stone-50 min-w-0 max-w-[42%] sm:max-w-none"
                    >
                      <option value="drop">Drop (Soft / Fluid)</option>
                      <option value="leaf">Leaf (Comfort / Breathable)</option>
                      <option value="flask">Flask (Quality Tested)</option>
                      <option value="flame">Flame (Trending)</option>
                      <option value="heart">Heart (Loved)</option>
                      <option value="award">Award (Premium)</option>
                      <option value="sparkles">Sparkles</option>
                    </select>

                    <input
                      type="text"
                      value={feat.title}
                      onChange={(e) => updateFeature(i, "title", e.target.value)}
                      placeholder="e.g. Soft Matte Finish"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg border border-stone-300 font-medium"
                    />

                    <button
                      type="button"
                      onClick={() => removeFeature(i)}
                      className="p-1.5 text-stone-400 hover:text-red-500 rounded-lg hover:bg-stone-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Size Variants & Price Table */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <div>
                  <h2 className="text-sm font-bold text-stone-800 flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#7b2d8e]" />
                    <span>Size Variants &amp; Pricing</span>
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Set price and MRP for each size. Check &quot;Popular&quot; on the best seller.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addVariant}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b2d8e] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Size
                </button>
              </div>

              <div className="space-y-2.5">
                {formData.variants?.map((v, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl border border-stone-200 bg-stone-50/50"
                  >
                    <div className="w-24 shrink-0">
                      <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Size</label>
                      <input
                        type="text"
                        value={v.size}
                        onChange={(e) => updateVariant(i, "size", e.target.value)}
                        placeholder="e.g. Free Size, Peach Pink"
                        className="w-full px-2 py-1 text-xs rounded-lg border border-stone-300 font-bold bg-white"
                      />
                    </div>

                    <div className="w-24 shrink-0">
                      <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">Sale (₹)</label>
                      <input
                        type="number"
                        value={v.price}
                        onChange={(e) => updateVariant(i, "price", Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs rounded-lg border border-stone-300 font-bold text-[#7b2d8e] bg-white"
                      />
                    </div>

                    <div className="w-24 shrink-0">
                      <label className="block text-[10px] text-stone-500 font-semibold mb-0.5">MRP (₹)</label>
                      <input
                        type="number"
                        value={v.mrp || ""}
                        onChange={(e) => updateVariant(i, "mrp", Number(e.target.value))}
                        className="w-full px-2 py-1 text-xs rounded-lg border border-stone-300 bg-white"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 pt-4 sm:pt-3">
                      <label className="flex items-center gap-1 text-xs text-stone-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!v.isPopular}
                          onChange={(e) => updateVariant(i, "isPopular", e.target.checked)}
                          className="rounded text-[#7b2d8e] focus:ring-[#7b2d8e]"
                        />
                        <span className="text-[11px] font-semibold text-stone-700">Popular</span>
                      </label>
                    </div>

                    <div className="ml-auto pt-4 sm:pt-3">
                      <button
                        type="button"
                        onClick={() => removeVariant(i)}
                        className="p-1 text-stone-400 hover:text-red-500 rounded-lg hover:bg-stone-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Trust Badges */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200/80 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-stone-800 border-b border-stone-100 pb-2">
                Trust Indicators
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Badge 1 (Packaging)
                  </label>
                  <input
                    type="text"
                    value={formData.trustBadges?.securePackagingText || ""}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        trustBadges: {
                          ...p.trustBadges!,
                          securePackagingText: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Badge 2 (Delivery)
                  </label>
                  <input
                    type="text"
                    value={formData.trustBadges?.freshDeliveryText || ""}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        trustBadges: {
                          ...p.trustBadges!,
                          freshDeliveryText: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-300"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Live Preview (5 cols) */}
          <div className="lg:col-span-5 sticky top-6 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-3">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#7b2d8e]" />
                  <span>Customer Live Preview</span>
                </span>
                <span className="text-[10px] text-stone-400">Updates as you edit</span>
              </div>

              {/* Mini Interactive Preview Card */}
              <div className="bg-[#f4edf6] border border-[#e5e2d6] rounded-2xl p-4 sm:p-5 text-left relative overflow-hidden">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-[9px] font-bold tracking-wider uppercase mb-2 border border-[#7b2d8e]/25">
                  <Sparkles className="w-2.5 h-2.5 text-[#7b2d8e]" />
                  <span>{formData.badge}</span>
                </div>

                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#201423] leading-tight mb-2">
                  {formData.title}
                </h3>

                <p className="text-stone-600 text-xs leading-relaxed mb-3 line-clamp-2">
                  {formData.description}
                </p>

                {/* Center Image */}
                <div className="relative w-full aspect-square max-w-[180px] mx-auto rounded-xl overflow-hidden bg-white shadow-xs my-3 border border-stone-200/60">
                  <Image
                    src={formData.image}
                    alt={formData.title}
                    fill
                    className="object-cover"
                  />
                </div>

                {/* Feature Pills */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {formData.features?.map((f, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white text-[10px] font-medium text-stone-700 border border-stone-200"
                    >
                      <Leaf className="w-2.5 h-2.5 text-[#7b2d8e]" />
                      {f.title}
                    </span>
                  ))}
                </div>

                {/* Variants Preview */}
                <div className="bg-white rounded-xl p-3 border border-stone-200">
                  <span className="text-[10px] font-bold text-stone-600 uppercase tracking-wider block mb-1.5">
                    Select Size
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                    {formData.variants?.slice(0, 3).map((v, i) => (
                      <div
                        key={i}
                        className={`text-center py-1 px-1 rounded-lg border text-[10px] ${
                          i === 0
                            ? "border-[#7b2d8e] bg-[#f8edf5]/50 text-[#7b2d8e] font-bold"
                            : "border-stone-200 text-stone-600"
                        }`}
                      >
                        <p className="font-bold">{v.size}</p>
                        <p>₹{v.price}</p>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="w-full py-2 rounded-lg bg-[#7b2d8e] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span>Add to Cart</span>
                  </button>
                </div>
              </div>

            </div>

            {/* Quick Hint Card */}
            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-900 leading-relaxed">
              <p className="font-bold mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                How to switch products next week:
              </p>
              <p>
                Simply select a product from the <strong>&quot;Load Product from Catalog&quot;</strong> dropdown above or change the title, image, and sizes. Click <strong>&quot;Save Changes&quot;</strong> and the home page will instantly feature your new item!
              </p>
            </div>
          </div>

        </div>

      </div>
    </AdminShell>
  );
}
