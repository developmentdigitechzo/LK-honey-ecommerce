"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Heart,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Loader2,
  ChevronRight,
  CheckCircle2,
  Star,
} from "lucide-react";
import { Product } from "@/types";
import { useCart } from "@/context/CartContext";

export const WishlistClient: React.FC = () => {
  const { addToCart, showToast } = useCart();
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = () => {
    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      const ids: string[] = saved ? JSON.parse(saved) : [];

      if (ids.length === 0) {
        setWishlistProducts([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      fetch("/api/products")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.products)) {
            const filtered = data.products.filter((p: Product) => ids.includes(p.id));
            setWishlistProducts(filtered);
          }
        })
        .catch((err) => console.error("Failed to load wishlist products:", err))
        .finally(() => setLoading(false));
    } catch {
      setWishlistProducts([]);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, []);

  const handleRemove = (productId: string, name: string) => {
    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      let ids: string[] = saved ? JSON.parse(saved) : [];
      ids = ids.filter((id) => id !== productId);
      localStorage.setItem("zuhi_wishlist", JSON.stringify(ids));
      setWishlistProducts((prev) => prev.filter((p) => p.id !== productId));

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("wishlistUpdated"));
      }
      showToast("Removed from Wishlist", `${name} removed from your wishlist.`);
    } catch {
      // LocalStorage error
    }
  };

  const handleMoveAllToCart = () => {
    wishlistProducts.forEach((p) => {
      addToCart(p);
    });
    localStorage.setItem("zuhi_wishlist", JSON.stringify([]));
    setWishlistProducts([]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("wishlistUpdated"));
    }
    showToast("Added to Cart", "All wishlist items added to your cart!");
  };

  return (
    <div className="w-full py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <Link href="/" className="hover:text-[#7b2d8e] transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#7b2d8e] font-semibold">My Wishlist</span>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">
              My Wishlist
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              Your saved hijabs and accessories.
            </p>
          </div>

          {wishlistProducts.length > 0 && (
            <button
              onClick={handleMoveAllToCart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer self-start sm:self-auto"
            >
              <ShoppingBag className="w-4 h-4" /> Move All to Cart
            </button>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="p-16 text-center text-stone-400 bg-white rounded-3xl border border-stone-200">
            <Loader2 className="w-8 h-8 animate-spin text-[#7b2d8e] mx-auto mb-3" />
            <span className="text-sm font-medium text-stone-600">Loading your saved items...</span>
          </div>
        ) : wishlistProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 sm:p-16 border border-stone-200 text-center space-y-4 shadow-xs">
            <div className="w-20 h-20 rounded-full bg-rose-50 text-rose-500 border border-rose-200 flex items-center justify-center mx-auto shadow-inner">
              <Heart className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="font-serif text-2xl font-bold text-[#2d1238]">Your Wishlist is Empty</h2>
              <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                Tap the heart on any hijab to save it here for later!
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs sm:text-sm font-bold transition shadow-md hover:scale-105 active:scale-95"
              >
                <ShoppingBag className="w-4 h-4" /> Explore the Boutique
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {wishlistProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-3xl border border-stone-200/90 overflow-hidden shadow-xs hover:border-[#7b2d8e] hover:shadow-lg transition flex flex-col group"
              >
                <div className="relative aspect-square w-full bg-stone-50 overflow-hidden">
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <button
                    onClick={() => handleRemove(p.id, p.name)}
                    title="Remove from wishlist"
                    className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white text-rose-500 shadow-sm transition cursor-pointer hover:scale-110"
                  >
                    <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                  </button>

                  {p.originalPrice && p.originalPrice > p.price && (
                    <span className="absolute top-3 left-3 bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                      {Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}% OFF
                    </span>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider">
                      {p.category}
                    </span>
                    <h3 className="font-bold text-sm sm:text-base text-[#2d1238] mt-0.5 truncate">
                      {p.name}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">{p.weight}</p>
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      <span className="font-extrabold text-base sm:text-lg text-[#7b2d8e] font-serif">
                        ₹{p.price}
                      </span>
                      {p.originalPrice && (
                        <span className="text-xs text-stone-400 line-through ml-1.5">
                          ₹{p.originalPrice}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        addToCart(p);
                        handleRemove(p.id, p.name);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
