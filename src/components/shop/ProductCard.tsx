"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, Heart, Check, ShoppingBag } from "lucide-react";
import { Product } from "@/types";
import { useCart } from "@/context/CartContext";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  showBuyersBadge?: boolean;
  buyersCount?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  priority = false,
  showBuyersBadge = false,
  buyersCount,
}) => {
  const { addToCart, openQuickView, cart, showToast } = useCart();
  const [isWishlisted, setIsWishlisted] = useState(false);

  const isItemInCart = cart.some((item) => item.product.id === product.id);

  // Sync wishlist from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      if (saved) {
        const list: string[] = JSON.parse(saved);
        if (list.includes(product.id)) {
          setIsWishlisted(true);
        }
      }
    } catch {
      // LocalStorage unavailable
    }
  }, [product.id]);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const nextState = !isWishlisted;
    setIsWishlisted(nextState);

    try {
      const saved = localStorage.getItem("zuhi_wishlist");
      let list: string[] = saved ? JSON.parse(saved) : [];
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
      // LocalStorage unavailable
    }
  };

  const isOutOfStock = (product.stock !== undefined && product.stock <= 0) || product.inStock === false;

  return (
    <div className="group relative bg-white rounded-2xl border border-[#efdbe4] hover:border-[#d9a3b8] shadow-[0_4px_18px_rgba(123,45,142,0.06)] hover:shadow-[0_16px_32px_rgba(123,45,142,0.16)] transition-all duration-300 hover:-translate-y-1.5 flex flex-col overflow-hidden">
      {/* Top Image Container with Inner Border & Framed Background */}
      <div className="zuhi-sheen relative aspect-[4/5] w-full bg-[#fdf8fb] border-b border-[#ede3ef] overflow-hidden flex items-center justify-center p-1.5">
        {/* Out of Stock Overlay / Badge */}
        {isOutOfStock && (
          <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-600/90 text-white backdrop-blur-xs shadow-sm">
            Out of Stock
          </div>
        )}

        <Link href={`/product/${product.slug}`} className="relative w-full h-full block">
          <Image
            src={product.image}
            alt={product.name}
            fill
            priority={priority}
            className={`object-contain transition-transform duration-500 ease-out group-hover:scale-105 ${
              isOutOfStock ? "opacity-60 grayscale-[30%]" : ""
            }`}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        </Link>

        {/* Action Buttons: Quick View (Eye) & Wishlist (Heart) – BOTH VISIBLE ALWAYS */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
          {/* Quick View Button */}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openQuickView(product);
            }}
            className="w-8 h-8 rounded-full bg-white/95 text-stone-700 hover:text-[#7b2d8e] shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-stone-200/90 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95"
            aria-label={`Quick view ${product.name}`}
            title="Quick View"
          >
            <Eye className="w-4 h-4 stroke-[2]" />
          </button>

          {/* Wishlist Heart Button */}
          <button
            onClick={toggleWishlist}
            className={`w-8 h-8 rounded-full bg-white/95 shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-stone-200/90 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 ${
              isWishlisted
                ? "text-red-500 border-red-200 bg-red-50/60"
                : "text-stone-700 hover:text-red-500"
            }`}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
          >
            <Heart
              className={`w-4 h-4 stroke-[2] transition-colors ${
                isWishlisted ? "fill-red-500 text-red-500" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3 sm:p-4.5 flex-1 flex flex-col justify-between bg-white">
        <div>
          <Link href={`/product/${product.slug}`}>
            <h3 className="font-serif font-bold text-[14.5px] sm:text-[17px] text-[#45112f] group-hover:text-[#a3266a] transition-colors line-clamp-2 break-words leading-snug">
              {product.name}
            </h3>
          </Link>
          <p className="text-xs text-stone-500 font-medium mt-1">
            {product.weight}
          </p>

          {/* Buyers / Social Proof Badge — Shown specifically on Featured Products */}
          {showBuyersBadge && buyersCount !== undefined && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-[#8a4b08] border border-amber-200/80 text-[11px] font-semibold tracking-tight shadow-2xs">
              <span className="text-xs">🔥</span>
              <span>
                {buyersCount > 0
                  ? `${Number(buyersCount).toLocaleString("en-IN")}+ Bought This Week`
                  : "New on Zuhi"}
              </span>
            </div>
          )}
        </div>

        {/* Price & Action */}
        <div className="mt-3.5">
          <div className="flex items-baseline gap-1.5 mb-2.5">
            <span className="font-sans font-bold text-lg sm:text-xl text-[#6c1d4a]">
              ₹ {product.price}
            </span>
            {/* MRP from admin, struck through, same as the Shop page */}
            {Number(product.originalPrice || product.mrp) > Number(product.price) && (
              <span className="text-xs sm:text-sm text-stone-400 line-through">₹{product.originalPrice || product.mrp}</span>
            )}
          </div>

          {isOutOfStock ? (
            <button
              disabled
              className="w-full min-h-[44px] py-2.5 sm:py-3 px-3 rounded-xl bg-stone-100 text-stone-400 font-semibold text-xs sm:text-sm tracking-wide border border-stone-200 cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              <span>Out of Stock</span>
            </button>
          ) : (
            <button
              onClick={(e) => addToCart(product, 1, undefined, e)}
              className="w-full min-h-[44px] py-2.5 sm:py-3 px-3 rounded-xl bg-[#6c1d4a] hover:bg-[#5a1640] active:scale-[0.98] text-white font-semibold text-xs sm:text-sm tracking-wide transition-all duration-200 flex items-center justify-center gap-1.5 shadow-sm hover:shadow-md cursor-pointer"
              aria-label={`Add ${product.name} to cart`}
            >
              {isItemInCart ? (
                <>
                  <Check className="w-4 h-4 text-[#c2287a] shrink-0" />
                  <span className="truncate">Added ({cart.find((i) => i.product.id === product.id)?.quantity})</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
