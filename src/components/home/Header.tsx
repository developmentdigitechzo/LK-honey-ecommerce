"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, ChevronRight } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { useCart } from "@/context/CartContext";
import { AnnouncementTicker } from "@/components/zuhi/AnnouncementTicker";

const NAV_LINKS = [
  { name: "Home", href: "/" },
  { name: "Our Story", href: "/about" },
  { name: "Shop", href: "/shop" },
  { name: "Categories", href: "/category" },
  { name: "Blog", href: "/blog" },
  { name: "Contact", href: "/contact" },
];

/* ── Search SVG Icon ── */
const SearchIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
  >
    <circle cx="11" cy="11" r="7" />
    <line x1="16.5" y1="16.5" x2="22" y2="22" />
  </svg>
);

/* ── User SVG Icon ── */
const UserIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

/* ── Heart SVG Icon ── */
const HeartIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);

/* ── Bag SVG Icon ── */
const BagIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
  >
    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
);

export const Header: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { totalItems, openCart, openSearch, freeShippingThreshold } = useCart();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!headerRef.current) return;
    const updateHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(headerRef.current);
    window.addEventListener("resize", updateHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, []);

  useEffect(() => {
    const updateCount = () => {
      try {
        const saved = localStorage.getItem("zuhi_wishlist");
        if (saved) {
          const arr = JSON.parse(saved);
          setWishlistCount(Array.isArray(arr) ? arr.length : 0);
        } else {
          setWishlistCount(0);
        }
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

  return (
    <>
      <div ref={headerRef} className="fixed top-0 left-0 right-0 z-40 w-full shadow-xs">
        {/* Top Announcement Bar - Continuous Infinite Marquee Banner */}
        <div className="bg-gradient-to-r from-[#663a8b] via-[#8d2560] to-[#b1276f] bg-[length:200%_100%] zuhi-gradient-bg text-white text-xs py-1.5 sm:py-2 border-b border-[#8a3a9e] overflow-hidden" style={{ backgroundImage: "linear-gradient(90deg,#663a8b,#8d2560,#b1276f,#8d2560,#663a8b)" }}>
          <AnnouncementTicker />
        </div>

        {/* Main Navbar */}
        <header
          className={`transition-all duration-300 ${
            isScrolled
              ? "bg-white/95 backdrop-blur-2xl shadow-[0_4px_32px_-8px_rgba(123,45,142,0.15)] border-b border-[#e5d0ea] py-2 sm:py-2.5"
              : "bg-[#fdf7f9] border-b border-[#e6dce8] py-2.5 sm:py-3.5"
          }`}
        >
        <div className="max-w-[1320px] mx-auto px-3 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between gap-2 sm:gap-4 relative">

            {/* ── Left: Mobile hamburger & Logo ── */}
            <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0 z-10">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="w-11 h-11 p-2 rounded-xl text-[#7b2d8e] hover:bg-[#f8edf5] transition-colors lg:hidden flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="w-6 h-6" />
              </button>
              <Logo variant="dark" size="md" />
            </div>

            {/* ── Center: Desktop Navigation (Zero overlap, instant click) ── */}
            <nav className="hidden lg:flex items-center gap-6 xl:gap-8 z-10">
              {NAV_LINKS.map((link) => {
                const isActive =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(link.href);

                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    prefetch={true}
                    className={`relative group py-2 px-1 text-[15px] tracking-wide font-medium transition-colors duration-200 cursor-pointer select-none ${
                      isActive
                        ? "text-[#7b2d8e] font-semibold"
                        : "text-[#372d3a] hover:text-[#7b2d8e]"
                    }`}
                  >
                    <span className="relative z-10">{link.name}</span>

                    {/* Dot indicator for active */}
                    {isActive && (
                      <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#7b2d8e]" />
                    )}

                    {/* Hover underline slide */}
                    {!isActive && (
                      <span className="absolute -bottom-0.5 left-0 w-full h-[1.5px] bg-[#7b2d8e]/70 scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center rounded-full pointer-events-none" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* ── Right: Premium Icon Group ── */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 z-10">

              {/* Search */}
              <button
                id="header-search-btn"
                onClick={openSearch}
                aria-label="Search products"
                className={`group flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border transition-all duration-200 cursor-pointer select-none shrink-0 ${
                  isScrolled
                    ? "border-stone-200 bg-white hover:border-[#7b2d8e] hover:bg-[#f8f0fa]"
                    : "border-stone-200/80 bg-white/70 hover:border-[#7b2d8e] hover:bg-[#f8edf5]"
                } text-[#5a4a5e] hover:text-[#7b2d8e] shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:shadow-[0_2px_10px_rgba(123,45,142,0.15)]`}
              >
                <SearchIcon />
              </button>

              {/* Wishlist */}
              <Link
                id="header-wishlist-btn"
                href="/wishlist"
                prefetch={true}
                aria-label={`Wishlist (${wishlistCount})`}
                className={`group relative hidden sm:flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border transition-all duration-200 cursor-pointer select-none shrink-0 ${
                  pathname === "/wishlist"
                    ? "border-[#7b2d8e] bg-[#f8edf5] text-[#7b2d8e]"
                    : isScrolled
                    ? "border-stone-200 bg-white hover:border-[#7b2d8e] hover:bg-[#f8f0fa] text-[#5a4a5e] hover:text-[#7b2d8e]"
                    : "border-stone-200/80 bg-white/70 hover:border-[#7b2d8e] hover:bg-[#f8edf5] text-[#5a4a5e] hover:text-[#7b2d8e]"
                } shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:shadow-[0_2px_10px_rgba(123,45,142,0.15)]`}
              >
                <HeartIcon />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] bg-[#d93838] text-white rounded-full text-[10px] font-bold px-1 shadow-sm">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Account / Login */}
              <button
                id="header-account-btn"
                onClick={() => {
                  try {
                    const saved = typeof window !== "undefined" ? localStorage.getItem("zuhi_user") : null;
                    if (saved) {
                      router.push("/account");
                    } else {
                      router.push("/login");
                    }
                  } catch {
                    router.push("/login");
                  }
                }}
                aria-label="Login or My Account"
                className={`group hidden sm:flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border transition-all duration-200 cursor-pointer select-none shrink-0 ${
                  isScrolled
                    ? "border-stone-200 bg-white hover:border-[#7b2d8e] hover:bg-[#f8f0fa]"
                    : "border-stone-200/80 bg-white/70 hover:border-[#7b2d8e] hover:bg-[#f8edf5]"
                } text-[#5a4a5e] hover:text-[#7b2d8e] shadow-[0_1px_4px_rgba(0,0,0,0.06)] hover:shadow-[0_2px_10px_rgba(123,45,142,0.15)]`}
              >
                <UserIcon />
              </button>

              {/* Cart – filled green pill (no scale-95 to prevent click cancellation) */}
              <button
                id="header-cart-btn"
                onClick={openCart}
                aria-label="Open shopping cart"
                className="group relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 h-10 sm:h-11 min-h-[40px] sm:min-h-[44px] rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white transition-all duration-200 shadow-[0_2px_12px_rgba(123,45,142,0.35)] hover:shadow-[0_4px_20px_rgba(123,45,142,0.45)] cursor-pointer select-none shrink-0"
              >
                <BagIcon />
                {/* Item count label */}
                <span className="text-[13px] font-semibold leading-none hidden sm:inline">
                  Cart
                </span>
                {/* Badge */}
                {totalItems > 0 && (
                  <span className="flex items-center justify-center min-w-[20px] h-5 bg-white text-[#7b2d8e] rounded-full text-[11px] font-bold px-1.5 ml-0.5 shadow-sm">
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>
      </div>

      {/* Spacer so page content never slips behind the fixed navbar */}
      <div
        style={{ height: headerHeight ? `${headerHeight}px` : undefined }}
        className="w-full shrink-0 h-[88px] sm:h-[105px]"
        aria-hidden="true"
      />

      {/* ── Mobile Drawer ── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="fixed inset-y-0 left-0 max-w-[280px] xs:max-w-[300px] w-[85vw] bg-[#fdf7f9] shadow-2xl z-[60] flex flex-col p-5 sm:p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 sm:pb-5 border-b border-stone-200/70">
              <Logo variant="dark" />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="w-11 h-11 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="mt-5 flex-1 space-y-1">
              {NAV_LINKS.map((link) => {
                const isActive =
                  link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl font-medium transition-colors text-[15px] ${
                      isActive
                        ? "bg-[#f8edf5] text-[#7b2d8e] font-semibold"
                        : "text-[#372d3a] hover:bg-[#f8edf5] hover:text-[#7b2d8e]"
                    }`}
                  >
                    <span>{link.name}</span>
                    <ChevronRight className="w-4 h-4 text-stone-400" />
                  </Link>
                );
              })}

              <Link
                href="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-4 py-3 rounded-xl font-medium transition-colors text-[15px] ${
                  pathname === "/wishlist"
                    ? "bg-[#f8edf5] text-[#7b2d8e] font-semibold"
                    : "text-[#372d3a] hover:bg-[#f8edf5] hover:text-[#7b2d8e]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span>My Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="px-2 py-0.5 text-xs bg-[#d93838] text-white rounded-full font-bold">
                      {wishlistCount}
                    </span>
                  )}
                </span>
                <ChevronRight className="w-4 h-4 text-stone-400" />
              </Link>

              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#7b2d8e] text-white font-semibold transition-colors mt-3"
              >
                <span>My Account / Login</span>
                <ChevronRight className="w-4 h-4 text-white/70" />
              </Link>
            </nav>

            <div className="pt-5 border-t border-stone-200/60 text-xs text-stone-500">
              <p className="font-semibold text-[#7b2d8e] mb-1">Customer Support</p>
              <p>Mon – Sat: 7:00 AM – 9:00 PM</p>
              <p className="mt-1">zuhihijabsofficial@gmail.com</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
