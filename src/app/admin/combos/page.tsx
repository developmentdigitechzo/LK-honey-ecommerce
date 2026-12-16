"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Boxes,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Layers,
  IndianRupee,
  Eye,
  RefreshCw,
  Upload,
  Lock,
  Globe,
  EyeOff,
  Star,
} from "lucide-react";
import { ComboItem } from "@/lib/combos-store";
import { prepareImageForUpload } from "@/lib/compress-image";

const MAX_FEATURED = 4;

export default function AdminCombosPage() {
  const [combos, setCombos] = useState<ComboItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Modal / Editor state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<ComboItem>>({
    title: "",
    slug: "",
    badge: "",
    description: "",
    includedItems: "",
    price: 0,
    mrp: 0,
    image: "/images/zuhi/cat-modal-hijabs.svg",
    images: [],
    stock: 50,
    hsnCode: "",
    benefits: [""],
    inStock: true,
    status: "Published",
    featured: false,
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCombos = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/combos");
      const data = await res.json();
      if (data.success && Array.isArray(data.combos)) {
        setCombos(data.combos);
      }
    } catch (err) {
      console.error("Failed to load combos:", err);
      showToast("Failed to load combos", "error");
    } finally {
      setLoading(false);
    }
  };

  // Master switch: show / hide the Combos feature on the website (Homepage + Shop)
  const [combosVisible, setCombosVisible] = useState(true);
  const [togglingVisible, setTogglingVisible] = useState(false);

  const fetchVisibility = async () => {
    try {
      const res = await fetch("/api/combos/visibility", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setCombosVisible(data.visible !== false);
    } catch (err) {
      console.error("Failed to load combos visibility:", err);
    }
  };

  const toggleCombosVisible = async () => {
    const next = !combosVisible;
    setTogglingVisible(true);
    try {
      const res = await fetch("/api/combos/visibility", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visible: next }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to update");
      setCombosVisible(next);
      showToast(next ? "Combos are now visible on the website" : "Combos are now hidden on the website");
    } catch (err: any) {
      showToast(err.message || "Failed to update", "error");
    } finally {
      setTogglingVisible(false);
    }
  };

  useEffect(() => {
    fetchCombos();
    fetchVisibility();
  }, []);

  // Auto-generate slug from title (Non-editable)
  const handleTitleChange = (title: string) => {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setFormData((prev) => ({
      ...prev,
      title,
      slug,
    }));
  };

  // Multiple image upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const rawFile of files) {
        const file = await prepareImageForUpload(rawFile);
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/upload", {
          method: "POST",
          body,
        });
        const data = await res.json().catch(() => ({}));
        if (data.url) {
          uploadedUrls.push(data.url);
        } else {
          showToast(`Upload failed for "${file.name}": ${data.error || `server error (${res.status})`}`, "error");
        }
      }

      if (uploadedUrls.length > 0) {
        setFormData((prev) => {
          const currentImages = Array.isArray(prev.images) && prev.images.length > 0
            ? [...prev.images]
            : (prev.image ? [prev.image] : []);
          const merged = [...currentImages, ...uploadedUrls];
          return {
            ...prev,
            images: merged,
            image: merged[0] || prev.image,
          };
        });
        showToast(`${uploadedUrls.length} image(s) uploaded successfully!`);
      }
    } catch (err) {
      console.error("Upload error:", err);
      showToast("Failed to upload image(s)", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.images) && prev.images.length > 0
        ? [...prev.images]
        : (prev.image ? [prev.image] : []);
      const updated = current.filter((_, i) => i !== indexToRemove);
      return {
        ...prev,
        images: updated,
        image: updated[0] || "/images/zuhi/cat-modal-hijabs.svg",
      };
    });
  };

  const handleSetPrimaryImage = (index: number) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.images) && prev.images.length > 0
        ? [...prev.images]
        : (prev.image ? [prev.image] : []);
      if (index >= 0 && index < current.length) {
        const selected = current[index];
        const rest = current.filter((_, i) => i !== index);
        const reordered = [selected, ...rest];
        return {
          ...prev,
          images: reordered,
          image: selected,
        };
      }
      return prev;
    });
  };

  // Key Points helpers
  const handleAddKeyPoint = () => {
    setFormData((prev) => ({
      ...prev,
      benefits: [...(prev.benefits || []), ""],
    }));
  };

  const handleUpdateKeyPoint = (index: number, val: string) => {
    setFormData((prev) => {
      const list = [...(prev.benefits || [])];
      list[index] = val;
      return { ...prev, benefits: list };
    });
  };

  const handleRemoveKeyPoint = (index: number) => {
    setFormData((prev) => {
      const list = (prev.benefits || []).filter((_, i) => i !== index);
      return { ...prev, benefits: list.length > 0 ? list : [""] };
    });
  };

  const openCreateModal = () => {
    setEditingId(null);
    setFormData({
      title: "",
      slug: "",
      badge: "",
      description: "",
      includedItems: "",
      price: 0,
      mrp: 0,
      image: "/images/zuhi/cat-modal-hijabs.svg",
      images: [],
      stock: 50,
      hsnCode: "",
      benefits: [""],
      inStock: true,
      status: "Published",
      featured: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (combo: ComboItem) => {
    setEditingId(combo.id);
    const imagesList = Array.isArray(combo.images) && combo.images.length > 0
      ? combo.images
      : (combo.image ? [combo.image] : []);
    const normStatus = combo.status === "Unpublished" || combo.status === "draft" ? "Unpublished" : "Published";
    const benefitsList = Array.isArray(combo.benefits) && combo.benefits.length > 0
      ? combo.benefits
      : (combo.includedItems ? combo.includedItems.split("+").map((s) => s.trim()).filter(Boolean) : [""]);

    setFormData({
      ...combo,
      description: combo.description || "",
      images: imagesList,
      image: imagesList[0] || combo.image || "/images/zuhi/cat-modal-hijabs.svg",
      stock: combo.stock !== undefined ? combo.stock : 50,
      hsnCode: combo.hsnCode || "",
      benefits: benefitsList.length > 0 ? benefitsList : [""],
      status: normStatus,
      featured: normStatus === "Published" && Boolean(combo.featured),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.price) {
      showToast("Please provide Title and Combo Price", "error");
      return;
    }

    try {
      setSaving(true);
      const method = editingId ? "PUT" : "POST";
      const imagesList = Array.isArray(formData.images) && formData.images.length > 0
        ? formData.images
        : (formData.image ? [formData.image] : ["/images/zuhi/cat-modal-hijabs.svg"]);

      const stockNum = formData.stock !== undefined ? Math.max(0, Number(formData.stock)) : 50;
      const statusNorm = formData.status === "Unpublished" || formData.status === "draft" ? "Unpublished" : "Published";
      const cleanBenefits = (formData.benefits || []).map((b) => b.trim()).filter(Boolean);

      const payload = {
        ...formData,
        id: editingId || `combo-${Date.now()}`,
        image: imagesList[0] || "/images/zuhi/cat-modal-hijabs.svg",
        images: imagesList,
        stock: stockNum,
        inStock: stockNum > 0,
        status: statusNorm,
        hsnCode: formData.hsnCode || "",
        benefits: cleanBenefits,
        featured: statusNorm === "Published" && Boolean(formData.featured),
      };

      const res = await fetch("/api/combos", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        showToast(editingId ? "Combo updated successfully!" : "New combo created successfully!");
        setModalOpen(false);
        fetchCombos();
      } else {
        showToast(data.error || "Failed to save combo", "error");
      }
    } catch (err) {
      console.error("Save error:", err);
      showToast("Network error saving combo", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;
    try {
      const res = await fetch(`/api/combos?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        showToast(`"${title}" deleted successfully`);
        setCombos((prev) => prev.filter((c) => c.id !== id));
      } else {
        showToast(data.error || "Failed to delete combo", "error");
      }
    } catch (err) {
      console.error("Delete error:", err);
      showToast("Error deleting combo", "error");
    }
  };

  const toggleStatus = async (combo: ComboItem) => {
    const isCurrentlyPublished = combo.status === "Published" || combo.status === "active";
    const nextStatus: "Published" | "Unpublished" = isCurrentlyPublished ? "Unpublished" : "Published";
    try {
      const res = await fetch("/api/combos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...combo, status: nextStatus, featured: false }),
      });
      const data = await res.json();
      if (data.success) {
        setCombos((prev) =>
          prev.map((c) => (c.id === combo.id ? { ...c, status: nextStatus, featured: false } : c))
        );
        showToast(`Status updated to ${nextStatus}`);
      }
    } catch (err) {
      showToast("Failed to toggle status", "error");
    }
  };

  // Homepage "featured" slots (max 4)
  const isPublishedCombo = (c: ComboItem) => c.status === "Published" || c.status === "active";
  const featuredTotal = combos.filter((c) => isPublishedCombo(c) && c.featured).length;
  const featuredOthers = combos.filter((c) => isPublishedCombo(c) && c.featured && c.id !== editingId).length;
  const featuredCount = modalOpen ? featuredOthers + (formData.featured ? 1 : 0) : featuredTotal;

  const toggleFeatured = async (combo: ComboItem) => {
    if (!isPublishedCombo(combo)) {
      showToast("Publish this combo first to feature it on the homepage.", "error");
      return;
    }
    const next = !combo.featured;
    if (next && featuredTotal >= MAX_FEATURED) {
      showToast(`Maximum ${MAX_FEATURED} featured combos reached! Un-feature one first.`, "error");
      return;
    }
    try {
      const res = await fetch("/api/combos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...combo, featured: next }),
      });
      const data = await res.json();
      if (data.success) {
        setCombos((prev) => prev.map((c) => (c.id === combo.id ? { ...c, featured: next } : c)));
        showToast(next ? "Combo will show on the homepage" : "Combo removed from the homepage");
      } else {
        showToast(data.error || "Failed to update featured", "error");
      }
    } catch {
      showToast("Failed to update featured", "error");
    }
  };

  return (
    <AdminShell title="Combo Offers & Value Bundles">
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Toast Alert */}
        {toast && (
          <div
            className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold transition-all ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-300 text-[#7b2d8e]"
                : "bg-red-50 border-red-300 text-red-700"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-[#7b2d8e]" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Top Header Card */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#7b2d8e] text-xs font-bold uppercase tracking-wider">
              <Boxes className="w-3.5 h-3.5" />
              <span>Catalog &amp; Storefront Deals</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">
              Combo Packs &amp; Value Offers
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm">
              Create combo bundles. All published combos show in Shop; only the ones you feature (max 4) show on the Homepage.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={combosVisible}
              onClick={toggleCombosVisible}
              disabled={togglingVisible}
              title={combosVisible ? "Combos are shown on the website. Click to hide." : "Combos are hidden on the website. Click to show."}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-stone-200 hover:border-[#7b2d8e]/40 transition-colors disabled:opacity-60"
            >
              <span className="text-xs font-bold text-stone-700">
                Show on website: {combosVisible ? "ON" : "OFF"}
              </span>
              <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${combosVisible ? "bg-[#7b2d8e]" : "bg-stone-300"}`}>
                <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${combosVisible ? "translate-x-5" : ""}`} />
              </span>
            </button>
            <button
              onClick={fetchCombos}
              className="p-2.5 rounded-xl border border-stone-200 text-stone-600 hover:text-[#7b2d8e] hover:border-[#7b2d8e]/40 transition-colors"
              title="Refresh Combos"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#40124b] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Combo</span>
            </button>
          </div>
        </div>

        {!combosVisible && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-semibold">
            <EyeOff className="w-4 h-4 shrink-0" />
            <span>Combos are hidden on the website (Homepage section and Shop combos). Turn the switch on to show them again.</span>
          </div>
        )}

        {/* Combos Grid */}
        {loading ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-stone-200/80 shadow-xs">
            <div className="w-10 h-10 border-3 border-[#7b2d8e] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-stone-500 text-sm font-medium">Loading combo packs...</p>
          </div>
        ) : combos.length === 0 ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-dashed border-stone-300 shadow-xs space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#7b2d8e] flex items-center justify-center mx-auto">
              <Boxes className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-stone-800">No Combos Yet</h3>
              <p className="text-stone-500 text-xs sm:text-sm mt-1 max-w-sm mx-auto">
                Create your first curated gift set to display on the Homepage and Shop filter.
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Combo</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {combos.map((combo) => {
              const savings = combo.mrp > combo.price ? combo.mrp - combo.price : 0;
              const discountPercent =
                combo.mrp > combo.price ? Math.round(((combo.mrp - combo.price) / combo.mrp) * 100) : 0;

              return (
                <div
                  key={combo.id}
                  className="bg-white rounded-3xl border border-stone-200/80 hover:border-[#7b2d8e]/40 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                >
                  {/* Top Image Preview & Badges */}
                  <div className="relative aspect-[16/10] bg-stone-100 overflow-hidden">
                    <Image
                      src={combo.image || "/images/zuhi/cat-modal-hijabs.svg"}
                      alt={combo.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {/* Discount badge */}
                    {combo.badge && (
                      <span className="absolute top-3 left-3 bg-[#7b2d8e] text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-md">
                        {combo.badge}
                      </span>
                    )}

                    {/* Status Pill */}
                    <button
                      onClick={() => toggleStatus(combo)}
                      className={`absolute top-3 right-3 text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs backdrop-blur-md transition-colors cursor-pointer ${
                        combo.status === "Published" || combo.status === "active"
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {combo.status === "Published" || combo.status === "active" ? "Published" : "Unpublished"}
                    </button>

                    {combo.featured && isPublishedCombo(combo) && (
                      <span className="absolute bottom-3 left-3 bg-amber-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                        <Star className="w-3 h-3 fill-white" /> On Homepage
                      </span>
                    )}

                    {/* Savings overlay badge */}
                    {savings > 0 && (
                      <span className="absolute bottom-3 right-3 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                        Save ₹{savings} ({discountPercent}%)
                      </span>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <h3 className="font-serif text-lg font-bold text-[#2d1238] line-clamp-1">
                        {combo.title}
                      </h3>

                      {/* Included Items Pill */}
                      {combo.includedItems && (
                        <div className="bg-[#fdf8fa] p-2.5 rounded-xl border border-stone-200/80 text-xs text-stone-700">
                          <p className="text-[10px] uppercase tracking-wider font-bold text-emerald-800 mb-0.5">
                            Items Included:
                          </p>
                          <p className="line-clamp-2 leading-relaxed text-[11px]">
                            {combo.includedItems}
                          </p>
                        </div>
                      )}

                      <p className="text-xs text-stone-500 line-clamp-2">
                        {combo.description}
                      </p>
                    </div>

                    {/* Price and Actions */}
                    <div className="pt-3 border-t border-stone-150 flex items-center justify-between">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-lg text-[#7b2d8e]">
                            ₹{combo.price}
                          </span>
                          {combo.mrp > combo.price && (
                            <span className="text-xs text-stone-400 line-through">
                              ₹{combo.mrp}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] mt-0.5">
                          <span className={combo.stock && combo.stock > 0 ? "text-emerald-700 font-semibold" : "text-red-500 font-semibold"}>
                            Stock: {combo.stock ?? (combo.inStock ? 50 : 0)}
                          </span>
                          {combo.hsnCode && (
                            <>
                              <span className="text-stone-300">•</span>
                              <span className="text-stone-500 font-mono">HSN: {combo.hsnCode}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => toggleFeatured(combo)}
                          className={`p-2 rounded-xl transition-colors ${combo.featured && isPublishedCombo(combo) ? "text-amber-500 bg-amber-50" : "text-stone-400 hover:text-amber-500 hover:bg-amber-50"}`}
                          title={combo.featured ? "Remove from Homepage" : "Feature on Homepage"}
                        >
                          <Star className={`w-4 h-4 ${combo.featured && isPublishedCombo(combo) ? "fill-amber-400" : ""}`} />
                        </button>
                        <button
                          onClick={() => openEditModal(combo)}
                          className="p-2 rounded-xl text-stone-600 hover:text-[#7b2d8e] hover:bg-emerald-50 transition-colors"
                          title="Edit Combo"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(combo.id, combo.title)}
                          className="p-2 rounded-xl text-stone-600 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete Combo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal: Add / Edit Combo */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-2xl w-full border border-stone-200 shadow-2xl overflow-hidden my-8">
              {/* Modal Header */}
              <div className="px-6 py-5 bg-[#fcfafd] border-b border-stone-200/80 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#7b2d8e] flex items-center justify-center">
                    <Boxes className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[#2d1238]">
                      {editingId ? "Edit Combo Offer" : "Create New Combo Offer"}
                    </h2>
                    <p className="text-stone-500 text-xs">
                      Set pricing, included bundle products, and promotional badges.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                {/* Title */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700">
                    Combo Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title || ""}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Everyday Modal Hijab Combo"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>

                {/* Slug & Badge */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700 flex items-center justify-between">
                      <span>URL Slug</span>
                      <span className="text-[10px] text-stone-400 font-normal">Auto-generated</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.slug || ""}
                        readOnly
                        tabIndex={-1}
                        placeholder="auto-generated-from-title"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-100 text-stone-500 text-xs font-mono cursor-not-allowed select-none focus:outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400">
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      Promotional Badge
                    </label>
                    <input
                      type="text"
                      value={formData.badge || ""}
                      onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
                      placeholder="e.g. Save ₹200 • Best Value"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                </div>

                {/* Included Items Details */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700">
                    Included Products in Combo (Summary) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.includedItems || ""}
                    onChange={(e) => setFormData({ ...formData, includedItems: e.target.value })}
                    placeholder="e.g. 2 Modal Hijabs + Magnetic Pin Set"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>

                {/* Prices: Offer Price & MRP */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      Combo Offer Price (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={formData.price || ""}
                      onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                      placeholder="1099"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm font-bold text-[#7b2d8e] focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      Original Total MRP (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.mrp || ""}
                      onChange={(e) => setFormData({ ...formData, mrp: Number(e.target.value) })}
                      placeholder="1327"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                </div>

                {/* Stock Quantity & HSN Code (Matching Image 3) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      Stock Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.stock !== undefined ? formData.stock : 50}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setFormData({
                          ...formData,
                          stock: val,
                          inStock: val > 0,
                        });
                      }}
                      placeholder="50"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm font-semibold focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      HSN Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={formData.hsnCode || ""}
                      onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                      placeholder="e.g. 04059020"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={formData.description || ""}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe this combo: fabrics, shades, who it suits and why it is great value..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>

                {/* Feature on Homepage (max 4) */}
                <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                          <Star className={`w-4 h-4 text-amber-500 ${formData.featured ? "fill-amber-400" : ""}`} />
                          Feature on Homepage
                        </label>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                          {featuredCount}/{MAX_FEATURED} Selected
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Only featured combos appear on the homepage (max {MAX_FEATURED}). All published combos still show in Shop.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (formData.status === "Unpublished") {
                          showToast("Set status to Published to feature this combo.", "error");
                          return;
                        }
                        if (!formData.featured && featuredOthers >= MAX_FEATURED) {
                          showToast(`Maximum ${MAX_FEATURED} featured combos reached! Un-feature another combo first.`, "error");
                          return;
                        }
                        setFormData({ ...formData, featured: !formData.featured });
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                        formData.featured
                          ? "bg-amber-500 text-white shadow-md hover:bg-amber-600"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                      }`}
                    >
                      <Star className={`w-4 h-4 ${formData.featured ? "fill-white" : ""}`} />
                      {formData.featured ? "Featured (On Homepage)" : "Not Featured"}
                    </button>
                  </div>
                  {featuredOthers >= MAX_FEATURED && !formData.featured && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      All {MAX_FEATURED} homepage slots are filled. Un-feature another combo to feature this one.
                    </p>
                  )}
                </div>

                {/* Key Highlights & Benefits (Key Points) */}
                <div className="space-y-2.5 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-stone-700 block">
                        Key Highlights &amp; Benefits (Key Points)
                      </label>
                      <p className="text-[11px] text-stone-500">
                        Points displayed on product detail page with green checkmarks
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddKeyPoint}
                      className="inline-flex items-center gap-1 text-xs text-[#7b2d8e] font-bold bg-[#f8edf5] hover:bg-[#f2dcec] px-3 py-1.5 rounded-xl transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Point
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(formData.benefits && formData.benefits.length > 0 ? formData.benefits : [""]).map((point, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-400 w-5 text-right">{i + 1}.</span>
                        <input
                          type="text"
                          value={point}
                          onChange={(e) => handleUpdateKeyPoint(i, e.target.value)}
                          placeholder="e.g. Gift-ready box, Mix & match shades"
                          className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#7b2d8e]"
                        />
                        {(formData.benefits?.length || 0) > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveKeyPoint(i)}
                            className="p-2 rounded-xl text-stone-400 hover:text-red-500 hover:bg-red-50 transition cursor-pointer"
                            title="Remove Point"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Image Upload & Multiple Photos */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                      <span>Combo Photos</span>
                      <span className="text-[10px] text-stone-400 font-normal">(Multiple photos can be added)</span>
                    </label>
                    {uploading && (
                      <span className="text-xs text-[#7b2d8e] flex items-center gap-1 font-semibold animate-pulse">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Uploading image(s)...
                      </span>
                    )}
                  </div>

                  {/* Upload Drop / Click Box */}
                  <label className="border-2 border-dashed border-stone-300 hover:border-[#7b2d8e] rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-center gap-2 hover:bg-[#f8edf5]/30 transition-all cursor-pointer group bg-stone-50/60">
                    <div className="w-10 h-10 rounded-full bg-emerald-100/80 text-[#7b2d8e] flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs sm:text-sm font-semibold text-stone-700 group-hover:text-[#7b2d8e]">
                        Click to upload combo photos
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Select one or multiple images (PNG, JPG, WebP)
                      </p>
                    </div>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      disabled={uploading}
                      onChange={handleImageUpload}
                    />
                  </label>

                  {/* Uploaded Images Gallery Grid */}
                  {Array.isArray(formData.images) && formData.images.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-semibold text-stone-500">
                        Uploaded Photos ({formData.images.length}):
                      </p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                        {formData.images.map((imgUrl, index) => {
                          const isPrimary = index === 0;
                          return (
                            <div
                              key={index}
                              className={`relative group rounded-xl overflow-hidden border aspect-square bg-stone-100 shadow-2xs ${
                                isPrimary ? "ring-2 ring-[#7b2d8e] border-[#7b2d8e]" : "border-stone-200"
                              }`}
                            >
                              <Image
                                src={imgUrl}
                                alt={`Combo preview ${index + 1}`}
                                fill
                                className="object-cover"
                              />

                              {/* Primary Cover Tag */}
                              {isPrimary ? (
                                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#7b2d8e] text-white text-[9px] font-bold shadow-xs">
                                  Cover
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSetPrimaryImage(index)}
                                  className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 rounded-md bg-black/75 hover:bg-[#7b2d8e] text-white text-[9px] font-medium"
                                  title="Set as main cover image"
                                >
                                  Make Cover
                                </button>
                              )}

                              {/* Remove Photo Button */}
                              <button
                                type="button"
                                onClick={() => handleRemoveImage(index)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                                title="Remove photo"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Fallback direct image URL */}
                  <div className="pt-1">
                    <label className="text-[11px] text-stone-500 font-medium block mb-1">
                      Or add by Image URL:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={formData.image || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            image: val,
                          }));
                        }}
                        placeholder="/images/zuhi/cat-modal-hijabs.svg or https://..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-mono focus:outline-none focus:border-[#7b2d8e]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (formData.image && (!formData.images || !formData.images.includes(formData.image))) {
                            setFormData((prev) => ({
                              ...prev,
                              images: [...(prev.images || []), prev.image!],
                            }));
                            showToast("Image added to gallery");
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* STATUS Switch Pill matching Image 2 */}
                <div className="pt-3 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold text-stone-700 uppercase tracking-wider shrink-0">
                      STATUS:
                    </span>
                    <div className="flex bg-stone-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, status: "Published" })}
                        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          formData.status === "Published" || formData.status === "active"
                            ? "bg-[#7b2d8e] text-white shadow-xs"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Published
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, status: "Unpublished" })}
                        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          formData.status === "Unpublished" || formData.status === "draft"
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        Unpublished
                      </button>
                    </div>
                    <span className="text-xs">
                      {formData.status === "Published" || formData.status === "active" ? (
                        <span className="text-emerald-700 font-medium">✓ Visible in Shop &amp; CRM</span>
                      ) : (
                        <span className="text-amber-700 font-medium">🔒 Hidden from Shop (CRM Only)</span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Submit Buttons */}
                <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#40124b] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-colors disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Saving..." : editingId ? "Update Combo" : "Create Combo"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
