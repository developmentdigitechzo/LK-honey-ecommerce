"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { useCart } from "@/context/CartContext";

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    subtotal,
    getItemUnitPrice,
    totalItems,
    deliveryCharge,
    shippingInfo,
    freeShippingRemaining,
    freeShippingProgress,
  } = useCart();

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-forest-950/40 backdrop-blur-sm transition-opacity duration-300 animate-fade-in"
        onClick={closeCart}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div className="w-full sm:w-[420px] max-w-full bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out">
          {/* Header */}
          <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-cream-50/50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-forest-50 flex items-center justify-center text-forest-800">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-forest-900">Your Zuhi Bag</h3>
                <p className="text-xs text-stone-500 font-medium">{totalItems} {totalItems === 1 ? "item" : "items"} selected</p>
              </div>
            </div>
            <button
              onClick={closeCart}
              className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Meter */}
          <div className="bg-sage-50/80 px-5 py-3.5 border-b border-emerald-100/60">
            <div className="flex items-center justify-between text-xs mb-1.5">
              {shippingInfo.promoFreeShippingApplied ? (
                <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Limited-Time Offer: FREE Shipping unlocked!
                </span>
              ) : freeShippingRemaining > 0 ? (
                <span className="text-stone-600 font-medium">
                  Add <strong className="text-forest-800 font-bold">{freeShippingRemaining}</strong> more {freeShippingRemaining === 1 ? "hijab" : "hijabs"} for <span className="text-emerald-700 font-semibold">FREE Shipping</span>
                </span>
              ) : (
                <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Congratulations! 10+ Hijabs unlocked FREE Delivery!
                </span>
              )}
              <span className="text-stone-500 text-[11px] font-semibold">
                {shippingInfo.promoFreeShippingApplied ? "100%" : `${Math.round(freeShippingProgress)}%`}
              </span>
            </div>
            <div className="w-full h-2 bg-stone-200/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${shippingInfo.promoFreeShippingApplied ? 100 : freeShippingProgress}%` }}
              />
            </div>
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-500">
                <div className="w-20 h-20 rounded-full bg-cream-100 flex items-center justify-center text-stone-400 mb-4">
                  <ShoppingBag className="w-10 h-10" />
                </div>
                <h4 className="font-serif font-semibold text-lg text-stone-800 mb-1">Your cart is empty</h4>
                <p className="text-sm text-stone-500 max-w-xs mb-6">
                  Your bag is empty. Discover premium modal, chiffon, jersey and satin hijabs in shades you will love.
                </p>
                <Link
                  href="/shop"
                  onClick={closeCart}
                  className="px-6 py-2.5 rounded-full bg-[#7b2d8e] text-white font-medium text-sm hover:bg-[#5e2170] transition-colors shadow-sm inline-flex items-center justify-center cursor-pointer"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              cart.map((item) => {
                const itemWeight = item.selectedWeight || item.product.weight || "Standard";
                const itemKey = `${item.product.id}-${itemWeight}`;
                return (
                <div
                  key={itemKey}
                  className="flex gap-4 p-3.5 rounded-2xl bg-stone-50/70 border border-stone-100 hover:border-emerald-100 transition-colors"
                >
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-white shrink-0 border border-stone-100">
                    <Image
                      src={item.product.image}
                      alt={item.product.name}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${item.product.slug}`}
                          onClick={closeCart}
                          className="font-serif font-semibold text-sm text-stone-900 hover:text-emerald-800 transition-colors truncate"
                        >
                          {item.product.name}
                        </Link>
                        <button
                          onClick={() => removeFromCart(item.product.id, itemWeight)}
                          className="text-stone-400 hover:text-red-500 transition-colors p-0.5"
                          aria-label={`Remove ${item.product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5 font-medium">{itemWeight}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div>
                        <span className="font-bold text-sm text-forest-900">
                          ₹{getItemUnitPrice(item) * item.quantity}
                        </span>
                        {getItemUnitPrice(item) < item.product.price && (
                          <span className="ml-1.5 text-[10px] font-bold text-[#7b2d8e] bg-[#f8edf5] px-1.5 py-0.5 rounded">
                            ₹{getItemUnitPrice(item)}/pc
                          </span>
                        )}
                      </div>

                      <div className="flex items-center border border-stone-200 rounded-lg bg-white overflow-hidden shadow-2xs">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1, itemWeight)}
                          className="p-1 hover:bg-stone-100 text-stone-600 transition-colors"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold text-stone-800">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1, itemWeight)}
                          className="p-1 hover:bg-stone-100 text-stone-600 transition-colors"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
            )}
          </div>

          {/* Footer & Checkout */}
          {cart.length > 0 && (() => {
            const MIN_ORDER_VALUE = 400;
            const isBelowMin = subtotal < MIN_ORDER_VALUE;
            const amountNeeded = Math.max(0, MIN_ORDER_VALUE - subtotal);

            return (
              <div className="p-5 border-t border-stone-100 bg-cream-50/60 space-y-3.5">
                {isBelowMin && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Min. order is <strong>₹400</strong>. Add <strong>₹{amountNeeded}</strong> more to checkout.</span>
                  </div>
                )}

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-stone-900">₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Delivery <span className="text-[11px] text-stone-400">(TN est.)</span></span>
                    <span className="font-semibold text-emerald-700">
                      {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                    </span>
                  </div>
                  {deliveryCharge > 0 && (
                    <p className="text-[11px] text-stone-400">
                      Tamil Nadu: ₹50–₹100 (2–3 days) • Other States: ₹100 via India Post (5–7 days)
                    </p>
                  )}
                  <div className="border-t border-stone-200/60 pt-2 flex justify-between font-bold text-base text-forest-950">
                    <span>Total Amount</span>
                    <span>₹{subtotal + deliveryCharge}</span>
                  </div>
                </div>

                {isBelowMin ? (
                  <Link
                    href="/shop"
                    onClick={closeCart}
                    className="w-full py-3.5 min-h-[48px] px-6 rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all duration-200 hover:shadow-md group"
                  >
                    <span>Add ₹{amountNeeded} More to Checkout</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                ) : (
                  <Link
                    href="/cart"
                    onClick={closeCart}
                    className="w-full py-3.5 min-h-[48px] px-6 rounded-full bg-forest-800 hover:bg-forest-900 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-all duration-200 hover:shadow-md group"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
