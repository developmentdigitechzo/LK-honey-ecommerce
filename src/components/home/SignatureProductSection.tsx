"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sparkles,
  ShoppingCart,
  ShieldCheck,
  Truck,
  Leaf,
  Droplet,
  FlaskConical,
  Flame,
  Heart,
  Award,
  Check,
} from "lucide-react";
import { SpotlightProductData } from "@/lib/spotlight-store";
import { useCart } from "@/context/CartContext";
import { Product } from "@/types";

interface SignatureProductSectionProps {
  initialData?: SpotlightProductData;
  linkedProduct?: Product;
}

export const SignatureProductSection: React.FC<SignatureProductSectionProps> = ({
  initialData,
  linkedProduct,
}) => {
  const data = initialData;
  const { addToCart, openCart } = useCart();

  const spotlightVariants = data?.variants || [];
  const useLinkedVariants =
    spotlightVariants.length <= 1 &&
    Boolean(linkedProduct?.variants && linkedProduct.variants.length > 1);

  const effectiveVariants = useLinkedVariants
    ? linkedProduct!.variants!.map((v, idx) => ({
        size: v.size,
        price: v.price ?? linkedProduct!.price,
        mrp: v.mrp ?? linkedProduct!.mrp ?? 0,
        colorName: v.size,
        colorHex: v.color,
        image:
          typeof v.imageIndex === "number" && linkedProduct?.images?.[v.imageIndex]
            ? linkedProduct.images[v.imageIndex]
            : undefined,
        isPopular: idx === 0,
      }))
    : spotlightVariants;

  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (effectiveVariants.length === 0) return 0;
    const popularIdx = effectiveVariants.findIndex((v) => v.isPopular);
    return popularIdx > -1 ? popularIdx : 0;
  });

  const [quantity, setQuantity] = useState<number>(1);
  const [isAdding, setIsAdding] = useState<boolean>(false);

  if (!data || !data.enabled) {
    return null;
  }

  const selectedVariant = effectiveVariants[selectedIndex] || {
    size: "Standard",
    price: linkedProduct?.price || 459,
    mrp: linkedProduct?.mrp || 532,
  };

  const activeImage = selectedVariant.image || data.image || linkedProduct?.image || "";
  const isColorVariant = Boolean(
    effectiveVariants.some((v) => v.colorHex || v.colorName) ||
    data.title.toLowerCase().includes("bag")
  );
  const hasMultipleOptions = effectiveVariants.length > 1;
  const cleanFallbackSlug = data.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const realSlug = linkedProduct?.slug || cleanFallbackSlug;

  const handleAddToCart = () => {
    setIsAdding(true);

    const chosenLabel = selectedVariant.colorName || selectedVariant.size;
    const cartProduct: Product = linkedProduct
      ? {
          ...linkedProduct,
          price: selectedVariant.price || linkedProduct.price,
          weight: chosenLabel,
          image: activeImage || linkedProduct.image,
        }
      : {
          id: `spotlight-${cleanFallbackSlug}-${chosenLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: `${data.title}${selectedVariant.colorName ? ` - ${selectedVariant.colorName}` : ""}`,
          slug: cleanFallbackSlug,
          price: selectedVariant.price,
          originalPrice: selectedVariant.mrp,
          mrp: selectedVariant.mrp,
          weight: chosenLabel,
          image: activeImage,
          category: data.title.toLowerCase().includes("bag") ? "Handbags Collection" : "Cotton Collection",
          categorySlug: data.title.toLowerCase().includes("bag") ? "handbags-collection" : "cotton-collection",
          rating: data.rating || 4.9,
          reviewCount: data.reviewCount || 184,
          description: data.description,
          inStock: true,
        };

    addToCart(cartProduct, quantity, chosenLabel);

    setTimeout(() => {
      setIsAdding(false);
      openCart();
    }, 400);
  };

  const renderIcon = (iconName?: string) => {
    switch (iconName?.toLowerCase()) {
      case "drop":
      case "droplet":
        return <Droplet className="w-3.5 h-3.5" />;
      case "flask":
        return <FlaskConical className="w-3.5 h-3.5" />;
      case "flame":
        return <Flame className="w-3.5 h-3.5" />;
      case "heart":
        return <Heart className="w-3.5 h-3.5" />;
      case "award":
        return <Award className="w-3.5 h-3.5" />;
      case "sparkles":
        return <Sparkles className="w-3.5 h-3.5" />;
      case "leaf":
      default:
        return <Leaf className="w-3.5 h-3.5" />;
    }
  };

  return (
    <section className="w-full bg-[#f6f2f7] py-8 sm:py-12 border-b border-emerald-900/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Outer Highlight Card - Solid Clean Herbal Green (No Gradient) */}
        <div className="relative bg-[#e7dbea] border border-[#cfb5d6] rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10 shadow-[0_8px_25px_rgba(0,0,0,0.04)] overflow-hidden">

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            
            {/* ── Left Column: Description & Compact Keypoints (4 cols) ── */}
            <div className="lg:col-span-4 xl:col-span-4 flex flex-col justify-center text-left">
              
              {/* Badge */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-[11px] font-bold tracking-widest uppercase mb-3 border border-[#7b2d8e]/25 self-start shadow-2xs">
                <Sparkles className="w-3 h-3 text-[#7b2d8e]" />
                <span>{data.badge || "OUR SIGNATURE HIJAB"}</span>
              </div>

              {/* Title */}
              <h2 className="font-serif text-2xl xs:text-3xl sm:text-4xl lg:text-[38px] font-bold text-[#201423] tracking-tight leading-[1.16] mb-3">
                {data.title}
              </h2>

              {/* Description */}
              <p className="text-stone-700 text-sm sm:text-[15px] leading-relaxed mb-5 font-normal">
                {data.description}
              </p>

              {/* 3 Key Points - Compact ("kutty ah") with Gentle Sequential Wave Animation */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                {data.features?.map((feat, idx) => {
                  const animClass =
                    idx === 0
                      ? "animate-keypoint-1"
                      : idx === 1
                      ? "animate-keypoint-2"
                      : "animate-keypoint-3";

                  return (
                    <div
                      key={idx}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-emerald-900/10 text-stone-800 text-xs font-semibold shadow-xs hover:scale-105 transition-all ${animClass}`}
                    >
                      <div className="w-5 h-5 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] flex items-center justify-center shrink-0">
                        {renderIcon(feat.icon)}
                      </div>
                      <span>{feat.title}</span>
                    </div>
                  );
                })}
              </div>

            </div>

            {/* ── Center Column: Product Image with Ultra-Premium Revolving Laser Beam ── */}
            <div className="lg:col-span-4 xl:col-span-4 flex items-center justify-center py-2 px-2 sm:px-4">
              <div className="relative w-full max-w-[360px] aspect-[895/784] rounded-3xl p-[3px] overflow-hidden shadow-[0_16px_45px_-8px_rgba(123,45,142,0.22)] group">
                
                {/* 1. Ambient Glow Halo Layer (Blurs outward for luxury glow effect) */}
                <div
                  className="absolute -inset-[150%] animate-border-beam blur-lg opacity-80 pointer-events-none"
                  style={{
                    background:
                      "conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 240deg, rgba(138,38,163,0.3) 260deg, #8a26a3 300deg, #b334d3 330deg, #f59e0b 350deg, #ffffff 358deg, transparent 360deg)",
                  }}
                />

                {/* 2. Sharp Core Laser Beam (Crisp, brilliant moving comet with gold & white head) */}
                <div
                  className="absolute -inset-[150%] animate-border-beam pointer-events-none"
                  style={{
                    background:
                      "conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 250deg, rgba(106,29,126,0.4) 275deg, #6a1d7e 300deg, #8a26a3 325deg, #b334d3 342deg, #fbbf24 352deg, #ffffff 358deg, transparent 360deg)",
                  }}
                />

                {/* Inner Padded White Card & Border ("image suthi padding oru border set pannu") */}
                <div className="relative w-full h-full rounded-[21px] bg-white p-3.5 sm:p-4.5 border border-emerald-100 flex items-center justify-center overflow-hidden shadow-xs">
                  <div className="relative w-full h-full rounded-xl overflow-hidden">
                    <Image
                      key={activeImage}
                      src={activeImage}
                      alt={`${data.title} - ${selectedVariant.colorName || selectedVariant.size}`}
                      fill
                      priority
                      className="object-cover group-hover:scale-105 transition-all duration-500"
                      sizes="(max-width: 768px) 100vw, 380px"
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* ── Right Column: Interactive Purchase Card (4 cols) ── */}
            <div className="lg:col-span-4 xl:col-span-4">
              <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-[0_10px_35px_rgba(0,0,0,0.06)] border border-emerald-900/10">
                
                {/* Dynamic Price Display Header */}
                <div className="flex items-baseline gap-2.5 mb-3.5 pb-3 border-b border-stone-100">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#201423]">
                    ₹{selectedVariant.price}
                  </span>
                  {selectedVariant.mrp && selectedVariant.mrp > selectedVariant.price && (
                    <>
                      <span className="text-sm text-stone-400 line-through font-medium">
                        ₹{selectedVariant.mrp}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        Save ₹{selectedVariant.mrp - selectedVariant.price} ({Math.round(((selectedVariant.mrp - selectedVariant.price) / selectedVariant.mrp) * 100)}% OFF)
                      </span>
                    </>
                  )}
                </div>

                {/* Option Selector: Color vs Size vs Single Edition */}
                {isColorVariant && hasMultipleOptions ? (
                  <div className="mb-4">
                    {/* Color Selector Header */}
                    <div className="flex items-center justify-between mb-2.5">
                      <label className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                        <span>Color:</span>
                        <span className="text-[#7b2d8e] font-extrabold normal-case text-sm">
                          {selectedVariant.colorName || selectedVariant.size}
                        </span>
                      </label>
                      <span className="text-[11px] text-stone-400 font-medium">
                        {effectiveVariants.length} Shades
                      </span>
                    </div>

                    {/* Color Variant Buttons (scrollable when many shades) */}
                    <div
                      className={`grid grid-cols-3 gap-2 sm:gap-2.5 ${
                        effectiveVariants.length > 6 ? "max-h-44 overflow-y-auto pr-1 pt-2" : ""
                      }`}
                    >
                      {effectiveVariants.map((v, i) => {
                        const isSelected = selectedIndex === i;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setSelectedIndex(i)}
                            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer relative ${
                              isSelected
                                ? "border-2 border-[#7b2d8e] bg-[#f8edf5]/80 text-[#7b2d8e] shadow-xs font-bold scale-[1.02]"
                                : "border-stone-200 hover:border-stone-300 bg-stone-50/60 text-stone-700 hover:bg-white"
                            }`}
                          >
                            {v.isPopular && (
                              <span className="absolute -top-2 -right-1 bg-[#7b2d8e] text-white text-[7px] font-bold px-1 py-0.2 rounded-full uppercase tracking-tight shadow-xs">
                                Popular
                              </span>
                            )}
                            {v.colorHex && (
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs shrink-0"
                                style={{ backgroundColor: v.colorHex }}
                              />
                            )}
                            <span className="text-[11px] font-bold truncate">
                              {v.colorName || v.size}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : !hasMultipleOptions ? (
                  /* Single Tone / No Color Variant Bag */
                  <div className="mb-4 p-3 bg-stone-50/80 rounded-xl border border-stone-200/70 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {selectedVariant.colorHex ? (
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 shadow-2xs shrink-0"
                          style={{ backgroundColor: selectedVariant.colorHex }}
                        />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#7b2d8e]" />
                      )}
                      <div className="flex flex-col text-left">
                        <span className="text-xs font-bold text-stone-800">
                          {selectedVariant.colorName || selectedVariant.size || "Classic Edition"}
                        </span>
                        <span className="text-[10px] text-stone-500">
                          Signature Single Shade
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Exclusive In Stock
                    </span>
                  </div>
                ) : (
                  /* Standard Size Variant Selector (For Hijabs etc) */
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2.5">
                      <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                        Select Shade
                      </label>
                    </div>
                    <div className={`grid ${effectiveVariants.length === 2 ? "grid-cols-2" : effectiveVariants.length === 4 ? "grid-cols-2 xs:grid-cols-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4" : "grid-cols-3"} gap-2 sm:gap-2.5 ${effectiveVariants.length > 6 ? "max-h-44 overflow-y-auto pr-1 pt-2" : ""}`}>
                      {effectiveVariants.map((v, i) => {
                        const isSelected = selectedIndex === i;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setSelectedIndex(i)}
                            className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer relative ${
                              isSelected
                                ? "border-2 border-[#7b2d8e] bg-[#f8edf5]/60 text-[#7b2d8e] shadow-xs font-semibold"
                                : "border-stone-200 hover:border-stone-300 bg-stone-50/60 text-stone-700"
                            }`}
                          >
                            {v.isPopular && (
                              <span className="absolute -top-2 -right-1 bg-[#7b2d8e] text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-tight shadow-xs">
                                Popular
                              </span>
                            )}
                            <span className="text-xs font-bold leading-tight">{v.size}</span>
                            <span className={`text-[11px] font-semibold mt-0.5 ${isSelected ? "text-[#7b2d8e] font-bold" : "text-stone-700"}`}>
                              ₹{v.price}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quantity and Add to Cart Row (Neatly Aligned, Same 48px Height, Single-Line Text) */}
                {linkedProduct && (
                  <div className="mb-3 text-right">
                    <Link
                      href={`/product/${realSlug}`}
                      className="text-xs font-semibold text-[#7b2d8e] hover:underline"
                    >
                      View Full Product &amp; Shade Charts →
                    </Link>
                  </div>
                )}
                <div className="flex items-center gap-3 mb-4">
                  {/* Quantity Counter */}
                  <div className="flex items-center justify-between border border-stone-200 rounded-xl bg-stone-50/90 px-2.5 h-12 w-[105px] shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 flex items-center justify-center text-stone-600 hover:text-[#7b2d8e] hover:bg-white rounded-lg text-lg font-bold leading-none transition-all cursor-pointer select-none"
                      aria-label="Decrease quantity"
                    >
                      &minus;
                    </button>
                    <span className="font-bold text-stone-800 text-sm leading-none select-none">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="w-7 h-7 flex items-center justify-center text-stone-600 hover:text-[#7b2d8e] hover:bg-white rounded-lg text-lg font-bold leading-none transition-all cursor-pointer select-none"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Cart Button */}
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isAdding}
                    className="flex-1 h-12 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2.5 px-4 shadow-md hover:shadow-lg transition-all cursor-pointer whitespace-nowrap min-w-0"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap font-bold text-sm tracking-wide leading-none">
                      {isAdding ? "Adding..." : "Add to Cart"}
                    </span>
                  </button>
                </div>

                {/* Trust Badges */}
                <div className="flex items-center justify-between pt-3.5 border-t border-stone-100 text-[11px] text-stone-500">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7b2d8e]" />
                    <span>{data.trustBadges?.securePackagingText || "Secure Packaging"}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#7b2d8e]" />
                    <span>{data.trustBadges?.freshDeliveryText || "Fast dispatch"}</span>
                  </div>
                </div>

              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
