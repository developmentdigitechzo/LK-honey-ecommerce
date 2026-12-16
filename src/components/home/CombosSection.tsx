"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles, ShoppingBag, Check, Heart, ShieldCheck, Tag, ArrowRight } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { ComboItem } from "@/lib/combos-store";

export function CombosSection() {
  const [combos, setCombos] = useState<ComboItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { addToCart, showToast } = useCart();
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function loadCombos() {
      try {
        const res = await fetch("/api/combos?featured=true", { cache: "no-store" });
        const data = await res.json();
        if (data.success && Array.isArray(data.combos)) {
          // Homepage shows only published combos the admin marked "featured" (max 4)
          const list = data.combos.filter(
            (c: ComboItem) => c.featured && (c.status === "Published" || c.status === "active")
          );
          setCombos(list.slice(0, 4));
        }
      } catch (err) {
        console.error("Failed to load home combos:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCombos();
  }, []);

  const handleAddComboToCart = (combo: ComboItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Map combo to standard cart Product shape
    const cartProduct: any = {
      id: combo.id,
      slug: combo.slug,
      name: combo.title,
      weight: "Value Combo",
      price: combo.price,
      original_price: combo.mrp,
      mrp: combo.mrp,
      image: combo.image,
      category_name: "Combos",
      category_slug: "combos",
      rating: 5.0,
      review_count: 24,
      description: combo.description,
      in_stock: (combo.stock !== undefined ? combo.stock > 0 : combo.inStock) && combo.inStock !== false,
      stock: combo.stock !== undefined ? combo.stock : (combo.inStock ? 50 : 0),
      badge: combo.badge || "Special Combo",
      status: "Published",
      variants: [],
    };

    addToCart(cartProduct, 1);
    showToast(
      "Combo Added to Cart! 🎉",
      `${combo.title} (₹${combo.price}) added to your bag.`,
      combo.image
    );

    setAddedIds((prev) => ({ ...prev, [combo.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [combo.id]: false }));
    }, 2000);
  };

  if (!loading && combos.length === 0) return null;

  return (
    <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-white via-[#f9f6fa] to-white border-y border-[#eee9ef] relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-100/30 rounded-full blur-3xl pointer-events-none -z-0" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-amber-100/25 rounded-full blur-3xl pointer-events-none -z-0" />

      <div className="max-w-7xl mx-auto relative z-10 space-y-10">
        {/* Section Header */}
        <div className="text-center">
          <p className="flex items-center justify-center gap-3 text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] text-[#a3266a]">
            <span aria-hidden className="h-px w-8 sm:w-12 bg-[#a3266a]/40" />
            Value Sets &amp; Gifting
            <span aria-hidden className="h-px w-8 sm:w-12 bg-[#a3266a]/40" />
          </p>
          <h2 className="mt-2.5 font-serif text-[30px] sm:text-4xl lg:text-[44px] font-bold text-[#45112f] tracking-tight leading-tight">
            Curated Hijab Sets <span className="text-[#a3266a]">&amp; Hampers</span>
          </h2>
          <p className="mt-2 text-[13px] sm:text-sm text-[#5b4a55] max-w-lg mx-auto leading-relaxed">
            Save more with beautifully paired hijab sets — perfect for your wardrobe or as a thoughtful gift.
          </p>
        </div>

        {/* Combos Cards Grid (items-start ensures sibling cards stay compact without empty white space) */}
        <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(0,286px))] lg:justify-center gap-4 lg:gap-5 items-start overflow-x-auto sm:overflow-visible snap-x snap-mandatory no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 sm:pb-0">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="shrink-0 w-[82%] sm:w-auto bg-white rounded-3xl p-4 border border-stone-200/80 shadow-xs animate-pulse space-y-4"
                >
                  <div className="aspect-[4/3] bg-stone-200 rounded-2xl" />
                  <div className="h-4 bg-stone-200 rounded-md w-3/4" />
                  <div className="h-3 bg-stone-150 rounded-md w-1/2" />
                  <div className="h-8 bg-stone-200 rounded-xl" />
                </div>
              ))
            : combos.map((combo) => {
                const savings = combo.mrp > combo.price ? combo.mrp - combo.price : 0;
                const isAdded = Boolean(addedIds[combo.id]);

                return (
                  <div
                    key={combo.id}
                    className="shrink-0 w-[82%] sm:w-auto snap-start group bg-white rounded-3xl border border-stone-200/80 hover:border-[#7b2d8e]/50 shadow-xs hover:shadow-[0_20px_40px_rgba(123,45,142,0.16)] transition-all duration-300 flex flex-col overflow-hidden hover:-translate-y-1.5"
                  >
                    {/* Image Header with Badges */}
                    <Link href={`/product/${combo.slug}`} className="block relative aspect-[4/3] bg-[#fbf8fa] overflow-hidden cursor-pointer">
                      <Image
                        src={combo.image || "/images/zuhi/cat-modal-hijabs.svg"}
                        alt={combo.title}
                        fill
                        className="object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      />

                      {/* Promo Badge */}
                      {combo.badge && (
                        <div className="absolute top-3 left-3 bg-[#7b2d8e] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                          <Tag className="w-3 h-3" />
                          <span>{combo.badge}</span>
                        </div>
                      )}

                      {/* Savings Pill */}
                      {savings > 0 && (
                        <div className="absolute bottom-3 right-3 bg-amber-500/95 backdrop-blur-xs text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow-xs">
                          Save ₹{savings}
                        </div>
                      )}
                    </Link>

                    {/* Card Body: Default shows ONLY Name & Amount. Hover reveals details! */}
                    <div className="p-4 sm:p-5">
                      {/* Name & Amount (Always Visible) */}
                      <div>
                        <Link href={`/product/${combo.slug}`} className="block group/title">
                          <h3 className="font-serif text-base sm:text-lg font-bold text-[#2d1238] group-hover/title:text-[#7b2d8e] transition-colors line-clamp-1 leading-snug">
                            {combo.title}
                          </h3>
                        </Link>

                        {/* Price & MRP (Always Visible) */}
                        <div className="flex items-baseline justify-between mt-2">
                          <div className="flex items-baseline gap-2">
                            <span className="font-serif text-xl sm:text-2xl font-bold text-[#7b2d8e]">
                              ₹{combo.price}
                            </span>
                            {combo.mrp > combo.price && (
                              <span className="text-xs text-stone-400 line-through">
                                ₹{combo.mrp}
                              </span>
                            )}
                          </div>
                          {savings > 0 && (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              {Math.round(((combo.mrp - combo.price) / combo.mrp) * 100)}% OFF
                            </span>
                          )}
                        </div>
                      </div>

                      {/* ── Expandable Details on Hover (Smooth Accordion Slide-Down) ── */}
                      <div className="max-h-96 opacity-100 lg:max-h-0 lg:opacity-0 lg:group-hover:max-h-96 lg:group-hover:opacity-100 lg:group-focus-within:max-h-96 lg:group-focus-within:opacity-100 transition-all duration-400 ease-out overflow-hidden">
                        <div className="pt-3.5 mt-3 border-t border-stone-100 space-y-3">
                          {/* Included Products Pill */}
                          {combo.includedItems && (
                            <div className="bg-[#fdf8fa] p-2.5 rounded-2xl border border-[#7b2d8e]/15">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7b2d8e] mb-1 flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-[#b1276f]" />
                                <span>Included in Combo:</span>
                              </p>
                              <p className="text-[11px] text-stone-700 leading-relaxed line-clamp-2 font-medium">
                                {combo.includedItems}
                              </p>
                            </div>
                          )}

                          {combo.description && (
                            <p className="text-xs text-stone-500 line-clamp-2 font-normal leading-relaxed">
                              {combo.description}
                            </p>
                          )}

                          {/* Add to Cart Button */}
                          <button
                            onClick={(e) => handleAddComboToCart(combo, e)}
                            disabled={!combo.inStock}
                            className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer ${
                              !combo.inStock
                                ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                                : isAdded
                                ? "bg-emerald-700 text-white"
                                : "bg-gradient-to-r from-[#7b2d8e] to-[#b1276f] hover:from-[#663a8b] hover:to-[#8d2560] text-white active:scale-98 shadow-[0_4px_14px_rgba(123,45,142,0.35)]"
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-4 h-4 text-white" />
                                <span>Added to Cart!</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-4 h-4" />
                                <span>Add Combo to Bag</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>

        <div className="mt-8 sm:mt-10 text-center">
          <Link
            href="/shop?combos=1"
            className="group inline-flex items-center gap-2 px-7 py-3 rounded-full border-2 border-[#6c1d4a] bg-white/85 text-[#6c1d4a] text-sm font-bold shadow-[0_6px_16px_-8px_rgba(108,29,74,0.35)] hover:bg-[#6c1d4a] hover:text-white hover:-translate-y-0.5 transition-all duration-300"
          >
            More Combos
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}
