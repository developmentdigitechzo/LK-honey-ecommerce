"use client";

import React, { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Star,
  ShoppingCart,
  Check,
  Heart,
  Eye,
  Sparkles as Leaf,
} from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { Product, Category } from "@/types";
import { useCart } from "@/context/CartContext";
import { ComboItem } from "@/lib/combos-store";
import type { HijabBundleItem } from "@/lib/bundles-store";
import { getBundleAllShades } from "@/lib/bundle-shades";

/* ─────────────────────────────────────────
   Badge colour map
───────────────────────────────────────── */
const BADGE_COLORS: Record<string, string> = {
  Bestseller: "bg-[#7b2d8e] text-white",
  Organic: "bg-[#c2287a] text-white",
  Signature: "bg-[#663a8b] text-white",
  Trending: "bg-[#b1276f] text-white",
  "Unique Trend": "bg-[#2d1238] text-white",
  Traditional: "bg-amber-600 text-white",
  "Healthy Snack": "bg-orange-500 text-white",
  New: "bg-blue-600 text-white",
  Sale: "bg-red-600 text-white",
};

/* ─────────────────────────────────────────
   Sidebar filter section accordion (Collapsible Dropdown)
───────────────────────────────────────── */
const FilterSection: React.FC<{
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  activeCount?: number;
  children: React.ReactNode;
}> = ({ title, isOpen, onToggle, activeCount = 0, children }) => {
  return (
    <div className="border-b border-stone-100 py-3">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center justify-between w-full text-left group cursor-pointer select-none"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-[#2d1238] group-hover:text-[#7b2d8e] transition-colors flex items-center gap-2">
          {title}
          {activeCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-[#7b2d8e] text-white text-[9px] flex items-center justify-center font-bold">
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-stone-400 group-hover:text-[#7b2d8e] transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[#7b2d8e]" : ""
          }`}
        />
      </button>
      {isOpen && (
        <div className="mt-3 space-y-2 max-h-96 overflow-y-auto pr-1 animate-in fade-in slide-in-from-top-1 duration-200">
          {children}
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────
   Shop Product Card (matching reference)
───────────────────────────────────────── */
const ShopProductCard: React.FC<{ product: Product; priority?: boolean; featured?: boolean }> = ({
  product,
  priority = false,
  featured = false,
}) => {
  const { addToCart, openQuickView, cart, showToast } = useCart();
  const [isWishlisted, setIsWishlisted] = useState(false);
  const inCart = cart.some((i) => i.product.id === product.id);
  const cartQty = cart.find((i) => i.product.id === product.id)?.quantity ?? 0;

  // Sync wishlist from localStorage and listen to updates
  useEffect(() => {
    const checkWishlist = () => {
      try {
        const saved = localStorage.getItem("zuhi_wishlist");
        if (saved) {
          const list: string[] = JSON.parse(saved);
          setIsWishlisted(Array.isArray(list) && list.includes(product.id));
        } else {
          setIsWishlisted(false);
        }
      } catch {
        setIsWishlisted(false);
      }
    };

    checkWishlist();
    window.addEventListener("wishlistUpdated", checkWishlist);
    window.addEventListener("storage", checkWishlist);
    return () => {
      window.removeEventListener("wishlistUpdated", checkWishlist);
      window.removeEventListener("storage", checkWishlist);
    };
  }, [product.id]);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const nextState = !isWishlisted;
    setIsWishlisted(nextState);

    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      let list: string[] = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(list)) list = [];

      if (nextState) {
        if (!list.includes(product.id)) list.push(product.id);
        showToast("Added to Wishlist", `${product.name} saved to your wishlist.`, product.image);
      } else {
        list = list.filter((id) => id !== product.id);
        showToast("Removed from Wishlist", `${product.name} removed from wishlist.`, product.image);
      }
      localStorage.setItem("zuhi_wishlist", JSON.stringify(list));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("wishlistUpdated"));
      }
    } catch {
      // LocalStorage error fallback
    }
  };

  const isOutOfStock = (product.stock !== undefined && product.stock <= 0) || product.inStock === false;

  return (
    <div className="group relative bg-white rounded-2xl border border-[#efd9ea] hover:border-[#7b2d8e] shadow-[0_3px_14px_rgba(123,45,142,0.07)] hover:shadow-[0_12px_28px_rgba(123,45,142,0.14)] transition-all duration-300 hover:-translate-y-1 flex flex-col overflow-hidden">
      {/* Image */}
      <div className="relative aspect-[4/5] bg-[#fdf8fb] overflow-hidden p-1.5">
        {/* Out of Stock Overlay / Badge */}
        {isOutOfStock && (
          <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-600/90 text-white backdrop-blur-xs shadow-sm">
            Out of Stock
          </div>
        )}

        <Link href={`/product/${product.slug}`} className="relative block w-full h-full">
          <Image
            src={product.image}
            alt={product.name}
            fill
            priority={priority}
            className={`object-contain transition-transform duration-500 group-hover:scale-105 ${
              isOutOfStock ? "opacity-60 grayscale-[30%]" : ""
            }`}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        </Link>


        {/* Action Buttons */}
        <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
          <button
            onClick={toggleWishlist}
            className={`w-7 h-7 rounded-full flex items-center justify-center shadow-sm border transition-all cursor-pointer ${
              isWishlisted
                ? "bg-red-50 border-red-200 text-red-500"
                : "bg-white/90 border-stone-200 text-stone-500 hover:text-red-500"
            }`}
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
          </button>
          <button
            onClick={(e) => { e.preventDefault(); openQuickView(product); }}
            className="w-7 h-7 rounded-full bg-white/90 border border-stone-200 text-stone-500 hover:text-[#7b2d8e] flex items-center justify-center shadow-sm transition-all cursor-pointer"
            aria-label="Quick view"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col">
        <p className="text-[10px] text-stone-400 font-medium uppercase tracking-wider mb-0.5">
          {product.category}
        </p>
        <Link href={`/product/${product.slug}`}>
          <h3 className="font-sans font-bold text-sm text-[#2d1238] group-hover:text-[#7b2d8e] transition-colors line-clamp-2 break-words leading-snug">
            {product.name}
          </h3>
        </Link>
        <p className="text-[11px] text-stone-400 mt-0.5">{product.weight}</p>

        {/* Stars — only on featured cards */}
        {featured && (
          <div className="flex items-center gap-1 mt-1.5">
            <div className="flex">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-3 h-3 ${
                    s <= Math.round(product.rating)
                      ? "fill-amber-400 text-amber-400"
                      : "text-stone-200"
                  }`}
                />
              ))}
            </div>
            <span className="text-[10px] text-stone-400">
              {product.rating} ({product.reviewCount})
            </span>
          </div>
        )}

        {/* Price */}
        <div className="flex items-baseline gap-1.5 mt-2 mb-3">
          <span className="font-bold text-base text-[#7b2d8e]">₹{product.price}</span>
          {product.originalPrice && (
            <span className="text-xs text-stone-400 line-through">₹{product.originalPrice}</span>
          )}
        </div>

        {/* Add to Cart or Out of Stock */}
        {isOutOfStock ? (
          <button
            disabled
            className="mt-auto w-full min-h-[44px] py-2 sm:py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed"
          >
            <span>Out of Stock</span>
          </button>
        ) : (
          <button
            onClick={(e) => addToCart(product, 1, undefined, e)}
            className={`mt-auto w-full min-h-[44px] py-2 sm:py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 shadow-sm cursor-pointer ${
              inCart
                ? "bg-[#f6eef8] text-[#7b2d8e] border border-[#7b2d8e]"
                : "bg-[#7b2d8e] hover:bg-[#8a3a9e] text-white hover:shadow-md active:scale-[0.98]"
            }`}
          >
            {inCart ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Added ({cartQty})</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────
   LIST VIEW PRODUCT CARD
───────────────────────────────────────── */
const ShopProductListItem: React.FC<{ product: Product }> = ({ product }) => {
  const { addToCart, openQuickView, showToast } = useCart();
  const [isWishlisted, setIsWishlisted] = useState(false);

  useEffect(() => {
    const checkWishlist = () => {
      try {
        const saved = localStorage.getItem("zuhi_wishlist");
        if (saved) {
          const list: string[] = JSON.parse(saved);
          setIsWishlisted(Array.isArray(list) && list.includes(product.id));
        } else {
          setIsWishlisted(false);
        }
      } catch {
        setIsWishlisted(false);
      }
    };

    checkWishlist();
    window.addEventListener("wishlistUpdated", checkWishlist);
    window.addEventListener("storage", checkWishlist);
    return () => {
      window.removeEventListener("wishlistUpdated", checkWishlist);
      window.removeEventListener("storage", checkWishlist);
    };
  }, [product.id]);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const nextState = !isWishlisted;
    setIsWishlisted(nextState);

    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      let list: string[] = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(list)) list = [];

      if (nextState) {
        if (!list.includes(product.id)) list.push(product.id);
        showToast("Added to Wishlist", `${product.name} saved to your wishlist.`, product.image);
      } else {
        list = list.filter((id) => id !== product.id);
        showToast("Removed from Wishlist", `${product.name} removed from wishlist.`, product.image);
      }
      localStorage.setItem("zuhi_wishlist", JSON.stringify(list));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("wishlistUpdated"));
      }
    } catch {
      // LocalStorage error fallback
    }
  };

  const isOutOfStock = (product.stock !== undefined && product.stock <= 0) || product.inStock === false;

  return (
    <div className="group flex bg-white rounded-2xl border border-[#efd9ea] hover:border-[#7b2d8e] shadow-[0_3px_14px_rgba(123,45,142,0.07)] hover:shadow-[0_10px_24px_rgba(123,45,142,0.12)] transition-all duration-300 overflow-hidden">
      <div className="relative w-28 sm:w-36 shrink-0 bg-[#fdf8fb] p-1">
        {/* Out of Stock Overlay / Badge */}
        {isOutOfStock && (
          <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-600/90 text-white backdrop-blur-xs shadow-sm">
            Out of Stock
          </div>
        )}

        <Link href={`/product/${product.slug}`} className="relative block w-full h-full">
          <Image
            src={product.image}
            alt={product.name}
            fill
            className="object-contain"
            sizes="144px"
          />
        </Link>
        <button
          onClick={toggleWishlist}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center shadow-sm border transition-all cursor-pointer ${
            isWishlisted
              ? "bg-red-50 border-red-200 text-red-500"
              : "bg-white/90 border-stone-200 text-stone-500 hover:text-red-500"
          }`}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart className={`w-3.5 h-3.5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
        </button>
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-[10px] text-stone-400 uppercase tracking-wider mb-0.5">{product.category}</p>
          <Link href={`/product/${product.slug}`}>
            <h3 className="font-sans font-bold text-sm text-[#2d1238] hover:text-[#7b2d8e] transition-colors">{product.name}</h3>
          </Link>
          <p className="text-[11px] text-stone-400 mt-0.5">{product.weight}</p>
        </div>
        <div className="flex items-center justify-between mt-3">
          <span className="font-bold text-base text-[#7b2d8e]">₹{product.price}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openQuickView(product)}
              className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-[#7b2d8e] hover:border-[#7b2d8e] transition-colors cursor-pointer"
              aria-label="Quick view"
              title="Quick view"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            {isOutOfStock ? (
              <button
                disabled
                className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed"
              >
                Out of Stock
              </button>
            ) : (
              <button
                onClick={(e) => addToCart(product, 1, undefined, e)}
                className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#7b2d8e] text-white hover:bg-[#8a3a9e] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <ShoppingCart className="w-3 h-3" />
                Add
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────
   PRICE RANGES
───────────────────────────────────────── */
const PRICE_RANGES = [
  { label: "Under ₹50", min: 0, max: 50 },
  { label: "₹50 – ₹100", min: 50, max: 100 },
  { label: "₹101 – ₹200", min: 101, max: 200 },
  { label: "₹201 – ₹500", min: 201, max: 500 },
  { label: "₹500 – ₹1,000", min: 500, max: 1000 },
  { label: "Above ₹1,000", min: 1000, max: Infinity },
];

export const ShopClient: React.FC<{
  initialProducts?: Product[];
  initialCategories?: Category[];
  initialCombos?: ComboItem[];
  initialBundles?: HijabBundleItem[];
  siteImages?: Record<string, string>;
}> = ({ initialProducts = [], initialCategories, initialCombos = [], initialBundles = [], siteImages }) => {
  const { addToCart } = useCart();
  const [combosList, setCombosList] = useState<ComboItem[]>(initialCombos);
  const [bundlesList, setBundlesList] = useState<HijabBundleItem[]>(initialBundles);
  const [showCombosOnly, setShowCombosOnly] = useState(false);
  const [showBundlesOnly, setShowBundlesOnly] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<number[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState("popularity");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 8;

  // Accordion open/close state for filter dropdowns (all closed by default)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    combos: false,
    bundles: false,
    categories: false,
    price: false,
    availability: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Live published categories
  const [liveCategories, setLiveCategories] = useState<Category[]>(
    (initialCategories ?? CATEGORIES).filter((c) => c.status !== "Unpublished")
  );

  useEffect(() => {
    fetch("/api/categories?published=true")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.categories)) {
          setLiveCategories(data.categories.filter((c: Category) => c.status !== "Unpublished"));
        }
      })
      .catch((err) => console.error("Failed to load categories:", err));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("combos") === "1" || params.get("combos") === "true") {
      setShowCombosOnly(true);
      setOpenSections((prev) => ({ ...prev, combos: true }));
    }
    if (params.get("bundles") === "1" || params.get("bundles") === "true") {
      setShowBundlesOnly(true);
      setOpenSections((prev) => ({ ...prev, bundles: true }));
    }
  }, []);

  // Fetch combos client-side if not pre-provided
  useEffect(() => {
    if (initialCombos.length === 0) {
      fetch("/api/combos?active=true")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.combos)) {
            setCombosList(data.combos.filter((c: ComboItem) => c.status === "active"));
          }
        })
        .catch((err) => console.error("Failed to load combos:", err));
    }
  }, [initialCombos.length]);

  useEffect(() => {
    if (initialBundles.length === 0) {
      fetch("/api/bundles?published=true")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.bundles)) {
            setBundlesList(data.bundles.filter((b: HijabBundleItem) => b.status === "Published"));
          }
        })
        .catch((err) => console.error("Failed to load bundles:", err));
    }
  }, [initialBundles.length]);

  // Map published bundles into standard Product shape
  const bundleProducts = useMemo<Product[]>(() => {
    return bundlesList
      .filter((b) => b.status !== "Unpublished")
      .map((b) => ({
        id: b.id,
        name: b.title,
        slug: b.slug,
        price: b.price,
        originalPrice: b.mrp,
        badge: b.badge || b.packCount || "Bundle Box",
        image: b.image || "/images/bundles/special-edition-shades.jpg",
        images: Array.from(
          new Set(
            [b.image, ...(b.images || [])].filter(Boolean)
          )
        ).length > 0
          ? Array.from(new Set([b.image, ...(b.images || [])].filter(Boolean)))
          : [b.image || "/images/bundles/special-edition-shades.jpg"],
        category: "Hijab Bundles",
        categorySlug: "bundles",
        rating: 5.0,
        reviewCount: 18,
        inStock: b.inStock !== false && b.stock > 0,
        stock: b.stock,
        weight: b.packCount || "Hijab Bundle Box",
        description: `${b.description}${
          getBundleAllShades(b.shadesIncluded).length > 0
            ? ` Shades: ${getBundleAllShades(b.shadesIncluded).join(", ")}`
            : ""
        }`,
        status: "Published",
        isBundle: true,
      } as any));
  }, [bundlesList]);

  // Map published combos into standard Product shape
  const comboProducts = useMemo<Product[]>(() => {
    return combosList
      .filter((c) => c.status !== "Unpublished" && c.status !== "draft")
      .map((c) => ({
        id: c.id,
        name: c.title,
        slug: c.slug,
        price: c.price,
        originalPrice: c.mrp,
        badge: c.badge || "Special Combo",
        image: c.image || "/images/zuhi/cat-modal-hijabs.svg",
        images: c.images && c.images.length > 0 ? c.images : [c.image || "/images/zuhi/cat-modal-hijabs.svg"],
        category: "Combos & Offers",
        categorySlug: "combos",
        rating: 5.0,
        reviewCount: 38,
        inStock: (c.stock !== undefined ? c.stock > 0 : c.inStock) && c.inStock !== false,
        stock: c.stock !== undefined ? c.stock : (c.inStock ? 50 : 0),
        hsnCode: c.hsnCode || "",
        weight: c.includedItems,
        description: `${c.description} Includes: ${c.includedItems}`,
        status: "Published",
        isCombo: true,
      } as any));
  }, [combosList]);

  // Display categories with Combos prepended
  const displayCategories = useMemo(() => {
    const list = [...liveCategories];
    if (combosList.length > 0 && !list.some((c) => c.slug === "combos")) {
      list.unshift({
        id: "cat-combos",
        name: "Combos & Value Packs",
        slug: "combos",
        image: "/images/zuhi/cat-modal-hijabs.svg",
        description: "Special money-saving combos & value bundles",
        status: "Published",
      } as any);
    }
    return list;
  }, [liveCategories, combosList]);

  // Only show published products from database
  const liveList = useMemo(() => {
    return initialProducts.filter((p) => p.status !== "Unpublished");
  }, [initialProducts]);

  // Combined product catalog including combo packs and hijab bundles
  const allProducts = useMemo(() => {
    return [...comboProducts, ...bundleProducts, ...liveList];
  }, [comboProducts, bundleProducts, liveList]);

  // Consistent out-of-stock check across the entire shop page
  const checkOutOfStock = (p: Product) =>
    (p.stock !== undefined && p.stock <= 0) || p.inStock === false;

  const inStockCount = useMemo(() => allProducts.filter((p) => !checkOutOfStock(p)).length, [allProducts]);
  const outOfStockCount = useMemo(() => allProducts.filter((p) => checkOutOfStock(p)).length, [allProducts]);

  const filteredProducts = useMemo(() => {
    let list = [...allProducts];

    // Combo / Bundle filter toggles
    if (showCombosOnly && showBundlesOnly) {
      list = list.filter(
        (p) =>
          (p as any).isCombo === true ||
          p.categorySlug === "combos" ||
          (p as any).isBundle === true ||
          p.categorySlug === "bundles"
      );
    } else if (showCombosOnly) {
      list = list.filter((p) => (p as any).isCombo === true || p.categorySlug === "combos");
    } else if (showBundlesOnly) {
      list = list.filter((p) => (p as any).isBundle === true || p.categorySlug === "bundles");
    }

    if (selectedCategories.length > 0) {
      list = list.filter((p) => selectedCategories.includes(p.categorySlug));
    }
    if (selectedPriceRanges.length > 0) {
      list = list.filter((p) =>
        selectedPriceRanges.some((rangeIndex) => {
          const range = PRICE_RANGES[rangeIndex];
          return range ? p.price >= range.min && p.price <= range.max : false;
        })
      );
    }
    if (inStockOnly && !outOfStockOnly) {
      list = list.filter((p) => !checkOutOfStock(p));
    } else if (outOfStockOnly && !inStockOnly) {
      list = list.filter((p) => checkOutOfStock(p));
    }
    if (sortBy === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sortBy === "price-desc") list.sort((a, b) => b.price - a.price);
    return list;
  }, [selectedCategories, selectedPriceRanges, inStockOnly, outOfStockOnly, sortBy, allProducts, showCombosOnly, showBundlesOnly]);

  const toggleCategory = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
    setCurrentPage(1);
  };

  const togglePriceRange = (index: number) => {
    setSelectedPriceRanges((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
    setCurrentPage(1);
  };

  const clearAll = () => {
    setShowCombosOnly(false);
    setShowBundlesOnly(false);
    setSelectedCategories([]);
    setSelectedPriceRanges([]);
    setInStockOnly(false);
    setOutOfStockOnly(false);
    setCurrentPage(1);
  };

  const hasFilters =
    showCombosOnly ||
    showBundlesOnly ||
    selectedCategories.length > 0 ||
    selectedPriceRanges.length > 0 ||
    inStockOnly ||
    outOfStockOnly;

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safeCurrentPage, PAGE_SIZE]);

  // Smart compact pagination: Prev 1, 2, 3 ... Next
  const paginationPages = useMemo<(number | string)[]>(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const current = safeCurrentPage;
    const pages: (number | string)[] = [];

    if (current <= 2) {
      pages.push(1, 2, 3, "...", totalPages);
    } else if (current === 3) {
      pages.push(1, 2, 3, 4, "...", totalPages);
    } else if (current >= totalPages - 1) {
      pages.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
    } else if (current === totalPages - 2) {
      pages.push(1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, "...", current - 1, current, current + 1, "...", totalPages);
    }
    return pages;
  }, [safeCurrentPage, totalPages]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    const element = document.getElementById("all-products");
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const categoryCounts: Record<string, number> = useMemo(() => {
    const counts: Record<string, number> = {};
    allProducts.forEach((p) => {
      counts[p.categorySlug] = (counts[p.categorySlug] || 0) + 1;
    });
    return counts;
  }, [allProducts]);

  /* ── Sidebar JSX (Controlled Accordions matching reference image) ── */
  const SidebarContent = () => (
    <aside className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-2 border-b border-stone-100">
        <span className="text-sm font-bold text-[#2d1238] flex items-center gap-1.5">
          <SlidersHorizontal className="w-4 h-4 text-[#7b2d8e]" />
          Filter Products
        </span>
        {hasFilters && (
          <button
            onClick={clearAll}
            className="text-[11px] font-semibold text-[#7b2d8e] hover:underline cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* 0. COMBO OFFERS Dropdown */}
      <FilterSection
        title="Combo Offers"
        isOpen={openSections.combos}
        onToggle={() => toggleSection("combos")}
        activeCount={showCombosOnly ? 1 : 0}
      >
        <label className="flex items-center gap-2.5 cursor-pointer group py-1 px-1.5 rounded-lg hover:bg-emerald-50/60 transition-colors">
          <input
            type="checkbox"
            checked={showCombosOnly}
            onChange={(e) => {
              setShowCombosOnly(e.target.checked);
              setCurrentPage(1);
            }}
            className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
          />
          <span className="text-xs font-semibold text-[#7b2d8e] group-hover:underline transition-colors flex-1 flex items-center gap-1.5">
            Special Combo Deals
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#7b2d8e]">
            {combosList.length} Deals
          </span>
        </label>
      </FilterSection>

      {/* 0.5 HIJAB BUNDLES Dropdown */}
      <FilterSection
        title="Hijab Bundles"
        isOpen={openSections.bundles}
        onToggle={() => toggleSection("bundles")}
        activeCount={showBundlesOnly ? 1 : 0}
      >
        <label className="flex items-center gap-2.5 cursor-pointer group py-1 px-1.5 rounded-lg hover:bg-[#fdf2f6] transition-colors">
          <input
            type="checkbox"
            checked={showBundlesOnly}
            onChange={(e) => {
              setShowBundlesOnly(e.target.checked);
              setCurrentPage(1);
            }}
            className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
          />
          <span className="text-xs font-semibold text-[#7b2d8e] group-hover:underline transition-colors flex-1 flex items-center gap-1.5">
            Complete Shade Boxes
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f8edf5] text-[#7b2d8e]">
            {bundlesList.length} Sets
          </span>
        </label>
      </FilterSection>

      {/* 1. CATEGORIES Dropdown */}
      <FilterSection
        title="Categories"
        isOpen={openSections.categories}
        onToggle={() => toggleSection("categories")}
        activeCount={selectedCategories.length}
      >
        {displayCategories.map((cat) => (
          <label key={cat.id} className="flex items-center gap-2.5 cursor-pointer group py-0.5">
            <input
              type="checkbox"
              checked={selectedCategories.includes(cat.slug)}
              onChange={() => toggleCategory(cat.slug)}
              className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
            />
            <span className="text-xs text-stone-700 group-hover:text-[#7b2d8e] transition-colors flex-1">
              {cat.name}
            </span>
            <span className="text-[10px] text-stone-400">({categoryCounts[cat.slug] ?? 0})</span>
          </label>
        ))}
      </FilterSection>

      {/* 2. PRICE RANGE Dropdown */}
      <FilterSection
        title="Price Range"
        isOpen={openSections.price}
        onToggle={() => toggleSection("price")}
        activeCount={selectedPriceRanges.length}
      >
        {PRICE_RANGES.map((range, i) => (
          <label key={i} className="flex items-center gap-2.5 cursor-pointer group py-0.5">
            <input
              type="checkbox"
              checked={selectedPriceRanges.includes(i)}
              onChange={() => togglePriceRange(i)}
              className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
            />
            <span className="text-xs text-stone-700 group-hover:text-[#7b2d8e] transition-colors">
              {range.label}
            </span>
          </label>
        ))}
      </FilterSection>

      {/* 3. AVAILABILITY Dropdown */}
      <FilterSection
        title="Availability"
        isOpen={openSections.availability}
        onToggle={() => toggleSection("availability")}
        activeCount={(inStockOnly ? 1 : 0) + (outOfStockOnly ? 1 : 0)}
      >
        <label className="flex items-center gap-2.5 cursor-pointer group py-0.5">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setCurrentPage(1);
            }}
            className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
          />
          <span className="text-xs text-stone-700 group-hover:text-[#7b2d8e] transition-colors">
            In Stock ({inStockCount})
          </span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer group py-0.5">
          <input
            type="checkbox"
            checked={outOfStockOnly}
            onChange={(e) => {
              setOutOfStockOnly(e.target.checked);
              setCurrentPage(1);
            }}
            className="w-3.5 h-3.5 rounded border-stone-300 accent-[#7b2d8e] cursor-pointer"
          />
          <span className="text-xs text-stone-700 group-hover:text-[#7b2d8e] transition-colors">
            Out of Stock ({outOfStockCount})
          </span>
        </label>
      </FilterSection>

      {/* Brand watermark */}
      <div className="mt-6 p-4 rounded-2xl bg-[#f6eef8] border border-[#efd9ea] text-center">
        <Leaf className="w-8 h-8 text-[#7b2d8e]/30 mx-auto mb-2" />
        <p className="text-[10px] text-stone-500 leading-relaxed font-medium">
          Every hijab is quality-checked before it leaves our boutique.
        </p>
      </div>
    </aside>
  );

  return (
    <div className="w-full bg-[#fdf8fa]">
      {/* ════════════════════════════════════════
          HERO BANNER — Single Static Banner
         ════════════════════════════════════════ */}
      <section className="relative w-full overflow-hidden bg-[#2d1238] border-b border-[#e8e4d8]">
        <div className="relative w-full min-h-[360px] sm:min-h-[440px] lg:h-[480px] flex items-center">
          
          {/* Static Single Banner Image */}
          <div className="absolute inset-0 z-0">
            <Image
              src={siteImages?.shop_banner || "/images/banners/banner_shop.png"}
              alt="Zuhi Hijabs – Shop Collections"
              fill
              priority
              className="object-cover object-right-top"
              sizes="100vw"
            />
          </div>

          {/* Left-focused gradient for clear text contrast */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#2d1238]/90 via-[#2d1238]/50 to-transparent z-[5] pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2d1238]/70 via-transparent to-transparent z-[5] pointer-events-none" />

          {/* Left-aligned Content */}
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-12 sm:py-16">
            <div className="max-w-xl flex flex-col items-start text-left space-y-2.5 sm:space-y-3.5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f7b8d8] text-xs font-bold uppercase tracking-[0.2em] shadow-sm">
                Boutique Collection
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-bold text-white tracking-tight leading-[1.15] drop-shadow-lg">
                <span>Drape Your Story,</span>
                <span className="block mt-0.5 sm:mt-1 text-[#fcd34d] drop-shadow-[0_2px_12px_rgba(252,211,77,0.35)]">One Hijab at a Time</span>
              </h1>
              <p className="text-xs sm:text-sm md:text-base text-stone-200 leading-relaxed font-normal max-w-lg drop-shadow-md">
                Premium modal, chiffon, satin and printed hijabs — curated in Coimbatore, delivered across India.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          MAIN CONTENT: SIDEBAR + PRODUCTS
         ════════════════════════════════════════ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Breadcrumb */}
        <nav className="text-xs text-stone-400 flex items-center gap-1.5 mb-6">
          <Link href="/" className="hover:text-[#7b2d8e] transition-colors">Home</Link>
          <span>›</span>
          <span className="text-[#7b2d8e] font-semibold">Shop</span>
        </nav>

        {/* ── SLIDE-OVER FILTER DRAWER (Mobile & Desktop) ── */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-full max-w-xs sm:max-w-sm bg-white shadow-2xl z-50 flex flex-col h-full animate-in slide-in-from-left duration-300">
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-[#fdf8fa]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#7b2d8e]" />
                  <span className="font-serif font-bold text-base text-[#2d1238]">Filter Products</span>
                  {hasFilters && (
                    <span className="w-5 h-5 rounded-full bg-[#7b2d8e] text-white text-[10px] font-bold flex items-center justify-center">
                      {selectedCategories.length + selectedPriceRanges.length + (inStockOnly ? 1 : 0) + (outOfStockOnly ? 1 : 0)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {hasFilters && (
                    <button
                      onClick={clearAll}
                      className="text-xs font-semibold text-[#7b2d8e] hover:underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-1 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                    aria-label="Close filters"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5">
                <SidebarContent />
              </div>

              {/* Drawer Footer */}
              <div className="p-4 border-t border-stone-200 bg-[#fdf8fa]">
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] text-white text-xs font-bold transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>View Results ({filteredProducts.length} Products)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── 2-COLUMN LAYOUT: DESKTOP SIDEBAR + PRODUCTS (Matching User Reference Image) ── */}
        <div className="flex flex-col lg:flex-row items-start gap-7">
          {/* Desktop Left Sidebar Card (Permanent on lg+ screens, matching reference screenshot) */}
          <div className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-24">
            <div className="bg-white rounded-3xl p-5 shadow-xs border border-stone-200/80">
              <SidebarContent />
            </div>
          </div>

          {/* Right Main Products Area */}
          <div className="flex-1 min-w-0 w-full">
            {/* ── ALL PRODUCTS HEADER ── */}
            <section id="all-products">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#2d1238]">
                  All Products
                </h2>

                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  {/* Filter toggle button - opens filter drawer on mobile (< lg) */}
                  <button
                    onClick={() => setSidebarOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-[#7b2d8e] hover:text-[#7b2d8e] shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                  >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#7b2d8e]" />
                  <span>Filter Products</span>
                  {hasFilters && (
                    <span className="w-4 h-4 rounded-full bg-[#7b2d8e] text-white text-[9px] flex items-center justify-center font-bold">
                      {selectedCategories.length + selectedPriceRanges.length + (inStockOnly ? 1 : 0) + (outOfStockOnly ? 1 : 0)}
                    </span>
                  )}
                </button>

                {/* Sort */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="text-xs border border-stone-200 rounded-xl px-3 py-1.5 bg-white text-stone-700 focus:outline-none focus:border-[#7b2d8e] cursor-pointer"
                >
                  <option value="popularity">Sort by: Popularity</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>

                {/* View toggle */}
                <div className="flex items-center border border-stone-200 rounded-xl overflow-hidden bg-white">
                  <button
                    onClick={() => setViewMode("grid")}
                    className={`p-1.5 transition-colors cursor-pointer ${viewMode === "grid" ? "bg-[#7b2d8e] text-white" : "text-stone-500 hover:text-[#7b2d8e]"}`}
                    aria-label="Grid view"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setViewMode("list")}
                    className={`p-1.5 transition-colors cursor-pointer ${viewMode === "list" ? "bg-[#7b2d8e] text-white" : "text-stone-500 hover:text-[#7b2d8e]"}`}
                    aria-label="List view"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                {/* Count */}
                <span className="hidden sm:block text-xs text-stone-500 whitespace-nowrap">
                  Showing {filteredProducts.length > 0 ? (safeCurrentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(safeCurrentPage * PAGE_SIZE, filteredProducts.length)} of {filteredProducts.length} products
                </span>
              </div>
            </div>

            {/* Active filter chips */}
            {hasFilters && (
              <div className="flex flex-wrap items-center gap-2 mb-5 p-2.5 bg-white rounded-xl border border-stone-200/70">
                <span className="text-[11px] text-stone-400 font-medium">Active filters:</span>
                {showCombosOnly && (
                  <button
                    onClick={() => setShowCombosOnly(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-[#7b2d8e] text-[11px] font-semibold hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    title="Remove combo filter"
                  >
                    <span>Combos Only</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {showBundlesOnly && (
                  <button
                    onClick={() => setShowBundlesOnly(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[11px] font-semibold hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    title="Remove bundle filter"
                  >
                    <span>Hijab Bundles Only</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {selectedCategories.map((slug) => {
                  const cat = displayCategories.find((c) => c.slug === slug) || liveCategories.find((c) => c.slug === slug);
                  return (
                    <button
                      key={slug}
                      onClick={() => toggleCategory(slug)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[11px] font-semibold hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                      title="Remove filter"
                    >
                      <span>{cat?.name ?? slug}</span>
                      <X className="w-3 h-3" />
                    </button>
                  );
                })}
                {selectedPriceRanges.map((index) => {
                  const range = PRICE_RANGES[index];
                  return (
                    <button
                      key={index}
                      onClick={() => togglePriceRange(index)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[11px] font-semibold hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                      title="Remove filter"
                    >
                      <span>{range?.label}</span>
                      <X className="w-3 h-3" />
                    </button>
                  );
                })}
                {inStockOnly && (
                  <button
                    onClick={() => setInStockOnly(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[11px] font-semibold hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    title="Remove filter"
                  >
                    <span>In Stock</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                {outOfStockOnly && (
                  <button
                    onClick={() => setOutOfStockOnly(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fee2e2] text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                    title="Remove filter"
                  >
                    <span>Out of Stock</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  onClick={clearAll}
                  className="text-[11px] text-[#7b2d8e] font-semibold hover:underline ml-1 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Product grid (Paginated products) */}
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5"
                  : "flex flex-col gap-3"
              }
            >
              {paginatedProducts.map((product) =>
                viewMode === "grid" ? (
                  <ShopProductCard key={product.id} product={product} />
                ) : (
                  <ShopProductListItem key={product.id} product={product} />
                )
              )}
            </div>

              {/* No results */}
              {filteredProducts.length === 0 && (
                <div className="py-16 text-center">
                  <Leaf className="w-12 h-12 text-stone-200 mx-auto mb-3" />
                  <p className="text-sm text-stone-500 font-medium">No products match your filters.</p>
                  <button
                    onClick={clearAll}
                    className="mt-3 text-xs text-[#7b2d8e] font-semibold underline"
                  >
                    Clear filters
                  </button>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 ? (
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-10">
                  <button
                    onClick={() => handlePageChange(safeCurrentPage - 1)}
                    disabled={safeCurrentPage === 1}
                    className="px-2.5 sm:px-3 h-8 rounded-lg text-xs font-semibold bg-white border border-stone-200 text-stone-600 hover:border-[#7b2d8e] hover:text-[#7b2d8e] disabled:opacity-40 disabled:pointer-events-none transition-all flex items-center gap-1 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Prev</span>
                  </button>

                  {paginationPages.map((pageItem, idx) => {
                    if (pageItem === "...") {
                      return (
                        <span
                          key={`ellipsis-${idx}`}
                          className="w-7 h-8 flex items-center justify-center text-xs font-bold text-stone-400 select-none"
                        >
                          ...
                        </span>
                      );
                    }
                    const pageNum = Number(pageItem);
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          pageNum === safeCurrentPage
                            ? "bg-[#7b2d8e] text-white shadow-sm"
                            : "bg-white border border-stone-200 text-stone-600 hover:border-[#7b2d8e] hover:text-[#7b2d8e]"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => handlePageChange(safeCurrentPage + 1)}
                    disabled={safeCurrentPage === totalPages}
                    className="px-2.5 sm:px-3 h-8 rounded-lg text-xs font-semibold bg-white border border-stone-200 text-stone-600 hover:border-[#7b2d8e] hover:text-[#7b2d8e] disabled:opacity-40 disabled:pointer-events-none transition-all flex items-center gap-1 cursor-pointer"
                    aria-label="Next page"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-1.5 mt-10">
                  <span className="w-8 h-8 rounded-lg text-xs font-semibold bg-[#7b2d8e] text-white flex items-center justify-center shadow-sm">
                    1
                  </span>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
