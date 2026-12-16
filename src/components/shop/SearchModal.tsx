"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Search, X, ArrowRight, ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { Product } from "@/types";

export const SearchModal: React.FC = () => {
  const { isSearchOpen, closeSearch, addToCart } = useCart();
  const [query, setQuery] = useState("");
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      fetch("/api/products")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.products)) {
            setLiveProducts(data.products.filter((p: Product) => p.status !== "Unpublished"));
          }
        })
        .catch((err) => console.error("Search fetch failed:", err));
    } else {
      setQuery("");
    }
  }, [isSearchOpen]);

  if (!isSearchOpen) return null;

  const filteredProducts = query.trim()
    ? liveProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.category.toLowerCase().includes(query.toLowerCase()) ||
          (p.description && p.description.toLowerCase().includes(query.toLowerCase())) ||
          (p.variants || []).some((v) => (v.sku || "").toLowerCase().includes(query.toLowerCase().trim()))
      )
    : liveProducts.slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-forest-950/50 backdrop-blur-sm transition-opacity"
        onClick={closeSearch}
      />

      <div className="min-h-screen px-3 sm:px-4 text-center flex items-start justify-center pt-8 sm:pt-24 pb-12">
        <div className="inline-block w-full max-w-2xl bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all animate-fade-up border border-emerald-100">
          {/* Search Input Bar */}
          <div className="relative p-4 sm:p-6 border-b border-stone-100 bg-cream-50/60 flex items-center">
            <Search className="w-5 h-5 text-forest-700 mr-2 sm:mr-3 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search modal, chiffon, jersey, satin, colours..."
              className="w-full bg-transparent text-sm sm:text-lg text-stone-900 placeholder-stone-400 focus:outline-none"
            />
            {query ? (
              <button
                onClick={() => setQuery("")}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
            <button
              onClick={closeSearch}
              className="ml-2 sm:ml-3 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200/60"
              aria-label="Close search"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Categories & Results */}
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                {query.trim() ? `Search Results (${filteredProducts.length})` : "Popular Picks"}
              </span>
              <span className="text-xs text-emerald-700 font-medium">Premium hijabs</span>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-12 text-center text-stone-500">
                <p className="font-serif text-lg text-stone-800">No hijabs found for &ldquo;{query}&rdquo;</p>
                <p className="text-xs text-stone-500 mt-1">Try searching for &quot;modal&quot;, &quot;chiffon&quot;, &quot;jersey&quot;, or a colour like &quot;mauve&quot;</p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100 max-h-96 overflow-y-auto pr-1">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="py-3 flex items-center justify-between gap-4 group hover:bg-sage-50/50 px-2 rounded-xl transition-colors"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3.5 flex-1 min-w-0"
                    >
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-cream-100 shrink-0 border border-stone-100">
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                          sizes="56px"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-serif font-semibold text-stone-900 group-hover:text-forest-800 transition-colors truncate">
                          {product.name}
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-stone-500 mt-0.5">
                          <span>{product.category}</span>
                          <span>•</span>
                          <span>{product.weight}</span>
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-3">
                      <span className="font-bold text-forest-900 text-sm">₹{product.price}</span>
                      <button
                        onClick={() => addToCart(product)}
                        className="p-2 rounded-xl bg-forest-800 hover:bg-forest-900 text-white transition-colors"
                        title="Add to Cart"
                      >
                        <ShoppingCart className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="px-6 py-4 bg-cream-50 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>Press ESC or click outside to dismiss</span>
            <Link
              href="/shop"
              onClick={closeSearch}
              className="text-forest-800 font-semibold hover:underline flex items-center gap-1"
            >
              Browse entire collection <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
