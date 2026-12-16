"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import Link from "next/link";
import {
  Plus, Search, Trash2, Eye, Edit2, Loader2, RefreshCw, X,
  ExternalLink, CheckCircle, Globe, EyeOff, Lock, Star,
  ShoppingBag, Check, ShieldCheck, Truck, ChevronLeft, ChevronRight
} from "lucide-react";
import { Product, ProductVariant } from "@/types";

const STATUS_COLORS: Record<string, string> = {
  Published: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  Unpublished: "bg-amber-100 text-amber-800 border border-amber-200",
  Draft: "bg-stone-100 text-stone-600 border border-stone-200",
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  // The product shown in "Signature Spotlight" on the homepage gets the Signature tag
  const [spotlightSlug, setSpotlightSlug] = useState("");
  const isSignature = (p: Product) =>
    Boolean(spotlightSlug) && (p.slug === spotlightSlug || p.id === spotlightSlug);

  /* ── Featured Products Count ── */
  const featuredCount = products.filter((p) => p.isFeatured).length;

  /* ── Toggle Featured Status (Max 4) ── */
  const handleToggleFeatured = async (product: Product) => {
    const nextVal = !product.isFeatured;
    if (nextVal) {
      const currentFeaturedCount = products.filter((p) => p.isFeatured).length;
      if (currentFeaturedCount >= 4) {
        alert("Maximum 4 featured products allowed! Please remove another product from featured first.");
        return;
      }
    }

    setTogglingFeaturedId(product.id);
    try {
      const res = await fetch("/api/products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id, isFeatured: nextVal }),
      });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, isFeatured: nextVal } : p))
        );
        showToast(
          nextVal
            ? `⭐ "${product.name}" added to Homepage Featured!`
            : `"${product.name}" removed from Homepage Featured.`
        );
      } else {
        alert(data.error || "Failed to update featured status.");
      }
    } catch (err) {
      console.error("Featured toggle failed:", err);
      alert("Failed to update featured status.");
    } finally {
      setTogglingFeaturedId(null);
    }
  };

  // Pagination state (default 10 products per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Frontend Preview Modal state
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [previewVariantIndex, setPreviewVariantIndex] = useState(0);
  const [previewQuantity, setPreviewQuantity] = useState(1);
  const [previewAddedToCart, setPreviewAddedToCart] = useState(false);

  const [successToast, setSuccessToast] = useState("");

  const [categoriesList, setCategoriesList] = useState<{ id: string; name: string; slug: string }[]>([]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      const data = await res.json();
      if (data.success && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error("Failed to load products:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (data.success && Array.isArray(data.categories)) {
        setCategoriesList(data.categories);
      }
    } catch (err) {
      console.error("Failed to load categories:", err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetch("/api/spotlight")
      .then((r) => r.json())
      .then((d) => {
        const t = String(d?.data?.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        setSpotlightSlug(t);
      })
      .catch(() => {});
  }, []);

  // Reset to first page when search/filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedCategory, selectedStatus, pageSize]);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 3500);
  };

  /* ── Open Frontend Preview Modal ── */
  const handleOpenPreview = (product: Product) => {
    setPreviewProduct(product);
    setPreviewVariantIndex(0);
    setPreviewQuantity(1);
    setPreviewAddedToCart(false);
  };

  /* ── Delete Product ── */
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" from DB?`)) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        if (previewProduct?.id === id) setPreviewProduct(null);
        showToast(`"${name}" deleted from database.`);
      } else {
        alert("Could not delete product: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Failed to delete product.");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = products.filter((p) => {
    const term = search.toLowerCase().trim();
    const matchesSearch =
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.category.toLowerCase().includes(term) ||
      (p.hsnCode && p.hsnCode.toLowerCase().includes(term)) ||
      (p.id && p.id.toLowerCase().includes(term));

    const matchesCategory =
      selectedCategory === "All Categories" || p.category === selectedCategory;

    const currentStatus = p.status || (p.inStock ? "Published" : "Unpublished");
    const matchesStatus =
      selectedStatus === "All Status"
        ? true
        : selectedStatus === "Featured"
        ? Boolean(p.isFeatured)
        : currentStatus === selectedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Calculate Pagination Slices
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedProducts = filtered.slice(startIndex, endIndex);

  // Smart compact pagination items (e.g. 1, 2, 3 ... 18) so numbers don't stretch across screen
  const paginationItems: (number | string)[] = (() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (validCurrentPage <= 3) {
      return [1, 2, 3, "...", totalPages];
    }
    if (validCurrentPage >= totalPages - 2) {
      return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "...", validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, "...", totalPages];
  })();

  // Active variant for the storefront preview
  const previewVariants: ProductVariant[] =
    previewProduct?.variants && previewProduct.variants.length > 0
      ? previewProduct.variants
      : previewProduct
      ? [{ size: previewProduct.weight || "Standard", price: previewProduct.price, mrp: previewProduct.mrp || previewProduct.originalPrice }]
      : [];

  const activeVariant = previewVariants[previewVariantIndex] || previewVariants[0] || {
    size: previewProduct?.weight || "Standard",
    price: previewProduct?.price || 0,
    mrp: previewProduct?.mrp || previewProduct?.originalPrice || 0,
  };

  const activePrice = Number(activeVariant.price) || Number(previewProduct?.price) || 0;
  const activeMrp = Number(activeVariant.mrp) || Number(previewProduct?.mrp) || Number(previewProduct?.originalPrice) || 0;
  const discountPercent =
    activeMrp > activePrice ? Math.round(((activeMrp - activePrice) / activeMrp) * 100) : 0;

  return (
    <AdminShell title="Products">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1c0a22] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 border border-emerald-500/30 text-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#2d1238]">Products</h1>
          <p className="text-sm text-stone-500">
            Manage your product inventory, pack size pricing, and live storefront display.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchProducts}
            title="Refresh Products from DB"
            className="p-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#7b2d8e]" : ""}`} />
          </button>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-semibold transition-all shadow-md hover:shadow-lg"
          >
            <Plus className="w-4 h-4" /> Add Product
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            placeholder="Search products or HSN code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e] transition"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-stone-200 bg-white text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
        >
          <option value="All Categories">All Categories</option>
          {categoriesList.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-stone-200 bg-white text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
        >
          <option value="All Status">All Status</option>
          <option value="Published">Published</option>
          <option value="Unpublished">Unpublished</option>
          <option value="Featured">⭐ Featured ({featuredCount}/4)</option>
        </select>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-stone-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#7b2d8e]" />
            <span className="text-sm">Loading products from database...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-stone-400">
            <p className="font-semibold text-stone-600 mb-1">No products found</p>
            <p className="text-xs text-stone-400 mb-4">Try adjusting your search or add a new product.</p>
            <Link
              href="/admin/products/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </Link>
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
                    Product Name
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Variant
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    MRP
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Selling Price
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Stock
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
                {paginatedProducts.map((p) => {
                  const status = p.status || (p.inStock ? "Published" : "Unpublished");
                  const displayMrp = p.mrp || p.originalPrice || p.price;
                  return (
                    <tr key={p.id} className="hover:bg-stone-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div
                          className="w-10 h-10 rounded-lg overflow-hidden border border-stone-200 bg-white relative cursor-pointer flex items-center justify-center p-0.5"
                          onClick={() => handleOpenPreview(p)}
                          title="Click to Preview Frontend View"
                        >
                          <img
                            src={p.image || "/images/zuhi/cat-modal-hijabs.svg"}
                            alt={p.name}
                            className="object-contain w-full h-full hover:scale-110 transition-transform"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#2d1238]">
                        <div
                          className="hover:text-[#7b2d8e] cursor-pointer transition-colors"
                          onClick={() => handleOpenPreview(p)}
                          title="Click to Preview Frontend View"
                        >
                          {p.name}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {p.isFeatured && (
                            <span
                              className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-semibold inline-flex items-center gap-1"
                              title="Featured on Homepage Customer Favorites"
                            >
                              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" /> Featured
                            </span>
                          )}
                          {isSignature(p) && (
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-normal">
                              Signature
                            </span>
                          )}
                          {p.hsnCode && (
                            <span
                              className="text-[10px] text-stone-500 bg-stone-100 border border-stone-200 px-1.5 py-0.5 rounded font-mono font-normal"
                              title="HSN Code"
                            >
                              HSN: {p.hsnCode}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-stone-500">{p.category}</td>
                      <td className="px-4 py-3 text-stone-500">{p.weight || "—"}</td>
                      <td className="px-4 py-3 text-right text-stone-500">₹{displayMrp}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#7b2d8e]">
                        ₹{p.price}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`font-semibold ${
                            (p.stock !== undefined ? p.stock === 0 : !p.inStock) ? "text-red-500" : "text-stone-700"
                          }`}
                        >
                          {p.stock !== undefined ? p.stock : p.inStock ? "In Stock" : "Out"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                            STATUS_COLORS[status] || "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* 0. Featured Star Toggle */}
                          <button
                            type="button"
                            onClick={() => handleToggleFeatured(p)}
                            disabled={togglingFeaturedId === p.id}
                            title={
                              p.isFeatured
                                ? "Homepage Featured (Click to remove)"
                                : `Feature on Homepage (${featuredCount}/4 slots filled)`
                            }
                            className={`shrink-0 p-2.5 rounded-xl transition-colors ${
                              p.isFeatured
                                ? "bg-amber-50 text-amber-500 hover:bg-amber-100"
                                : "text-stone-400 hover:text-amber-500 hover:bg-amber-50"
                            }`}
                          >
                            {togglingFeaturedId === p.id ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-amber-500" />
                            ) : (
                              <Star className={`w-4 h-4 shrink-0 ${p.isFeatured ? "fill-amber-400 text-amber-500" : ""}`} />
                            )}
                          </button>

                          {/* 1. Preview Eye Icon -> Exact Frontend Store View */}
                          <button
                            onClick={() => handleOpenPreview(p)}
                            title="Frontend Live Preview"
                            className="shrink-0 p-2.5 rounded-xl hover:bg-emerald-50 text-stone-600 hover:text-[#7b2d8e] transition-colors"
                          >
                            <Eye className="w-4 h-4 shrink-0" />
                          </button>

                          {/* 2. Edit Pencil Icon -> Full Page Add/Edit View */}
                          <Link
                            href={`/admin/products/edit/${p.id}`}
                            title="Edit Product (Full Page)"
                            className="shrink-0 p-2.5 rounded-xl hover:bg-emerald-50 text-stone-600 hover:text-[#7b2d8e] transition-colors inline-flex items-center justify-center"
                          >
                            <Edit2 className="w-4 h-4 shrink-0" />
                          </Link>

                          {/* 3. Delete Trash Icon */}
                          <button
                            onClick={() => handleDelete(p.id, p.name)}
                            disabled={deletingId === p.id}
                            title="Delete Product"
                            className="shrink-0 p-2.5 rounded-xl hover:bg-red-50 text-stone-400 hover:text-red-500 transition-colors"
                          >
                            {deletingId === p.id ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-red-500" />
                            ) : (
                              <Trash2 className="w-4 h-4 shrink-0" />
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
              <span className="font-semibold text-stone-800">{totalFiltered}</span> products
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
                {paginationItems.map((item, idx) =>
                  typeof item === "number" ? (
                    <button
                      key={item}
                      onClick={() => setCurrentPage(item)}
                      className={`w-8 h-8 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                        validCurrentPage === item
                          ? "bg-[#7b2d8e] text-white shadow-xs"
                          : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
                      }`}
                    >
                      {item}
                    </button>
                  ) : (
                    <span
                      key={`ellipsis-${idx}`}
                      className="w-6 text-center text-xs text-stone-400 font-bold select-none"
                    >
                      ...
                    </span>
                  )
                )}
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
          FRONTEND LIVE REPLICA PREVIEW MODAL
      ────────────────────────────────────────────────────────── */}
      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-5xl w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col max-h-[92vh]">
            
            {/* Browser / Device Chrome Header Bar */}
            <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-100/90 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {/* Window Dots */}
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-amber-400" />
                  <div className="w-3 h-3 rounded-full bg-emerald-400" />
                </div>

                {/* Mock URL Bar */}
                <div className="hidden sm:flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border border-stone-200 text-xs text-stone-600 shadow-2xs font-mono">
                  <Lock className="w-3 h-3 text-emerald-600" />
                  <span>https://zuhihijabs.in/product/{previewProduct.slug}</span>
                </div>
              </div>

              {/* Status Badge + Actions */}
              <div className="flex items-center gap-2.5">
                {previewProduct.status === "Unpublished" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    <EyeOff className="w-3 h-3" /> Unpublished (CRM Preview Only)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <Globe className="w-3 h-3" /> Live on Storefront
                  </span>
                )}

                {/* Full-Page Edit Shortcut */}
                <Link
                  href={`/admin/products/edit/${previewProduct.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit in Full Page</span>
                </Link>

                {/* Open live in browser tab */}
                <Link
                  href={`/product/${previewProduct.slug}`}
                  target="_blank"
                  className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-xs font-semibold transition"
                  title="Open in new browser tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                {/* Close Button */}
                <button
                  onClick={() => setPreviewProduct(null)}
                  className="p-1.5 rounded-xl hover:bg-stone-200/80 text-stone-500 hover:text-stone-800 transition"
                  title="Close Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Storefront Page Content Replica */}
            <div className="flex-1 overflow-y-auto bg-stone-50/50 p-4 sm:p-8 space-y-6">
              
              {/* Breadcrumb Bar */}
              <nav aria-label="Breadcrumb" className="text-xs text-stone-500 flex items-center gap-2">
                <span className="hover:text-stone-800">Home</span>
                <span>/</span>
                <span className="hover:text-stone-800">{previewProduct.category}</span>
                <span>/</span>
                <span className="text-[#2d1238] font-semibold">{previewProduct.name}</span>
              </nav>

              {/* Main Product Card Replica */}
              <div className="bg-white rounded-3xl p-6 sm:p-10 border border-stone-200/80 shadow-md grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
                
                {/* Left: Product Image & Badges */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#faf8f5] rounded-2xl p-6 sm:p-8 border border-stone-100 relative">
                  <div className="relative w-full aspect-square max-w-sm rounded-xl overflow-hidden flex items-center justify-center">
                    <img
                      src={previewProduct.image || "/images/zuhi/cat-modal-hijabs.svg"}
                      alt={previewProduct.name}
                      className="object-contain w-full h-full max-h-80 hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-[#7b2d8e] border border-emerald-200 text-xs font-semibold px-3 py-1 rounded-full shadow-2xs">
                      <span>✨ Premium Fabric &amp; Finish</span>
                    </div>
                  </div>
                </div>

                {/* Right: Info, Price, Interactive Variants & Cart */}
                <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                  <div>
                    {/* Category & Stars & HSN */}
                    <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md">
                        {previewProduct.category}
                      </span>
                      {isSignature(previewProduct) && (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-300 px-2.5 py-1 rounded-md">
                          Signature
                        </span>
                      )}
                      {previewProduct.hsnCode && (
                        <span className="text-xs font-mono text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-1 rounded-md">
                          HSN: {previewProduct.hsnCode}
                        </span>
                      )}
                      <div className="flex items-center text-amber-500 text-xs ml-1 font-semibold">
                        <Star className="w-4 h-4 fill-current mr-1" />
                        <span className="text-stone-800 font-bold">{previewProduct.rating || 4.9}</span>
                        <span className="text-stone-400 ml-1">
                          ({previewProduct.reviewCount || 42} reviews)
                        </span>
                      </div>
                    </div>

                    {/* Product Title */}
                    <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#2d1238] tracking-tight mb-1">
                      {previewProduct.name}
                    </h1>
                    <p className="text-xs text-stone-500 font-medium mb-4">
                      Size: <span className="font-semibold text-stone-700">{activeVariant.size || previewProduct.weight}</span>
                    </p>

                    {/* Price Display */}
                    <div className="flex items-baseline gap-3 mb-5 pb-5 border-b border-stone-100">
                      <span className="font-serif text-3xl sm:text-4xl font-bold text-[#2d1238]">
                        ₹ {activePrice}
                      </span>
                      {activeMrp > 0 && activeMrp > activePrice && (
                        <span className="text-base text-stone-400 line-through">
                          ₹ {activeMrp}
                        </span>
                      )}
                      {discountPercent > 0 && (
                        <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                          {discountPercent}% OFF
                        </span>
                      )}
                      <span className="text-xs text-emerald-700 bg-emerald-50 font-semibold px-2.5 py-1 rounded-md">
                        Inclusive of all taxes
                      </span>
                    </div>

                    {/* Description */}
                    {previewProduct.description && (
                      <p className="text-sm text-stone-600 leading-relaxed mb-6">
                        {previewProduct.description}
                      </p>
                    )}

                    {/* Key Highlights & Benefits (Key Points) */}
                    {previewProduct.benefits && previewProduct.benefits.length > 0 && (
                      <div className="space-y-2 mb-6 bg-stone-50/70 p-4 rounded-2xl border border-stone-100">
                        <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                          Key Highlights &amp; Benefits
                        </h3>
                        <div className="space-y-1.5">
                          {previewProduct.benefits.map((b, i) => (
                            <div key={i} className="flex items-start gap-2 text-xs text-stone-700">
                              <CheckCircle className="w-3.5 h-3.5 text-[#7b2d8e] mt-0.5 shrink-0" />
                              <span>{b}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Interactive Sizes & Add to Cart */}
                  <div className="space-y-5 pt-2 border-t border-stone-100">
                    {/* Size / Variant Selector */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                          Select Size / Quantity
                        </label>
                        <span className="text-xs text-[#7b2d8e] font-bold">
                          Selected: {activeVariant.size} (₹{activePrice})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {previewVariants.map((v, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setPreviewVariantIndex(i)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              previewVariantIndex === i
                                ? "border-[#7b2d8e] bg-[#f8edf5] text-[#7b2d8e] ring-2 ring-[#7b2d8e]/20 font-bold shadow-xs"
                                : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                            }`}
                          >
                            <span>{v.size}</span>
                            {v.price && (
                              <span className="ml-1.5 opacity-80 font-normal">
                                - ₹{v.price}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quantity & Add to Cart button */}
                    <div className="flex items-center gap-4 pt-1">
                      <div className="flex items-center border border-stone-200 rounded-2xl bg-white shadow-2xs overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setPreviewQuantity((q) => Math.max(1, q - 1))}
                          className="px-4 py-3 text-stone-600 hover:bg-stone-100 font-bold text-base transition-colors"
                        >
                          -
                        </button>
                        <span className="w-10 text-center font-bold text-sm text-stone-900">
                          {previewQuantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewQuantity((q) => q + 1)}
                          className="px-4 py-3 text-stone-600 hover:bg-stone-100 font-bold text-base transition-colors"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPreviewAddedToCart(true);
                          setTimeout(() => setPreviewAddedToCart(false), 2500);
                        }}
                        className="flex-1 py-3.5 px-6 rounded-2xl bg-[#7b2d8e] hover:bg-[#5e2170] active:scale-98 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all duration-200"
                      >
                        {previewAddedToCart ? (
                          <>
                            <Check className="w-5 h-5 text-emerald-300" />
                            <span>Added to Basket!</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="w-5 h-5" />
                            <span>Add to Cart – ₹{activePrice * previewQuantity}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Storefront Trust Badges */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-stone-600">
                      <div className="flex items-center gap-2 text-xs">
                        <Truck className="w-4 h-4 text-[#7b2d8e]" />
                        <span>Fast Delivery Available</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <ShieldCheck className="w-4 h-4 text-[#7b2d8e]" />
                        <span>100% Quality Guaranteed</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <CheckCircle className="w-4 h-4 text-[#7b2d8e]" />
                        <span>Quality Checked</span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

            </div>

            {/* Modal Bottom Bar */}
            <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500">
              <span className="font-medium">
                Storefront View Mode · Product ID: <span className="font-mono text-stone-700">{previewProduct.id}</span>
              </span>
              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/products/edit/${previewProduct.id}`}
                  className="px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-50 text-[#2d1238] font-bold transition flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Full-Page Edit
                </Link>
                <button
                  onClick={() => setPreviewProduct(null)}
                  className="px-4 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-bold transition"
                >
                  Close Preview
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </AdminShell>
  );
}
