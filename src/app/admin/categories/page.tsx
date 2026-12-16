"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import Image from "next/image";
import {
  Plus, Edit2, Trash2, Eye, Search, Loader2, RefreshCw,
  X, Save, CheckCircle, Upload, ExternalLink, Globe, EyeOff,
  ChevronLeft, ChevronRight, FolderTree, Lock
} from "lucide-react";
import Link from "next/link";
import { Category } from "@/types";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [successToast, setSuccessToast] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State (Add & Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: "",
    slug: "",
    image: "/images/zuhi/cat-modal-hijabs.svg",
    description: "",
    status: "Published" as "Published" | "Unpublished",
  });
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Preview Modal
  const [previewCategory, setPreviewCategory] = useState<Category | null>(null);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (data.success && Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
    } catch (err) {
      console.error("Failed to load categories:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 3500);
  };

  /* ── Open Modal for New Category ── */
  const handleOpenAdd = () => {
    setEditingCategory(null);
    setCategoryForm({
      name: "",
      slug: "",
      image: "/images/zuhi/cat-modal-hijabs.svg",
      description: "",
      status: "Published",
    });
    setIsModalOpen(true);
  };

  /* ── Open Modal for Editing Category ── */
  const handleOpenEdit = (c: Category) => {
    setEditingCategory(c);
    setCategoryForm({
      name: c.name,
      slug: c.slug,
      image: c.image || "/images/zuhi/cat-modal-hijabs.svg",
      description: c.description || "",
      status: (c.status === "Unpublished" ? "Unpublished" : "Published"),
    });
    setIsModalOpen(true);
  };

  /* ── Slug follows the name (new and existing categories) ── */
  const handleNameChange = (val: string) => {
    const slug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    setCategoryForm((prev) => ({
      ...prev,
      name: val,
      slug,
    }));
  };

  /* ── Image Upload ── */
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Instant preview so user sees the image in 0 milliseconds!
    const localUrl = URL.createObjectURL(file);
    setCategoryForm((prev) => ({ ...prev, image: localUrl }));

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        setCategoryForm((prev) => ({ ...prev, image: data.url }));
      } else {
        alert("Upload failed: " + (data.error || "Unknown error"));
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      alert("Image upload failed");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  /* ── Save Category (Create or Update in DB) ── */
  const handleSaveCategory = async () => {
    if (!categoryForm.name.trim()) {
      alert("Please enter a category name");
      return;
    }

    setSaving(true);
    try {
      if (editingCategory) {
        // PUT update
        const res = await fetch("/api/categories", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingCategory.id,
            ...categoryForm,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to update category");
        }

        setCategories((prev) =>
          prev.map((c) => (c.id === editingCategory.id ? { ...c, ...data.category } : c))
        );
        showToast(`"${data.category.name}" updated successfully in DB!`);
      } else {
        // POST create
        const res = await fetch("/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(categoryForm),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to add category");
        }

        setCategories((prev) => [data.category, ...prev]);
        showToast(`"${data.category.name}" added to database!`);
      }

      setIsModalOpen(false);
    } catch (err: any) {
      console.error("Save error:", err);
      alert("Failed to save category: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Quick Toggle Category Publish/Unpublish ── */
  const handleToggleStatus = async (c: Category) => {
    const nextStatus = c.status === "Unpublished" ? "Published" : "Unpublished";
    try {
      const res = await fetch("/api/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success && data.category) {
        setCategories((prev) =>
          prev.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item))
        );
        showToast(
          nextStatus === "Published"
            ? `"${c.name}" published to storefront!`
            : `"${c.name}" unpublished! (Visible only in CRM)`
        );
      }
    } catch (err) {
      console.error("Toggle status error:", err);
    }
  };

  /* ── Delete Category from DB ── */
  const handleDeleteCategory = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}" from DB?`)) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setCategories((prev) => prev.filter((c) => c.id !== id));
        if (previewCategory?.id === id) setPreviewCategory(null);
        showToast(`"${name}" deleted from database.`);
      } else {
        alert("Failed to delete category: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Failed to delete category.");
    } finally {
      setDeletingId(null);
    }
  };

  // Filter categories
  const filtered = categories.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.slug.toLowerCase().includes(search.toLowerCase());

    const currentStatus = c.status || "Published";
    const matchesStatus =
      statusFilter === "All Status" || currentStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Pagination calculations
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedCategories = filtered.slice(startIndex, endIndex);

  return (
    <AdminShell title="Categories">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1c0a22] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 border border-emerald-500/30 text-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#2d1238]">Categories</h1>
          <p className="text-sm text-stone-500">
            Organise your product categories. Changes sync automatically to storefront navigation and shop filters.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchCategories}
            title="Refresh Categories from DB"
            className="p-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#7b2d8e]" : ""}`} />
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-semibold transition-all shadow-md hover:shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Category
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e] transition"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 text-sm rounded-lg border border-stone-200 bg-white text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
        >
          <option>All Status</option>
          <option>Published</option>
          <option>Unpublished</option>
        </select>
      </div>

      {/* Categories Table */}
      <div className="bg-white rounded-2xl border border-stone-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#7b2d8e]" />
            <span className="text-sm">Loading categories from database...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-stone-400">
            <FolderTree className="w-10 h-10 text-stone-300 mx-auto mb-2" />
            <p className="font-semibold text-stone-600 mb-1">No categories found</p>
            <p className="text-xs text-stone-400 mb-4">Try adjusting your search or add a new category.</p>
            <button
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Category
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50">
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Image
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Category Name
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Slug
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Live Products
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {paginatedCategories.map((c) => {
                  const status = c.status || "Published";
                  return (
                    <tr key={c.id} className="hover:bg-stone-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div
                          className="w-10 h-10 rounded-lg overflow-hidden border border-stone-100 bg-stone-50 relative cursor-pointer"
                          onClick={() => setPreviewCategory(c)}
                          title="Click to preview category"
                        >
                          <img
                            src={c.image || "/images/zuhi/cat-modal-hijabs.svg"}
                            alt={c.name}
                            className="object-cover w-full h-full hover:scale-105 transition-transform"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#2d1238]">
                        <div
                          className="hover:text-[#7b2d8e] cursor-pointer transition-colors"
                          onClick={() => setPreviewCategory(c)}
                        >
                          {c.name}
                        </div>
                        {c.description && (
                          <p className="text-[11px] text-stone-400 font-normal truncate max-w-xs mt-0.5">
                            {c.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-400 text-xs font-mono">{c.slug}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md text-xs">
                          {c.itemCount || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggleStatus(c)}
                          title={`Click to ${status === "Published" ? "Unpublish" : "Publish"}`}
                          className={`text-xs px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                            status === "Published"
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300"
                              : "bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-300"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              status === "Published" ? "bg-emerald-600" : "bg-amber-600"
                            }`}
                          />
                          {status}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* 1. Preview Eye Icon */}
                          <button
                            onClick={() => setPreviewCategory(c)}
                            title="Preview Category"
                            className="p-1.5 rounded-lg hover:bg-emerald-50 text-stone-500 hover:text-[#7b2d8e] transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* 2. Edit Pencil Icon */}
                          <button
                            onClick={() => handleOpenEdit(c)}
                            title="Edit Category"
                            className="p-1.5 rounded-lg hover:bg-emerald-50 text-stone-500 hover:text-[#7b2d8e] transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {/* 3. Delete Trash Icon */}
                          <button
                            onClick={() => handleDeleteCategory(c.id, c.name)}
                            disabled={deletingId === c.id}
                            title="Delete Category"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-stone-400 hover:text-red-500 transition-colors"
                          >
                            {deletingId === c.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── PAGINATION BAR ── */}
        <div className="px-5 py-3.5 border-t border-stone-150 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 bg-stone-50/50">
          <div className="flex items-center gap-3">
            <span>
              Showing <span className="font-semibold text-stone-800">{totalFiltered === 0 ? 0 : startIndex + 1}</span> to{" "}
              <span className="font-semibold text-stone-800">{endIndex}</span> of{" "}
              <span className="font-semibold text-stone-800">{totalFiltered}</span> categories
            </span>

            <div className="flex items-center gap-1.5 ml-2 border-l border-stone-200 pl-3">
              <span className="text-stone-400">Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs focus:outline-none focus:border-[#7b2d8e]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage === 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-xs cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Previous
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                      validCurrentPage === page
                        ? "bg-[#7b2d8e] text-white shadow-xs"
                        : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage === totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-xs cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────
          MODAL 1: ADD & EDIT CATEGORY MODAL (Saves to Database)
      ────────────────────────────────────────────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-stone-150 flex items-center justify-between bg-stone-50/70">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7b2d8e]" />
                <h3 className="font-bold text-[#2d1238] text-base">
                  {editingCategory ? "Edit Category" : "Add New Category"}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-400 hover:text-stone-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Category Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Category Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={categoryForm.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Chiffon Hijabs, Hijab Pins"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50/50 text-[#2d1238] focus:outline-none focus:border-[#7b2d8e] focus:bg-white"
                />
              </div>

              {/* Slug */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Category Slug (URL path) <span className="text-stone-400 font-normal">(View Only)</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={categoryForm.slug}
                    readOnly
                    disabled
                    tabIndex={-1}
                    placeholder="auto-generated-from-name"
                    className="w-full px-3.5 py-2.5 pl-9 text-sm rounded-xl border border-stone-200 bg-stone-100 text-stone-500 font-mono cursor-not-allowed select-none focus:outline-none focus:ring-0"
                  />
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  Storefront URL: /category/{categoryForm.slug || "slug"}
                </p>
                {editingCategory && categoryForm.slug && categoryForm.slug !== editingCategory.slug && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    The URL changes from /category/{editingCategory.slug}. Products stay in this category; old links to the previous URL will stop working.
                  </p>
                )}
              </div>

              {/* Image Upload & Preview */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Category Image
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-stone-200 bg-stone-50 shrink-0 relative">
                    <img
                      src={categoryForm.image || "/images/zuhi/cat-modal-hijabs.svg"}
                      alt="Category preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5 text-[#7b2d8e]" />
                      <span>{uploadingImage ? "Uploading..." : "Upload New Image"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                    </label>
                    <input
                      type="text"
                      value={categoryForm.image}
                      onChange={(e) => setCategoryForm({ ...categoryForm, image: e.target.value })}
                      placeholder="Or paste image URL (/images/...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Description
                </label>
                <textarea
                  value={categoryForm.description}
                  onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                  rows={3}
                  placeholder="Brief description of products in this category..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 text-stone-700 focus:outline-none focus:border-[#7b2d8e] focus:bg-white resize-none"
                />
              </div>

              {/* Status Toggle */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Publish Status
                </label>
                <div className="flex bg-stone-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCategoryForm({ ...categoryForm, status: "Published" })}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                      categoryForm.status === "Published"
                        ? "bg-[#7b2d8e] text-white shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" /> Published
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryForm({ ...categoryForm, status: "Unpublished" })}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                      categoryForm.status === "Unpublished"
                        ? "bg-amber-600 text-white shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <EyeOff className="w-3.5 h-3.5" /> Unpublished
                  </button>
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  {categoryForm.status === "Published"
                    ? "✓ Visible in shop filters & homepage categories"
                    : "🔒 Hidden from storefront (CRM only)"}
                </p>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-xs font-semibold hover:bg-stone-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCategory}
                disabled={saving || uploadingImage}
                className="px-5 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving to DB...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    {editingCategory ? "Save Changes" : "Create Category"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────
          MODAL 2: CATEGORY PREVIEW MODAL
      ────────────────────────────────────────────────────────── */}
      {previewCategory && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col">
            <div className="relative h-44 bg-stone-100">
              <img
                src={previewCategory.image || "/images/zuhi/cat-modal-hijabs.svg"}
                alt={previewCategory.name}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setPreviewCategory(null)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-3">
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold shadow-xs ${
                    previewCategory.status === "Unpublished"
                      ? "bg-amber-500 text-white"
                      : "bg-[#7b2d8e] text-white"
                  }`}
                >
                  {previewCategory.status || "Published"}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-3">
              <h2 className="text-xl font-bold text-[#2d1238]">
                {previewCategory.name}
              </h2>
              <p className="text-xs text-stone-500 font-mono">
                /category/{previewCategory.slug}
              </p>

              <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-100">
                {previewCategory.description || "No description provided."}
              </p>

              <div className="flex items-center justify-between text-xs text-stone-500 pt-2 border-t border-stone-100">
                <span>Associated Products:</span>
                <span className="font-bold text-[#7b2d8e] bg-[#f8edf5] px-2.5 py-0.5 rounded-md">
                  {previewCategory.itemCount || 0} products
                </span>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
              {previewCategory.status === "Unpublished" ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-semibold bg-amber-50 px-2 py-1 rounded-lg border border-amber-200">
                  <EyeOff className="w-3.5 h-3.5" /> Hidden from Storefront (CRM only)
                </span>
              ) : (
                <Link
                  href={`/category/${previewCategory.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-xs text-stone-600 hover:text-[#7b2d8e] font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> View on Storefront
                </Link>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const c = previewCategory;
                    setPreviewCategory(null);
                    handleOpenEdit(c);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-stone-700 text-xs font-bold hover:bg-stone-50 flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" /> Edit
                </button>
                <button
                  onClick={() => setPreviewCategory(null)}
                  className="px-3 py-1.5 rounded-xl bg-[#7b2d8e] text-white text-xs font-bold hover:bg-[#5e2170]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
