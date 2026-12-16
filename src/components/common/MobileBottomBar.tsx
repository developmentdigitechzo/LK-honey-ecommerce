"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Store, ShoppingBag, Heart, User } from "lucide-react";
import { useCart } from "@/context/CartContext";

/**
 * App-style bottom navigation for phones (hidden on lg+).
 * Thumb-zone layout: Home · Shop · [Bag – raised centre] · Wishlist · Account.
 * Categories stay one tap away from Shop and the menu.
 */
export const MobileBottomBar: React.FC = () => {
  const pathname = usePathname() || "/";
  const { totalItems, openCart } = useCart();
  const [wishlistCount, setWishlistCount] = useState(0);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    const updateCount = () => {
      try {
        const arr = JSON.parse(localStorage.getItem("zuhi_wishlist") || "[]");
        setWishlistCount(Array.isArray(arr) ? arr.length : 0);
      } catch {
        setWishlistCount(0);
      }
    };
    updateCount();
    window.addEventListener("storage", updateCount);
    window.addEventListener("wishlistUpdated", updateCount);
    return () => {
      window.removeEventListener("storage", updateCount);
      window.removeEventListener("wishlistUpdated", updateCount);
    };
  }, []);

  // Little "bump" on the bag whenever the item count changes (visible feedback after Add to Cart)
  useEffect(() => {
    if (!totalItems) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 450);
    return () => clearTimeout(t);
  }, [totalItems]);

  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) return null;

  const tabs = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/shop", label: "Shop", icon: Store, active: pathname.startsWith("/shop") || pathname.startsWith("/product/") || pathname.startsWith("/categor") },
    null,
    { href: "/wishlist", label: "Wishlist", icon: Heart, active: pathname === "/wishlist", badge: wishlistCount },
    { href: "/account", label: "Account", icon: User, active: pathname.startsWith("/account") || pathname.startsWith("/login") },
  ];

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 backdrop-blur-xl border-t border-[#f0dcea] shadow-[0_-8px_30px_-12px_rgba(45,18,56,0.18)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-end h-16 max-w-md mx-auto px-1">
          {tabs.map((t, i) =>
            t === null ? (
              <div key="bag" className="flex justify-center">
                <button
                  type="button"
                  onClick={openCart}
                  aria-label={`Open bag, ${totalItems} item${totalItems === 1 ? "" : "s"}`}
                  className={`relative -mt-6 mb-2 w-14 h-14 rounded-full bg-gradient-to-br from-[#663a8b] via-[#8d2560] to-[#b1276f] text-white flex items-center justify-center shadow-[0_10px_24px_-6px_rgba(177,39,111,0.65)] ring-4 ring-white active:scale-95 transition-transform ${bump ? "scale-110" : ""}`}
                >
                  <ShoppingBag className="w-6 h-6" />
                  {totalItems > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#f0e86c] text-[#2d1238] text-[10px] font-black flex items-center justify-center border-2 border-white">
                      {totalItems > 99 ? "99+" : totalItems}
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <Link
                key={t.href}
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className="relative flex flex-col items-center justify-center h-full gap-0.5 active:scale-95 transition-transform"
              >
                <span className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${t.active ? "bg-[#f8edf5] text-[#7b2d8e]" : "text-stone-500"}`}>
                  <t.icon className="w-[21px] h-[21px]" strokeWidth={t.active ? 2.3 : 1.8} />
                  {!!t.badge && (
                    <span className="absolute -top-1 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#b1276f] text-white text-[9px] font-bold flex items-center justify-center">
                      {t.badge}
                    </span>
                  )}
                </span>
                <span className={`text-[10px] tracking-tight ${t.active ? "font-bold text-[#7b2d8e]" : "font-medium text-stone-500"}`}>{t.label}</span>
              </Link>
            )
          )}
        </div>
      </nav>
      {/* Spacer so page content and footer are never hidden behind the bar */}
      <div className="lg:hidden h-[calc(4rem+env(safe-area-inset-bottom))] w-full pointer-events-none" aria-hidden="true" />
    </>
  );
};
