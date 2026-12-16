"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  ShoppingBag,
  Lock,
  Shield,
  Package,
  Leaf,
  Tag,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Percent,
  IndianRupee,
} from "lucide-react";
import { useCart } from "@/context/CartContext";

export interface ActiveCoupon {
  id: string;
  code: string;
  description?: string;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderValue?: number;
  status: "Active" | "Inactive";
}

/* ── hardcoded demo items (shown when real cart is empty for demo) ── */
interface DemoItem {
  id: string;
  name: string;
  weight: string;
  price: number;
  image: string;
  tags: string[];
}

const DEMO_ITEMS: DemoItem[] = [
  {
    id: "demo-1",
    name: "Mauve Premium Modal Hijab",
    weight: "Standard (180 × 70 cm)",
    price: 549,
    image: "/images/zuhi/p-mauve-modal.svg",
    tags: ["Breathable", "Signature"],
  },
  {
    id: "demo-2",
    name: "Blush Pink Chiffon Hijab",
    weight: "Standard (180 × 70 cm)",
    price: 449,
    image: "/images/zuhi/p-blush-chiffon.svg",
    tags: ["Airy", "Trending"],
  },
  {
    id: "demo-3",
    name: "Pearl Hijab Pin Set (12 pcs)",
    weight: "1 Set",
    price: 249,
    image: "/images/zuhi/p-pearl-pin-set.svg",
    tags: ["Snag-free", "Bestseller"],
  },
];

export function CartClient() {
  const { cart, updateQuantity, removeFromCart, subtotal, getItemUnitPrice, calculateDelivery } = useCart();

  /* ── demo state for when cart context is empty ── */
  const [demoCart, setDemoCart] = useState(
    DEMO_ITEMS.map((item) => ({ ...item, quantity: 1 }))
  );

  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<ActiveCoupon[]>([]);
  const [appliedCouponObj, setAppliedCouponObj] = useState<ActiveCoupon | null>(null);

  /* decide if we show real cart items or demo items */
  const isRealCart = cart.length > 0;

  /* ── quantity helpers for demo items ── */
  const updateDemoQty = (id: string, delta: number) => {
    setDemoCart((prev) =>
      prev
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeDemoItem = (id: string) => {
    setDemoCart((prev) => prev.filter((item) => item.id !== id));
  };

  /* ── calculate totals ── */
  const MIN_ORDER_VALUE = 400;
  const calcSubtotal = isRealCart
    ? subtotal
    : demoCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isBelowMinOrder = calcSubtotal < MIN_ORDER_VALUE;
  const amountNeeded = Math.max(0, MIN_ORDER_VALUE - calcSubtotal);

  const calcTotalQuantity = isRealCart
    ? cart.reduce((sum, item) => sum + item.quantity, 0)
    : demoCart.reduce((sum, item) => sum + item.quantity, 0);

  const deliveryCharge = calculateDelivery
    ? calculateDelivery(calcSubtotal, calcTotalQuantity)
    : (calcTotalQuantity >= 10 ? 0 : calcTotalQuantity > 4 ? 100 : 50);
  const discount = couponApplied ? discountAmount : 0;
  const grandTotal = Math.max(0, calcSubtotal + deliveryCharge - discount);
  const itemCount = isRealCart
    ? cart.length
    : demoCart.length;

  /* ── Fetch active promotional coupons ── */
  useEffect(() => {
    let isMounted = true;
    fetch("/api/coupons?public=1")
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.coupons)) {
          const active = data.coupons.filter(
            (c: any) => c.status === "Active" && !/^(ZP|REF)-/i.test(String(c.code || ""))
          );
          setAvailableCoupons(active);
        }
      })
      .catch((err) => console.error("Error fetching coupons:", err));
    return () => {
      isMounted = false;
    };
  }, []);

  /* ── Strict Coupon Revalidation on Cart/Subtotal Change ── */
  useEffect(() => {
    if (couponApplied && appliedCouponObj) {
      const minReq = appliedCouponObj.minOrderValue || 0;
      if (calcSubtotal < minReq) {
        const code = appliedCouponObj.code;
        setCouponApplied(false);
        setDiscountAmount(0);
        setAppliedCouponObj(null);
        setCouponError(
          `Coupon '${code}' removed: Subtotal (₹${calcSubtotal}) is below required minimum order of ₹${minReq}.`
        );
        try {
          sessionStorage.removeItem("applied_coupon_code");
        } catch {}
      } else {
        // Recalculate discount dynamically (percentage or fixed up to subtotal)
        if (appliedCouponObj.discountType === "percentage") {
          const recalculated = Math.round((calcSubtotal * appliedCouponObj.discountValue) / 100);
          setDiscountAmount(recalculated);
        } else {
          setDiscountAmount(Math.min(calcSubtotal, appliedCouponObj.discountValue));
        }
      }
    }
  }, [calcSubtotal, couponApplied, appliedCouponObj]);

  const applyCouponByCode = async (codeToApply: string) => {
    const code = codeToApply.trim().toUpperCase();
    if (!code) return;

    setValidatingCoupon(true);
    setCouponError("");
    try {
      const itemsParam = cart
        .map((i) => `${encodeURIComponent(i.product.id)}:${i.quantity}:${encodeURIComponent(i.selectedWeight || i.product.weight || "Standard")}`)
        .join(",");
      const res = await fetch(`/api/coupons?code=${encodeURIComponent(code)}&subtotal=${calcSubtotal}&items=${itemsParam}`);
      const data = await res.json();
      if (data.success && data.valid) {
        setCouponApplied(true);
        setDiscountAmount(data.discount || 0);
        setCouponCode(code);
        setAppliedCouponObj(data.coupon || null);
        setCouponError("");
        try {
          sessionStorage.setItem("applied_coupon_code", code);
        } catch {}
      } else {
        setCouponApplied(false);
        setDiscountAmount(0);
        setAppliedCouponObj(null);
        setCouponError(data.error || "Invalid coupon code.");
        try {
          sessionStorage.removeItem("applied_coupon_code");
        } catch {}
      }
    } catch {
      setCouponError("Could not validate coupon. Please try again.");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    applyCouponByCode(couponCode);
  };

  const handleRemoveCoupon = () => {
    setCouponApplied(false);
    setDiscountAmount(0);
    setCouponCode("");
    setAppliedCouponObj(null);
    setCouponError("");
    try {
      sessionStorage.removeItem("applied_coupon_code");
    } catch {}
  };

  const isEmpty = isRealCart ? cart.length === 0 : demoCart.length === 0;

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── Breadcrumb ── */}
        <div className="flex items-center gap-2 text-xs text-stone-500 mb-6">
          <Link href="/" className="hover:text-[#7b2d8e] transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-[#7b2d8e] font-semibold">Your Cart</span>
        </div>

        {/* ── Step Indicator (Centered) ── */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {/* Step 1 – Cart (Active) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center text-sm font-bold shadow-md ring-4 ring-[#f8edf5]">
              1
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Cart
            </span>
            <span className="text-[9px] text-[#7b2d8e] font-medium">Active</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-stone-200 -mt-5" />

          {/* Step 2 – Payment */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full border-2 border-stone-300 text-stone-400 flex items-center justify-center text-sm font-bold bg-white">
              2
            </div>
            <span className="text-[10px] font-medium text-stone-400 mt-1.5">
              Payment
            </span>
            <span className="text-[9px] text-stone-300">Pending</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-stone-200 -mt-5" />

          {/* Step 3 – Delivery */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full border-2 border-stone-300 text-stone-400 flex items-center justify-center text-sm font-bold bg-white">
              3
            </div>
            <span className="text-[10px] font-medium text-stone-400 mt-1.5">
              Delivery
            </span>
            <span className="text-[9px] text-stone-300">Pending</span>
          </div>
        </div>

        {/* ── Page Header ── */}
        <div className="mb-10">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#2d1238] tracking-tight">
            Your Zuhi Bag
          </h1>
          <p className="text-stone-500 text-sm mt-1.5">
            Premium. Modest. Uniquely you.
          </p>
        </div>

        {isEmpty ? (
          /* ── Empty Cart ── */
          <div className="bg-white rounded-3xl p-12 text-center max-w-xl mx-auto border border-stone-100 shadow-card">
            <div className="w-20 h-20 rounded-full bg-cream-100 text-stone-400 flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-10 h-10" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-stone-800 mb-2">
              Your bag is empty
            </h2>
            <p className="text-sm text-stone-500 mb-6">
              Explore breathable modal, flowy chiffon, festive satin hijabs,
              and dry fruits.
            </p>
            <Link
              href="/shop"
              className="inline-block px-8 py-3.5 rounded-full bg-[#7b2d8e] text-white font-medium text-sm hover:bg-[#5e2170] transition-colors shadow-md"
            >
              Explore the Boutique
            </Link>
          </div>
        ) : (
          /* ── Cart Content Grid ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* ═══════ LEFT: Cart Items ═══════ */}
            <div className="lg:col-span-7 space-y-5">
              {/* ── Desktop Table ── */}
              <div className="bg-white rounded-2xl border border-stone-100 shadow-card overflow-hidden hidden md:block">
                <table className="w-full">
                  <thead>
                    <tr className="bg-[#f8f4f9] border-b border-stone-100">
                      <th className="text-left text-xs font-semibold text-[#7b2d8e] uppercase tracking-wider px-6 py-3.5">
                        Product
                      </th>
                      <th className="text-center text-xs font-semibold text-[#7b2d8e] uppercase tracking-wider px-4 py-3.5">
                        Price
                      </th>
                      <th className="text-center text-xs font-semibold text-[#7b2d8e] uppercase tracking-wider px-4 py-3.5">
                        Quantity
                      </th>
                      <th className="text-center text-xs font-semibold text-[#7b2d8e] uppercase tracking-wider px-4 py-3.5">
                        Total
                      </th>
                      <th className="w-12 px-2 py-3.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-50">
                    {isRealCart
                      ? cart.map((item) => {
                          const itemWeight = item.selectedWeight || item.product.weight || "Standard";
                          const itemKey = `${item.product.id}-${itemWeight}`;
                          return (
                          <tr
                            key={itemKey}
                            className="group hover:bg-[#fcf9fd] transition-colors"
                          >
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-4">
                                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-cream-50 border border-stone-100 shrink-0">
                                  <Image
                                    src={item.product.image}
                                    alt={item.product.name}
                                    fill
                                    className="object-cover"
                                    sizes="80px"
                                  />
                                </div>
                                <div>
                                  <p className="text-[10px] text-[#7b2d8e] font-semibold tracking-wider uppercase mb-0.5">
                                    Zuhi Hijabs
                                  </p>
                                  <p className="font-serif font-bold text-sm text-[#2d1238]">
                                    {item.product.name}
                                  </p>
                                  <p className="text-xs text-stone-500 mt-0.5">
                                    {itemWeight}
                                  </p>
                                  {item.product.badge && (
                                    <div className="flex gap-1.5 mt-2">
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[9px] font-semibold">
                                        <Leaf className="w-2.5 h-2.5" />
                                        {item.product.badge}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="text-center px-4 py-5">
                              <span className="font-bold text-sm text-[#2d1238]">
                                ₹{getItemUnitPrice(item)}
                              </span>
                              {getItemUnitPrice(item) < item.product.price && (
                                <span className="block text-[10px] text-stone-400 line-through">
                                  ₹{item.product.price}
                                </span>
                              )}
                            </td>
                            <td className="text-center px-4 py-5">
                              <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden bg-white">
                                <button
                                  onClick={() =>
                                    updateQuantity(
                                      item.product.id,
                                      item.quantity - 1,
                                      itemWeight
                                    )
                                  }
                                  className="px-3 py-2 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-3 font-bold text-sm text-[#2d1238] min-w-[32px] text-center">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() =>
                                    updateQuantity(
                                      item.product.id,
                                      item.quantity + 1,
                                      itemWeight
                                    )
                                  }
                                  className="px-3 py-2 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="text-center px-4 py-5">
                              <span className="font-bold text-sm text-[#7b2d8e]">
                                ₹{getItemUnitPrice(item) * item.quantity}
                              </span>
                            </td>
                            <td className="px-2 py-5">
                              <button
                                onClick={() =>
                                  removeFromCart(item.product.id, itemWeight)
                                }
                                className="p-2 text-stone-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                                aria-label={`Remove ${item.product.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                      : demoCart.map((item) => (
                          <tr
                            key={item.id}
                            className="group hover:bg-[#fcf9fd] transition-colors"
                          >
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-4">
                                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-cream-50 border border-stone-100 shrink-0">
                                  <Image
                                    src={item.image}
                                    alt={item.name}
                                    fill
                                    className="object-cover"
                                    sizes="80px"
                                  />
                                </div>
                                <div>
                                  <p className="text-[10px] text-[#7b2d8e] font-semibold tracking-wider uppercase mb-0.5">
                                    Zuhi Hijabs
                                  </p>
                                  <p className="font-serif font-bold text-sm text-[#2d1238]">
                                    {item.name}
                                  </p>
                                  <p className="text-xs text-stone-500 mt-0.5">
                                    {item.weight}
                                  </p>
                                  <div className="flex gap-1.5 mt-2 flex-wrap">
                                    {item.tags.map((tag) => (
                                      <span
                                        key={tag}
                                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[9px] font-semibold"
                                      >
                                        <Leaf className="w-2.5 h-2.5" />
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="text-center px-4 py-5">
                              <span className="font-bold text-sm text-[#2d1238]">
                                ₹{item.price}
                              </span>
                            </td>
                            <td className="text-center px-4 py-5">
                              <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden bg-white">
                                <button
                                  onClick={() => updateDemoQty(item.id, -1)}
                                  className="px-3 py-2 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-3 font-bold text-sm text-[#2d1238] min-w-[32px] text-center">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateDemoQty(item.id, 1)}
                                  className="px-3 py-2 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="text-center px-4 py-5">
                              <span className="font-bold text-sm text-[#7b2d8e]">
                                ₹{item.price * item.quantity}
                              </span>
                            </td>
                            <td className="px-2 py-5">
                              <button
                                onClick={() => removeDemoItem(item.id)}
                                className="p-2 text-stone-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                                aria-label={`Remove ${item.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>

              {/* ── Mobile Cards ── */}
              <div className="md:hidden space-y-4">
                {(isRealCart
                  ? cart.map((item) => {
                      const itemWeight = item.selectedWeight || item.product.weight || "Standard";
                      return {
                        id: item.product.id,
                        key: `${item.product.id}-${itemWeight}`,
                        name: item.product.name,
                        weight: itemWeight,
                        price: getItemUnitPrice(item),
                        image: item.product.image,
                        quantity: item.quantity,
                        tags: item.product.badge ? [item.product.badge] : [],
                        isReal: true,
                      };
                    })
                  : demoCart.map((item) => ({
                      id: item.id,
                      key: item.id,
                      name: item.name,
                      weight: item.weight,
                      price: item.price,
                      image: item.image,
                      quantity: item.quantity,
                      tags: item.tags,
                      isReal: false,
                    }))
                ).map((item) => (
                  <div
                    key={item.key}
                    className="bg-white rounded-2xl border border-stone-100 shadow-card p-3 sm:p-4 flex gap-3 sm:gap-4"
                  >
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-cream-50 border border-stone-100 shrink-0">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 80px, 96px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-[#7b2d8e] font-semibold tracking-wider uppercase">
                        Zuhi Hijabs
                      </p>
                      <p className="font-serif font-bold text-sm text-[#2d1238] line-clamp-2 break-words">
                        {item.name}
                      </p>
                      <p className="text-xs text-stone-500">{item.weight}</p>
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#f8edf5] text-[#7b2d8e] text-[8px] font-semibold"
                          >
                            <Leaf className="w-2 h-2" />
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
                        <span className="font-bold text-base text-[#7b2d8e]">
                          ₹{item.price * item.quantity}
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden bg-white">
                            <button
                              onClick={() =>
                                item.isReal
                                  ? updateQuantity(item.id, item.quantity - 1, item.weight)
                                  : updateDemoQty(item.id, -1)
                              }
                              className="px-2.5 py-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-500 hover:bg-stone-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 font-bold text-xs text-[#2d1238]">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() =>
                                item.isReal
                                  ? updateQuantity(item.id, item.quantity + 1, item.weight)
                                  : updateDemoQty(item.id, 1)
                              }
                              className="px-2.5 py-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-500 hover:bg-stone-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            onClick={() =>
                              item.isReal
                                ? removeFromCart(item.id, item.weight)
                                : removeDemoItem(item.id)
                            }
                            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ── Available Offers & Coupons Section (only shown when active coupons exist) ── */}
              {(availableCoupons.length > 0 || couponApplied) && (
              <div className="bg-[#f9f7fa] border border-emerald-200/90 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#7b2d8e]" />
                    <h3 className="font-semibold text-sm text-[#2d1238]">
                      Available Offers &amp; Coupons
                    </h3>
                  </div>
                  {availableCoupons.length > 0 && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#7b2d8e]">
                      {availableCoupons.length} Active
                    </span>
                  )}
                </div>

                {/* Coupons list */}
                {availableCoupons.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {availableCoupons.map((coupon) => {
                      const isCurrentlyApplied = couponApplied && (couponCode === coupon.code || appliedCouponObj?.code === coupon.code);
                      const minReq = coupon.minOrderValue || 0;
                      const isEligible = calcSubtotal >= minReq;
                      const diff = Math.ceil(minReq - calcSubtotal);

                      return (
                        <div
                          key={coupon.id}
                          className={`rounded-xl border p-3 flex flex-col justify-between transition-all ${
                            isCurrentlyApplied
                              ? "bg-emerald-50 border-[#7b2d8e] ring-2 ring-[#7b2d8e]/20 shadow-sm"
                              : isEligible
                              ? "bg-white border-emerald-200 hover:border-[#7b2d8e]/60 hover:shadow-sm"
                              : "bg-white/70 border-stone-200 opacity-85"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono font-bold text-xs bg-emerald-50 text-[#7b2d8e] px-2 py-0.5 rounded border border-emerald-200">
                                {coupon.code}
                              </span>
                              <span className="text-xs font-bold text-[#2d1238]">
                                {coupon.discountType === "percentage"
                                  ? `${coupon.discountValue}% OFF`
                                  : `₹${coupon.discountValue} OFF`}
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 line-clamp-2">
                              {coupon.description || `Special offer for orders above ₹${minReq}`}
                            </p>
                          </div>

                          <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                            {minReq > 0 ? (
                              <span className="text-[11px]">
                                {isEligible ? (
                                  <span className="text-emerald-700 font-semibold">✓ Eligible</span>
                                ) : (
                                  <span className="text-amber-700 font-medium">
                                    Add ₹{diff} more
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-semibold">No min. order</span>
                            )}

                            {isCurrentlyApplied ? (
                              <button
                                type="button"
                                onClick={handleRemoveCoupon}
                                className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline px-2 py-1 cursor-pointer"
                              >
                                Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => applyCouponByCode(coupon.code)}
                                disabled={validatingCoupon || !isEligible}
                                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                                  isEligible
                                    ? "bg-[#7b2d8e] hover:bg-[#5e2170] text-white shadow-sm cursor-pointer"
                                    : "bg-stone-100 text-stone-400 cursor-not-allowed"
                                }`}
                                title={!isEligible ? `Cart total must be at least ₹${minReq}` : "Apply coupon"}
                              >
                                {isEligible ? "Apply" : `Min ₹${minReq}`}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Manual Coupon Input / Active Banner */}
                <div className="pt-3 border-t border-emerald-200/70">
                  {couponApplied ? (
                    <div className="flex items-center justify-between bg-emerald-100/70 border border-emerald-300 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#7b2d8e] shrink-0" />
                        <p className="text-xs font-semibold text-[#7b2d8e]">
                          Coupon <span className="font-mono font-bold uppercase">{couponCode}</span> applied! Saved ₹{discountAmount}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-xs font-bold text-red-600 hover:text-red-700 underline shrink-0 ml-2 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCoupon} className="flex gap-2 w-full">
                      <div className="relative flex-1">
                        <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                        <input
                          type="text"
                          value={couponCode}
                          onChange={(e) => {
                            setCouponCode(e.target.value.toUpperCase());
                            setCouponError("");
                          }}
                          placeholder="Have another coupon code? Enter here"
                          className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-white text-xs font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/30 focus:border-[#7b2d8e] transition-all"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={validatingCoupon || !couponCode.trim()}
                        className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] disabled:opacity-50 text-white text-xs font-bold transition-colors shadow-sm flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        {validatingCoupon ? "Checking..." : "Apply"}
                      </button>
                    </form>
                  )}

                  {couponError && (
                    <p className="text-xs text-red-600 font-medium mt-2 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {couponError}
                    </p>
                  )}
                </div>
              </div>
              )}

              {/* Continue shopping link */}
              <div>
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 text-sm text-[#7b2d8e] font-semibold hover:text-[#5e2170] transition-colors group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  Continue Shopping
                </Link>
              </div>
            </div>

            {/* ═══════ RIGHT: Order Summary ═══════ */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-stone-100 shadow-card p-6 sm:p-8 lg:sticky lg:top-28 space-y-5">
                <h2 className="font-serif text-xl font-bold text-[#2d1238]">
                  Order Summary
                </h2>

                {/* Line items */}
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal ({itemCount} items)</span>
                    <span className="font-semibold text-[#2d1238]">
                      ₹{calcSubtotal}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Delivery Charges <span className="text-[11px] text-stone-400">(TN est.)</span></span>
                    <span
                      className={`font-semibold ${
                        deliveryCharge === 0 ? "text-[#7b2d8e]" : "text-[#2d1238]"
                      }`}
                    >
                      {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                    </span>
                  </div>
                  {deliveryCharge > 0 && (
                    <p className="text-[11px] text-stone-400 -mt-1">
                      TN: 2–3 days • Other States: ₹100 via India Post (5–7 days)
                    </p>
                  )}
                  {couponApplied && (
                    <div className="flex justify-between text-[#7b2d8e]">
                      <span className="font-semibold flex items-center gap-1">
                        <Tag className="w-3.5 h-3.5" /> Discount ({couponCode})
                      </span>
                      <span className="font-bold">- ₹{discount}</span>
                    </div>
                  )}

                  <div className="border-t border-stone-100 pt-3 flex justify-between items-baseline">
                    <span className="font-bold text-base text-[#2d1238]">
                      Total
                    </span>
                    <span className="font-bold text-2xl text-[#2d1238]">
                      ₹{grandTotal}
                    </span>
                  </div>
                </div>

                {/* Minimum order restriction banner */}
                {isBelowMinOrder && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-900 text-xs font-medium space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Minimum Order Value: ₹400</span>
                    </div>
                    <p className="text-amber-800 text-[11px] leading-relaxed">
                      Your subtotal is <strong>₹{calcSubtotal}</strong>. Please add items worth <strong>₹{amountNeeded}</strong> more to proceed to checkout.
                    </p>
                  </div>
                )}

                {/* Checkout button */}
                {isBelowMinOrder ? (
                  <Link
                    href="/shop"
                    className="w-full py-4 min-h-[48px] rounded-full bg-[#f8edf5] hover:bg-[#edd8e8] text-[#7b2d8e] font-bold text-sm transition-all border border-[#7b2d8e]/40 shadow-xs flex items-center justify-center gap-2"
                  >
                    <span>Add ₹{amountNeeded} More to Checkout</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <Link
                    href={couponApplied && couponCode ? `/checkout?coupon=${encodeURIComponent(couponCode)}` : "/checkout"}
                    className="w-full py-4 min-h-[48px] rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Proceed to Checkout</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                )}

                {/* Secure badge */}
                <div className="flex items-center justify-center gap-2 text-stone-400 text-xs">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Secure checkout powered by Razorpay</span>
                </div>

                {/* Payment methods */}
                <div className="pt-3 border-t border-stone-100">
                  <p className="text-xs text-stone-500 mb-3 font-medium">
                    We Accept
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["UPI", "VISA", "Mastercard", "RuPay", "Net Banking"].map(
                      (method) => (
                        <span
                          key={method}
                          className="px-3 py-1.5 rounded-lg border border-stone-200 text-[10px] font-bold text-stone-600 bg-stone-50/80"
                        >
                          {method}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Trust Bar ── */}
        {!isEmpty && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                icon: Package,
                title: "Carefully packed",
                desc: "Folded with care, delivered to your doorstep",
              },
              {
                icon: Sparkles,
                title: "Quality fabric",
                desc: "Premium fabrics, neatly finished",
              },
              {
                icon: Shield,
                title: "Secure payments",
                desc: "Your trust, our priority",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-center gap-4 bg-white rounded-2xl border border-stone-100 px-6 py-5 shadow-subtle"
              >
                <div className="w-11 h-11 rounded-full bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-sm text-[#2d1238]">{title}</p>
                  <p className="text-xs text-stone-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {cart.length > 0 && (
        <div className="lg:hidden fixed inset-x-0 z-30 bottom-[calc(4rem+env(safe-area-inset-bottom))] px-3 pb-2">
          <div className="flex items-center gap-3 bg-white/95 backdrop-blur-xl rounded-2xl border border-[#f0dcea] shadow-[0_12px_30px_-10px_rgba(45,18,56,0.35)] p-2.5 pl-4">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-stone-500">
                {isBelowMinOrder ? "Min order ₹400" : `Total${deliveryCharge === 0 ? " · free delivery" : ""}`}
              </p>
              <p className="font-bold text-lg text-[#2d1238] leading-tight">₹{grandTotal}</p>
            </div>
            {isBelowMinOrder ? (
              <Link
                href="/shop"
                className="min-h-[46px] px-4 rounded-xl bg-[#7b2d8e] active:scale-95 text-white font-semibold text-xs flex items-center gap-1.5 transition-transform"
              >
                Add ₹{amountNeeded} More <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                href={couponApplied && couponCode ? `/checkout?coupon=${encodeURIComponent(couponCode)}` : "/checkout"}
                className="min-h-[46px] px-5 rounded-xl bg-[#7b2d8e] active:scale-95 text-white font-semibold text-sm flex items-center gap-1.5 transition-transform"
              >
                <Lock className="w-4 h-4" /> Checkout <ChevronRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
    </section>
  );
}
