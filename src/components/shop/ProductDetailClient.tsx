"use client";

import React, { useState, useEffect } from "react";
import { ShoppingBag, Check, ShieldCheck, Truck, RefreshCw, Heart, Sparkles, Zap, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Product, ProductVariant } from "@/types";
import { useCart } from "@/context/CartContext";
import { NotifyMe } from "@/components/zuhi/NotifyMe";
import { shadeOf, extractShadeName } from "@/lib/style-intel";
import { getTieredUnitPrice, normalizePriceTiers } from "@/lib/bulk-pricing";
import { trackViewContent } from "@/lib/meta-pixel";

interface ProductDetailClientProps {
  product: Product;
}

export const ProductDetailClient: React.FC<ProductDetailClientProps> = ({ product }) => {
  const { addToCart, cart, showToast } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);

  // Meta Pixel + Conversions API: one ViewContent per product opened
  useEffect(() => {
    trackViewContent({ id: product.id, name: product.name, price: Number(product.price) || 0, quantity: 1 });
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Use product variants if available, otherwise fallback to product.weight
  const variantList: ProductVariant[] =
    product.variants && product.variants.length > 0
      ? product.variants
      : [{ size: product.weight || "Standard", price: product.price }];

  const isBundle =
    product.categorySlug === "hijab-bundles" || variantList.some((v) => Boolean(v.shades));
  const hasPerImageVariants = variantList.some((v) => typeof v.imageIndex === "number");
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const visibleVariants = isBundle
    ? variantList
    : hasPerImageVariants
    ? (() => {
        const matched = variantList.filter((v) => v.imageIndex === activeImageIndex);
        return matched.length > 0 ? matched : variantList;
      })()
    : variantList;

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(visibleVariants[0]);

  useEffect(() => {
    if (!hasPerImageVariants || typeof window === "undefined") return;
    const onSlideChange = (e: Event) => {
      const detail = (e as CustomEvent<{ productId?: string; index?: number }>).detail;
      if (detail?.productId !== product.id || typeof detail.index !== "number") return;
      const nextIdx = detail.index;
      setActiveImageIndex(nextIdx);
      const matched = variantList.filter((v) => v.imageIndex === nextIdx);
      if (matched.length > 0) {
        setSelectedVariant(matched[0]);
      }
    };
    window.addEventListener("productGalleryIndex", onSlideChange);
    return () => window.removeEventListener("productGalleryIndex", onSlideChange);
  }, [hasPerImageVariants, product.id, variantList]);

  const currentPrice = selectedVariant?.price || product.price;

  const selectedVariantStock =
    typeof selectedVariant?.stock === "number" ? selectedVariant.stock : product.stock;
  const isOutOfStock =
    product.inStock === false ||
    (selectedVariantStock !== undefined && selectedVariantStock !== null && selectedVariantStock <= 0);

  const variantMaxLimit =
    selectedVariant?.maxOrderQuantity && selectedVariant.maxOrderQuantity > 0
      ? Math.floor(selectedVariant.maxOrderQuantity)
      : null;
  const productMaxLimit =
    product.maxOrderQuantity && product.maxOrderQuantity > 0
      ? Math.floor(product.maxOrderQuantity)
      : null;
  const activeMaxLimit = variantMaxLimit ?? productMaxLimit;
  const inBagForLimit =
    variantMaxLimit !== null
      ? cart
          .filter(
            (i) =>
              i.product.id === product.id &&
              (i.selectedWeight || i.product.weight || "Standard") === selectedVariant.size
          )
          .reduce((s, i) => s + i.quantity, 0)
      : cart
          .filter((i) => i.product.id === product.id)
          .reduce((s, i) => s + i.quantity, 0);
  const remainingForLimit =
    activeMaxLimit !== null ? Math.max(0, activeMaxLimit - inBagForLimit) : null;
  const maxSelectableQty =
    remainingForLimit !== null
      ? Math.max(1, remainingForLimit)
      : selectedVariantStock !== undefined && selectedVariantStock !== null
      ? Math.max(1, selectedVariantStock)
      : 999;

  useEffect(() => {
    setQuantity((q) => Math.min(q, maxSelectableQty));
  }, [maxSelectableQty, selectedVariant.size]);

  const isInCart = cart.some(
    (item) =>
      item.product.id === product.id &&
      (item.selectedWeight || item.product.weight || "Standard") === selectedVariant.size
  );

  /* Mobile: sticky buy bar above the bottom nav once the main button scrolls out of view */
  const ctaRef = React.useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = React.useState(false);
  React.useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setShowSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const router = useRouter();
  // Product code shown to shoppers and sent in WhatsApp orders (first size's SKU without the size suffix)
  const productCode = (variantList[0]?.sku || "").replace(/-\d+$/, "");
  const whatsappOrderUrl = `https://wa.me/917010681385?text=${encodeURIComponent(
    `Assalamu alaikum, I'd like to order:\n${product.name}${productCode ? ` (Code: ${productCode})` : ""}\nSize: ${selectedVariant.size}\nQty: ${quantity}\nPrice: ₹${currentPrice * quantity}\nhttps://zuhihijabs.in/product/${product.slug}`
  )}`;
  const handleBuyNow = () => {
    if (isOutOfStock) return;
    if (!isInCart) addToCart({ ...product, price: currentPrice, weight: selectedVariant.size }, quantity, selectedVariant.size);
    router.push("/checkout");
  };

  const handleAddToCart = (e?: React.MouseEvent) => {
    if (isOutOfStock) return;
    addToCart(
      {
        ...product,
        price: currentPrice,
        weight: selectedVariant.size,
      },
      quantity,
      selectedVariant.size,
      e
    );
  };

  const selectedBundleShades = (selectedVariant?.shades || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Selected Bundle Card Shades (Dynamic per selected Card A / B / C...) */}
      {isBundle && selectedBundleShades.length > 0 && (
        <div className="rounded-2xl border border-[#e7cde2] bg-[#fdf7fc] p-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7b2d8e]">
            {selectedVariant.size} — Shades Included ({selectedBundleShades.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {selectedBundleShades.map((shade) => (
              <span
                key={shade}
                className="px-2.5 py-1 rounded-full bg-white border border-[#ecd3de] text-[#45112f] text-xs font-medium shadow-2xs"
              >
                {shade}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Weight / Size / Shade / Card Selector */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider">
            {isBundle
              ? "Select Card / Box"
              : hasPerImageVariants
              ? visibleVariants.length < variantList.length && typeof visibleVariants[0]?.imageIndex === "number"
                ? `Select Shade (${visibleVariants[0].imageIndex === 0 ? "Main" : `Card ${String.fromCharCode(64 + (visibleVariants[0].imageIndex as number))}`})`
                : "Select Shade"
              : "Select Size / Quantity"}
          </label>
          <div className="flex items-center gap-2">
            {isOutOfStock && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                Out of Stock
              </span>
            )}
            <span className="text-xs text-[#7b2d8e] font-bold">
              Selected: {selectedVariant.size} (₹{currentPrice})
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {visibleVariants.map((v, idx) => {
            const isSelected = selectedVariant.size === v.size && selectedVariant.sku === v.sku;
            const vOut = typeof v.stock === "number" && v.stock <= 0;
            return (
              <button
                key={`${v.sku || ""}-${v.size}-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedVariant(v);
                  if (isBundle && typeof v.imageIndex === "number" && typeof window !== "undefined") {
                    window.dispatchEvent(
                      new CustomEvent("setProductGalleryIndex", {
                        detail: { productId: product.id, index: v.imageIndex },
                      })
                    );
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#7b2d8e] bg-[#f8edf5] text-[#7b2d8e] ring-2 ring-[#7b2d8e]/20 font-bold shadow-xs"
                    : vOut
                    ? "border-stone-200 bg-stone-50 text-stone-400 line-through"
                    : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                }`}
              >
                <span>{v.size}</span>
                {vOut && <span className="ml-1 text-[10px] text-red-500 no-underline">(Out)</span>}
                {!hasPerImageVariants && v.price && (
                  <span className="ml-1.5 opacity-80 font-normal">
                    - ₹{v.price}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk Quantity Pricing Strip (Buy More, Save More) */}
      {normalizePriceTiers(product.priceTiers).length > 0 && (
        <div className="rounded-2xl border border-[#e7cde2] bg-[#fdf7fc] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e]">
              ✨ Buy More, Save More (Mix &amp; Match Colours)
            </span>
            {getTieredUnitPrice(currentPrice, quantity, product.priceTiers) < currentPrice && (
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                ₹{getTieredUnitPrice(currentPrice, quantity, product.priceTiers)}/pc applied!
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setQuantity(1)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                getTieredUnitPrice(currentPrice, quantity, product.priceTiers) === currentPrice
                  ? "border-[#7b2d8e] bg-white text-[#7b2d8e] shadow-2xs"
                  : "border-stone-200 bg-white/70 text-stone-600"
              }`}
            >
              1 pc: ₹{currentPrice}
            </button>
            {normalizePriceTiers(product.priceTiers).map((tier) => {
              const active = getTieredUnitPrice(currentPrice, quantity, product.priceTiers) === tier.price;
              return (
                <button
                  key={tier.minQty}
                  type="button"
                  onClick={() => setQuantity(tier.minQty)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? "border-[#7b2d8e] bg-[#7b2d8e] text-white shadow-xs"
                      : "border-[#dfc2da] bg-white text-[#2d1238] hover:border-[#7b2d8e]"
                  }`}
                >
                  Buy {tier.minQty}+: ₹{tier.price}/pc
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Purchase Limit Notice (per-colour or product-level) */}
      {activeMaxLimit !== null && (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold border flex items-center justify-between gap-2 ${
            remainingForLimit === 0
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-[#f8edf5] border-[#e7cde2] text-[#7b2d8e]"
          }`}
        >
          <span>
            {remainingForLimit === 0
              ? `Purchase limit reached: Max ${activeMaxLimit} per order (${inBagForLimit}/${activeMaxLimit} in bag)`
              : variantMaxLimit !== null
              ? `Purchase Limit (${selectedVariant.size}): Max ${activeMaxLimit} ${activeMaxLimit === 1 ? "unit" : "units"} per order`
              : `Purchase Limit: Max ${activeMaxLimit} ${activeMaxLimit === 1 ? "unit" : "units"} per order`}
          </span>
          {inBagForLimit > 0 && remainingForLimit !== null && remainingForLimit > 0 && (
            <span className="text-[11px] font-bold">({remainingForLimit} more allowed)</span>
          )}
        </div>
      )}

      {/* Quantity & Add to Cart button */}
      <div ref={ctaRef} aria-hidden className="h-0" />
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 pt-2">
        <div className="flex items-center gap-3">
          <div className="flex-1 sm:flex-initial flex items-center justify-between border border-stone-200 rounded-2xl bg-white shadow-2xs overflow-hidden h-12">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className={`px-4 h-full font-bold text-base transition-colors ${
                isOutOfStock ? "text-stone-300 cursor-not-allowed" : "text-stone-600 hover:bg-stone-100"
              }`}
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className={`w-10 text-center font-bold text-sm ${isOutOfStock ? "text-stone-400" : "text-stone-900"}`}>
              {quantity}
            </span>
            <button
              type="button"
              disabled={isOutOfStock || quantity >= maxSelectableQty || remainingForLimit === 0}
              onClick={() => {
                if (activeMaxLimit !== null && quantity >= maxSelectableQty) {
                  showToast("Purchase Limit Reached", `Maximum ${activeMaxLimit} per order for ${product.name}.`, product.image);
                  return;
                }
                setQuantity((q) => Math.min(maxSelectableQty, q + 1));
              }}
              className={`px-4 h-full font-bold text-base transition-colors ${
                isOutOfStock || quantity >= maxSelectableQty || remainingForLimit === 0
                  ? "text-stone-300 cursor-not-allowed"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>

          {/* Wishlist Button on Mobile */}
          <button
            type="button"
            onClick={toggleWishlist}
            className={`sm:hidden h-12 w-12 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center justify-center shadow-xs active:scale-95 shrink-0 ${
              isWishlisted
                ? "bg-red-50 border-red-200 text-red-500"
                : "bg-white border-stone-200 text-stone-600 hover:text-red-500 hover:border-red-200"
            }`}
            aria-label={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
            title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
          >
            <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
          </button>
        </div>

        {isOutOfStock ? (
          <button
            type="button"
            disabled
            className="w-full sm:flex-1 min-h-[48px] py-3.5 px-6 rounded-2xl bg-stone-100 text-stone-400 font-semibold text-sm sm:text-base flex items-center justify-center gap-2.5 border border-stone-200 cursor-not-allowed"
          >
            <span>Out of Stock</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleAddToCart}
            className="w-full sm:flex-1 min-h-[48px] py-3.5 px-6 rounded-2xl bg-[#7b2d8e] hover:bg-[#5e2170] active:scale-98 text-white font-medium text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
          >
            {isInCart ? (
              <>
                <Check className="w-5 h-5 text-emerald-300" />
                <span>Add More to Bag</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-5 h-5" />
                <span>Add to Cart – ₹{getTieredUnitPrice(currentPrice, quantity, product.priceTiers) * quantity}</span>
              </>
            )}
          </button>
        )}

        {/* Wishlist Button on Desktop */}
        <button
          type="button"
          onClick={toggleWishlist}
          className={`hidden sm:flex p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer items-center justify-center shadow-xs hover:scale-105 active:scale-95 shrink-0 ${
            isWishlisted
              ? "bg-red-50 border-red-200 text-red-500"
              : "bg-white border-stone-200 text-stone-600 hover:text-red-500 hover:border-red-200"
          }`}
          aria-label={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
          title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
        >
          <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
        </button>
      </div>

      {isOutOfStock && (
        <NotifyMe
          slug={product.slug}
          name={product.name}
          productId={product.id}
          currentShade={extractShadeName(product.name)}
          shadeHex={shadeOf({ slug: product.slug, name: product.name })?.hex}
          variantSize={selectedVariant?.size}
        />
      )}

      {/* Quick order: straight to checkout, or order on WhatsApp with the product details filled in */}
      {!isOutOfStock && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleBuyNow}
            className="min-h-[48px] px-4 rounded-2xl bg-[#b1276f] hover:bg-[#8d2560] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Zap className="w-4 h-4" /> Buy Now
          </button>
          <a
            href={whatsappOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-4 rounded-2xl bg-[#25D366] hover:bg-[#1eb457] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <MessageCircle className="w-4 h-4" /> Order on WhatsApp
          </a>
        </div>
      )}

      {/* AI helpers – small links, keep the page as it is */}
      {!["hijab-essentials", "head-caps", "handbags-collection"].includes(product.categorySlug) && (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/shade-mirror?shade=${encodeURIComponent(product.slug)}`}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#7b2d8e]/30 bg-white text-[#7b2d8e] text-xs sm:text-sm font-semibold hover:bg-[#7b2d8e]/5 transition-colors"
          >
            <Sparkles className="w-4 h-4" /> Try this shade on you
          </Link>
          <Link
            href="/stylist"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs sm:text-sm font-semibold hover:border-[#7b2d8e]/40 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#b1276f]" /> Ask AI Stylist
          </Link>
        </div>
      )}

      {/* Trust Badges */}
      <div className="grid grid-cols-1 xs:grid-cols-3 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-6 border-t border-stone-200/60 text-stone-600 text-[11px] sm:text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Premium, quality-checked fabric</span>
        </div>
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Fast dispatch from Coimbatore</span>
        </div>
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Quality Guaranteed</span>
        </div>
      </div>
      {/* Sticky mobile buy bar */}
      <div
        className={`lg:hidden fixed inset-x-0 z-30 bottom-[calc(4rem+env(safe-area-inset-bottom))] px-3 pb-2 transition-all duration-300 ${showSticky ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0 pointer-events-none"}`}
        aria-hidden={!showSticky}
      >
        <div className="flex items-center gap-3 bg-white/95 backdrop-blur-xl rounded-2xl border border-[#f0dcea] shadow-[0_12px_30px_-10px_rgba(45,18,56,0.35)] p-2.5 pl-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-stone-500 truncate">{product.name} · {selectedVariant.size}</p>
            <p className="font-bold text-[#2d1238] leading-tight">₹{currentPrice * quantity}</p>
          </div>
          <button
            type="button"
            disabled={isOutOfStock}
            tabIndex={showSticky ? 0 : -1}
            onClick={handleAddToCart}
            className="min-h-[46px] px-5 rounded-xl bg-[#7b2d8e] active:scale-95 text-white font-semibold text-sm flex items-center gap-2 disabled:bg-stone-200 disabled:text-stone-400 transition-transform"
          >
            <ShoppingBag className="w-4 h-4" />
            {isOutOfStock ? "Out of stock" : isInCart ? "Add more" : "Add to cart"}
          </button>
        </div>
      </div>
    </div>
  );
};
