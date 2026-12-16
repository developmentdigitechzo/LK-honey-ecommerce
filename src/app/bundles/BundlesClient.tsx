"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingBag, Check, Sparkles, ArrowRight, Package, ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { HijabBundleItem } from "@/lib/bundles-store";
import { getBundleAllShades } from "@/lib/bundle-shades";

export function BundlesClient({ bundles }: { bundles: HijabBundleItem[] }) {
  const { addToCart, showToast } = useCart();
  const router = useRouter();
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [activeImgIdx, setActiveImgIdx] = useState<Record<string, number>>({});

  const toCartProduct = (b: HijabBundleItem): any => ({
    id: b.id,
    slug: b.slug,
    name: b.title,
    weight: b.packCount || "Hijab Bundle Box",
    price: b.price,
    original_price: b.mrp,
    mrp: b.mrp,
    image: b.image,
    category_name: "Hijab Bundles",
    category_slug: "bundles",
    rating: 5.0,
    review_count: 18,
    description: b.description,
    in_stock: b.inStock && b.stock > 0,
    stock: b.stock,
    badge: b.badge || b.packCount || "Bundle Box",
    status: "Published",
    variants: [],
  });

  const handleAdd = (b: HijabBundleItem) => {
    addToCart(toCartProduct(b), 1);
    showToast("Bundle Added to Cart! 🎉", `${b.title} (₹${b.price.toLocaleString("en-IN")}) added.`, b.image);
    setAddedIds((prev) => ({ ...prev, [b.id]: true }));
    setTimeout(() => setAddedIds((prev) => ({ ...prev, [b.id]: false })), 2000);
  };

  const handleBuyNow = (b: HijabBundleItem) => {
    addToCart(toCartProduct(b), 1);
    router.push("/checkout");
  };

  if (bundles.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-3">
        <Package className="w-10 h-10 text-[#a3266a] mx-auto" />
        <h2 className="font-serif text-2xl font-bold text-[#45112f]">New Hijab Bundles Coming Soon</h2>
        <p className="text-sm text-[#5b4a55]">Check back shortly for our curated multi-shade hijab boxes.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
      {bundles.map((b) => {
        const save = b.mrp > b.price ? Math.round(((b.mrp - b.price) / b.mrp) * 100) : 0;
        const shades = getBundleAllShades(b.shadesIncluded);
        const isAdded = addedIds[b.id];
        const cardImages = Array.from(
          new Set([b.image, ...(b.images || [])].filter(Boolean))
        );
        const curIdx = activeImgIdx[b.id] ?? 0;
        const curSrc = cardImages[curIdx] || b.image;

        return (
          <div
            key={b.id}
            className="group bg-white rounded-3xl border border-[#ecd3de] hover:border-[#a3266a]/50 shadow-[0_10px_30px_-15px_rgba(108,29,74,0.2)] hover:shadow-[0_20px_40px_-15px_rgba(108,29,74,0.3)] transition-all duration-300 overflow-hidden flex flex-col"
          >
            <div className="relative aspect-[4/3] bg-[#fdf7f9] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={curSrc}
                alt={b.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              {cardImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImgIdx((prev) => ({
                        ...prev,
                        [b.id]: (curIdx - 1 + cardImages.length) % cardImages.length,
                      }))
                    }
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#45112f] flex items-center justify-center shadow-sm transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveImgIdx((prev) => ({
                        ...prev,
                        [b.id]: (curIdx + 1) % cardImages.length,
                      }))
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#45112f] flex items-center justify-center shadow-sm transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-xs">
                    {cardImages.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`View image ${i + 1}`}
                        onClick={() => setActiveImgIdx((prev) => ({ ...prev, [b.id]: i }))}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          i === curIdx ? "w-4 bg-white" : "w-1.5 bg-white/60"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
              {b.badge && (
                <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm text-[#6c1d4a] text-[11px] font-bold shadow-xs">
                  <Sparkles className="w-3 h-3 text-[#a3266a]" />
                  {b.badge}
                </span>
              )}
              {save > 0 && (
                <span className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-[#fbe7c6] text-[#7a4b12] text-[11px] font-bold shadow-xs">
                  Save {save}%
                </span>
              )}
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                {b.packCount && (
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#a3266a]">
                    {b.packCount} • Complete Box
                  </p>
                )}
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#45112f] leading-snug">
                  {b.title}
                </h2>
                {b.description && (
                  <p className="text-xs sm:text-sm text-[#5b4a55] leading-relaxed">{b.description}</p>
                )}

                {shades.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                      Shades Included ({shades.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {shades.map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-full bg-[#fdf2f6] border border-[#ecd3de] text-[#6c1d4a] text-[11px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#f3e6ec] space-y-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl font-bold text-[#6c1d4a]">
                    ₹{b.price.toLocaleString("en-IN")}
                  </span>
                  {b.mrp > b.price && (
                    <s className="text-sm text-stone-400">₹{b.mrp.toLocaleString("en-IN")}</s>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!b.inStock || b.stock <= 0}
                    onClick={() => handleAdd(b)}
                    className={`py-3 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isAdded
                        ? "bg-emerald-600 text-white"
                        : "border border-[#6c1d4a] text-[#6c1d4a] hover:bg-[#fdf2f6]"
                    }`}
                  >
                    {isAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                    {isAdded ? "Added!" : "Add to Cart"}
                  </button>
                  <button
                    type="button"
                    disabled={!b.inStock || b.stock <= 0}
                    onClick={() => handleBuyNow(b)}
                    className="py-3 px-3 rounded-xl bg-[#6c1d4a] hover:bg-[#5a1640] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  >
                    Buy Whole Set
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
