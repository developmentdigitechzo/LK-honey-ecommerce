"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Star, CheckCircle, ShoppingBag, ArrowRight, Heart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { NotifyMe } from "@/components/zuhi/NotifyMe";
import { shadeOf, extractShadeName } from "@/lib/style-intel";

export const QuickViewModal: React.FC = () => {
  const { quickViewProduct, closeQuickView, addToCart, showToast } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);

  const variantList =
    quickViewProduct?.variants && quickViewProduct.variants.length > 0
      ? quickViewProduct.variants
      : [{ size: quickViewProduct?.weight || "Standard", price: quickViewProduct?.price || 0 }];

  const [selectedVariant, setSelectedVariant] = useState(variantList[0]);

  useEffect(() => {
    if (quickViewProduct) {
      const vl =
        quickViewProduct.variants && quickViewProduct.variants.length > 0
          ? quickViewProduct.variants
          : [{ size: quickViewProduct.weight || "Standard", price: quickViewProduct.price }];
      setSelectedVariant(vl[0]);
      setQuantity(1);
    }
  }, [quickViewProduct]);

  useEffect(() => {
    if (!quickViewProduct) return;
    const checkWishlist = () => {
      try {
        const saved = localStorage.getItem("zuhi_wishlist");
        if (saved) {
          const list: string[] = JSON.parse(saved);
          setIsWishlisted(Array.isArray(list) && list.includes(quickViewProduct.id));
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
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const currentPrice = selectedVariant?.price || quickViewProduct.price;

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
        if (!list.includes(quickViewProduct.id)) list.push(quickViewProduct.id);
        showToast("Added to Wishlist", `${quickViewProduct.name} saved to your wishlist.`, quickViewProduct.image);
      } else {
        list = list.filter((id) => id !== quickViewProduct.id);
        showToast("Removed from Wishlist", `${quickViewProduct.name} removed from wishlist.`, quickViewProduct.image);
      }
      localStorage.setItem("zuhi_wishlist", JSON.stringify(list));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("wishlistUpdated"));
      }
    } catch {
      // LocalStorage error fallback
    }
  };

  const isOutOfStock =
    (quickViewProduct.stock !== undefined && quickViewProduct.stock <= 0) ||
    quickViewProduct.inStock === false;

  const handleAdd = (e?: React.MouseEvent) => {
    if (isOutOfStock) return;
    addToCart(
      {
        ...quickViewProduct,
        price: currentPrice,
        weight: selectedVariant.size,
      },
      quantity,
      selectedVariant.size,
      e
    );
    closeQuickView();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-forest-950/50 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={closeQuickView}
      />

      <div className="min-h-screen px-3 sm:px-4 text-center flex items-center justify-center py-6 sm:py-12">
        <div className="inline-block w-full max-w-3xl bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all border border-emerald-100 relative">
          <button
            onClick={closeQuickView}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/80 hover:bg-white text-stone-500 hover:text-stone-800 shadow-sm transition-all"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Image section */}
            <div className="relative aspect-square md:aspect-auto bg-cream-50 flex items-center justify-center p-8 overflow-hidden">
              <div className="relative w-full h-full min-h-[300px]">
                <Image
                  src={quickViewProduct.image}
                  alt={quickViewProduct.name}
                  fill
                  className="object-contain"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              </div>
              {isOutOfStock ? (
                <span className="absolute top-4 left-4 bg-red-600/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider backdrop-blur-xs shadow-sm">
                  Out of Stock
                </span>
              ) : (
                <span className="absolute top-4 left-4 bg-emerald-800 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Premium Fabric
                </span>
              )}
            </div>

            {/* Content section */}
            <div className="p-6 md:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                    {quickViewProduct.category}
                  </span>
                  <span className="text-stone-300">•</span>
                  <div className="flex items-center text-amber-500 text-xs">
                    <Star className="w-3.5 h-3.5 fill-current mr-1" />
                    <span className="font-semibold text-stone-700">{quickViewProduct.rating}</span>
                    <span className="text-stone-400 ml-1">({quickViewProduct.reviewCount})</span>
                  </div>
                </div>

                <h3 className="font-serif text-2xl font-bold text-forest-950 mb-1">
                  {quickViewProduct.name}
                </h3>
                <p className="text-xs text-stone-500 font-medium mb-2 flex items-center gap-2">
                  <span>Size: {selectedVariant.size}</span>
                  {isOutOfStock && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                      Out of Stock
                    </span>
                  )}
                </p>

                {variantList.length > 1 && (
                  <div className="mb-4">
                    <label className="block text-[11px] font-semibold text-stone-600 uppercase tracking-wider mb-1.5">
                      Select Variant
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {variantList.map((v) => (
                        <button
                          key={v.size}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            selectedVariant.size === v.size
                              ? "border-[#7b2d8e] bg-[#f8edf5] text-[#7b2d8e] ring-1 ring-[#7b2d8e]"
                              : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                          }`}
                        >
                          {v.size} {v.price ? `(₹${v.price})` : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-baseline gap-3 mb-4">
                  <span className="text-2xl font-bold text-forest-900">
                    ₹{currentPrice}
                  </span>
                  {quickViewProduct.originalPrice && (
                    <span className="text-sm text-stone-400 line-through">
                      ₹{quickViewProduct.originalPrice}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    Inclusive of all taxes
                  </span>
                </div>

                <p className="text-xs text-stone-600 leading-relaxed mb-4 line-clamp-3">
                  {quickViewProduct.description}
                </p>

                {quickViewProduct.benefits && (
                  <div className="space-y-1.5 mb-6">
                    {quickViewProduct.benefits.slice(0, 3).map((benefit, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-stone-700">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{benefit}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-stone-100">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex items-center justify-between sm:justify-start gap-3">
                    <div className="flex items-center border border-stone-200 rounded-xl overflow-hidden bg-stone-50">
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className={`px-3 py-2 min-h-[44px] min-w-[40px] flex items-center justify-center transition-colors ${
                          isOutOfStock ? "text-stone-300 cursor-not-allowed" : "text-stone-600 hover:bg-stone-200/50"
                        }`}
                      >
                        -
                      </button>
                      <span className={`px-3 font-semibold text-sm ${isOutOfStock ? "text-stone-400" : "text-stone-800"}`}>
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => setQuantity((q) => q + 1)}
                        className={`px-3 py-2 min-h-[44px] min-w-[40px] flex items-center justify-center transition-colors ${
                          isOutOfStock ? "text-stone-300 cursor-not-allowed" : "text-stone-600 hover:bg-stone-200/50"
                        }`}
                      >
                        +
                      </button>
                    </div>

                    <button
                      onClick={toggleWishlist}
                      className={`sm:hidden w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-xs hover:scale-105 active:scale-95 ${
                        isWishlisted
                          ? "bg-red-50 border-red-200 text-red-500"
                          : "bg-white border-stone-200 text-stone-600 hover:text-red-500 hover:border-red-200"
                      }`}
                      aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                      title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    >
                      <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
                    </button>
                  </div>

                  {isOutOfStock ? (
                    <button
                      type="button"
                      disabled
                      className="flex-1 py-3 min-h-[48px] px-5 rounded-full bg-stone-100 text-stone-400 font-semibold text-sm flex items-center justify-center gap-2 border border-stone-200 cursor-not-allowed text-center"
                    >
                      <span>Out of Stock</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleAdd}
                      className="flex-1 py-3 min-h-[48px] px-5 rounded-full bg-forest-800 hover:bg-forest-900 text-white font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow cursor-pointer text-center break-words"
                    >
                      <ShoppingBag className="w-4 h-4 shrink-0" />
                      <span>Add to Cart (₹{currentPrice * quantity})</span>
                    </button>
                  )}

                  <button
                    onClick={toggleWishlist}
                    className={`hidden sm:flex w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border transition-all items-center justify-center cursor-pointer shadow-xs hover:scale-105 active:scale-95 shrink-0 ${
                      isWishlisted
                        ? "bg-red-50 border-red-200 text-red-500"
                        : "bg-white border-stone-200 text-stone-600 hover:text-red-500 hover:border-red-200"
                    }`}
                    aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                  >
                    <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`} />
                  </button>
                </div>

                {isOutOfStock && (
                  <NotifyMe
                    slug={quickViewProduct.slug}
                    name={quickViewProduct.name}
                    productId={quickViewProduct.id}
                    currentShade={extractShadeName(quickViewProduct.name)}
                    shadeHex={shadeOf({ slug: quickViewProduct.slug, name: quickViewProduct.name })?.hex}
                    variantSize={selectedVariant?.size}
                  />
                )}

                <Link
                  href={`/product/${quickViewProduct.slug}`}
                  onClick={closeQuickView}
                  className="w-full text-center text-xs font-semibold text-forest-800 hover:text-emerald-700 py-1 flex items-center justify-center gap-1"
                >
                  <span>View Full Product Specifications</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
