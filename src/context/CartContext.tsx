"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product } from "@/types";
import { fetchPublicSettings } from "@/lib/public-settings";
import { calculateShipping, type ShippingCalculationResult, type ShippingConfig } from "@/lib/shipping";
import { getTieredUnitPrice } from "@/lib/bulk-pricing";
import { getAvailability, MAX_QTY_PER_LINE, resolveVariant, unitPriceOf } from "@/lib/catalog";
import { flyToCart } from "@/lib/fly-to-cart";
import { trackAddToCart } from "@/lib/meta-pixel";
import { fetchCatalog, STORAGE_KEYS, WISHLIST_EVENT } from "@/components/shop/shop-api";

/**
 * Cart, wishlist and global overlay state for the storefront.
 *
 * Totals here are ESTIMATES for instant feedback. What the customer pays is always the
 * server's answer from POST /api/quote and /api/create-order (see src/lib/pricing.ts).
 */

interface ToastMessage {
  id: string;
  title: string;
  message: string;
  image?: string;
  type?: "success" | "info" | "error";
}

export interface PublicStoreSettings extends ShippingConfig {
  codEnabled?: boolean;
  codFee?: number;
  codMaxOrderValue?: number;
  storePhone?: string;
  shopTimings?: string;
  [key: string]: unknown;
}

type Origin = React.MouseEvent | MouseEvent | HTMLElement | null;

interface CartContextType {
  cart: CartItem[];
  /** True once the saved cart has been read from this browser (avoid flashing an empty state). */
  isHydrated: boolean;
  /** Returns true when at least one unit was added. */
  addToCart: (product: Product, quantity?: number, selectedWeight?: string, origin?: Origin) => boolean;
  removeFromCart: (productId: string, selectedWeight?: string) => void;
  /** Re-inserts a removed line at its old position (used by "Undo"). */
  restoreItem: (item: CartItem, index: number) => void;
  updateQuantity: (productId: string, quantity: number, selectedWeight?: string) => void;
  clearCart: () => void;
  totalItems: number;
  /** Estimated item subtotal (₹). */
  subtotal: number;
  getItemUnitPrice: (item: CartItem) => number;
  /** Highest quantity this line may have (stock, per-order limits, global cap). */
  getLineMax: (item: CartItem) => number;
  /** Lines that can no longer be bought (price pending, out of stock, unpublished). */
  unavailableItems: CartItem[];
  settings: PublicStoreSettings | null;
  shippingInfo: ShippingCalculationResult;
  deliveryCharge: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  freeShippingProgress: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  quickViewProduct: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  toasts: ToastMessage[];
  removeToast: (id: string) => void;
  showToast: (title: string, message: string, image?: string, type?: ToastMessage["type"]) => void;
  /** Increments on every successful add: bind it to a `data-pulse`/key on the cart icon for a bump. */
  cartBump: number;
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const sizeOf = (item: CartItem) => item.selectedWeight || item.product.weight || "";
const sameLine = (item: CartItem, productId: string, size?: string) =>
  item.product.id === productId && (size === undefined || sizeOf(item) === size);

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Max units for one pack line, given the rest of the cart (mirrors resolveLinesAgainst on the server). */
function lineMaxFor(cart: CartItem[], product: Product, size: string): number {
  const a = getAvailability(product, size || null);
  if (!a.purchasable) return 0;
  let max = MAX_QTY_PER_LINE;
  if (a.stock !== null) max = Math.min(max, a.stock);
  const packMax = a.variant?.maxOrderQuantity && a.variant.maxOrderQuantity > 0 ? Math.floor(a.variant.maxOrderQuantity) : null;
  if (packMax !== null) {
    max = Math.min(max, packMax);
  } else if (product.maxOrderQuantity && product.maxOrderQuantity > 0) {
    const otherPacks = cart
      .filter((i) => i.product.id === product.id && sizeOf(i) !== size)
      .reduce((s, i) => s + i.quantity, 0);
    max = Math.min(max, Math.max(0, Math.floor(product.maxOrderQuantity) - otherPacks));
  }
  return Math.max(0, max);
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);
  const [cartBump, setCartBump] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const cartRef = useRef<CartItem[]>([]);
  cartRef.current = cart;

  /* ---------- load settings, saved cart, wishlist; refresh cart against the live catalogue */
  useEffect(() => {
    let alive = true;
    fetchPublicSettings().then((s) => alive && setSettings((s as PublicStoreSettings) || null));

    const saved = readJson<CartItem[]>(STORAGE_KEYS.cart, []);
    const valid = Array.isArray(saved)
      ? saved.filter((i) => i?.product?.id && Number.isInteger(i.quantity) && i.quantity > 0)
      : [];
    setCart(valid);
    setWishlistIds(readJson<string[]>(STORAGE_KEYS.wishlist, []).filter((x) => typeof x === "string"));
    setIsHydrated(true);

    if (valid.length) {
      fetchCatalog().then((r) => {
        if (!alive || !r.ok || !Array.isArray(r.products)) return;
        const byId = new Map(r.products.map((p) => [p.id, p]));
        setCart((prev) =>
          prev
            .filter((i) => byId.has(i.product.id))
            .map((i) => ({ ...i, product: { ...byId.get(i.product.id)!, weight: sizeOf(i) } }))
        );
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {}
  }, [cart, isHydrated]);

  /* ---------- sync to a signed-in customer's record (only when this browser has signed in) */
  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (!localStorage.getItem(STORAGE_KEYS.user)) return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      const items = cart.map((i) => ({
        productId: i.product.id,
        name: i.product.name,
        slug: i.product.slug,
        selectedWeight: sizeOf(i),
        quantity: i.quantity,
        unitPrice: unitPriceOf(i.product, resolveVariant(i.product, sizeOf(i))),
      }));
      fetch("/api/customers/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [cart, isHydrated]);

  /* ---------- toasts */
  const removeToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const showToast = useCallback(
    (title: string, message: string, image?: string, type: ToastMessage["type"] = "success") => {
      const id = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, message, image, type }]);
      setTimeout(() => removeToast(id), 4000);
    },
    [removeToast]
  );

  /* ---------- cart actions */
  const addToCart = useCallback(
    (product: Product, quantity = 1, selectedWeight?: string, origin?: Origin): boolean => {
      const variant = resolveVariant(product, selectedWeight || product.weight || null);
      const size = variant?.size || selectedWeight || product.weight || "";
      const a = getAvailability(product, size || null);
      if (!a.purchasable) {
        showToast(
          a.reason === "enquiry_only" ? "Price coming soon" : "Not available",
          a.reason === "enquiry_only" ? `Ask us about ${product.name} on WhatsApp.` : `${product.name} ${size} is ${a.label.toLowerCase()}.`,
          undefined,
          "info"
        );
        return false;
      }
      const current = cartRef.current;
      const existing = current.find((i) => sameLine(i, product.id, size));
      const have = existing?.quantity || 0;
      const max = lineMaxFor(current, product, size);
      const add = Math.max(0, Math.min(Math.floor(quantity) || 1, max - have));
      if (add <= 0) {
        showToast("Limit reached", `You already have the most we can send of ${product.name} ${size}.`, undefined, "info");
        return false;
      }

      setCart((prev) => {
        const idx = prev.findIndex((i) => sameLine(i, product.id, size));
        if (idx > -1) {
          const next = [...prev];
          next[idx] = { ...next[idx], product: { ...product, weight: size }, quantity: next[idx].quantity + add };
          return next;
        }
        return [...prev, { product: { ...product, weight: size }, quantity: add, selectedWeight: size }];
      });
      setCartBump((n) => n + 1);

      if (!prefersReducedMotion()) {
        try {
          flyToCart(origin as any);
        } catch {}
      }
      try {
        trackAddToCart({ id: product.id, name: `${product.name} (${size})`, price: a.price, quantity: add } as any);
      } catch {}
      showToast(add < quantity ? `Added ${add}` : "Added to cart", `${product.name} · ${size}`);
      return true;
    },
    [showToast]
  );

  const removeFromCart = useCallback((productId: string, selectedWeight?: string) => {
    setCart((prev) => prev.filter((i) => !sameLine(i, productId, selectedWeight)));
  }, []);

  const restoreItem = useCallback((item: CartItem, index: number) => {
    setCart((prev) => {
      if (prev.some((i) => sameLine(i, item.product.id, sizeOf(item)))) return prev;
      const next = [...prev];
      next.splice(Math.min(Math.max(0, index), next.length), 0, item);
      return next;
    });
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number, selectedWeight?: string) => {
      if (quantity <= 0) {
        removeFromCart(productId, selectedWeight);
        return;
      }
      setCart((prev) =>
        prev.map((i) => {
          if (!sameLine(i, productId, selectedWeight)) return i;
          const max = lineMaxFor(prev, i.product, sizeOf(i));
          return { ...i, quantity: Math.max(1, Math.min(Math.floor(quantity), max || i.quantity)) };
        })
      );
    },
    [removeFromCart]
  );

  const clearCart = useCallback(() => setCart([]), []);

  /* ---------- wishlist */
  const toggleWishlist = useCallback(
    (product: Product) => {
      setWishlistIds((prev) => {
        const has = prev.includes(product.id);
        const next = has ? prev.filter((x) => x !== product.id) : [...prev, product.id];
        try {
          localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(next));
          window.dispatchEvent(new Event(WISHLIST_EVENT));
        } catch {}
        return next;
      });
      const has = wishlistIds.includes(product.id);
      showToast(has ? "Removed from wishlist" : "Saved to wishlist", product.name, undefined, "info");
    },
    [wishlistIds, showToast]
  );

  /* ---------- derived values */
  const productQty = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of cart) m[i.product.id] = (m[i.product.id] || 0) + i.quantity;
    return m;
  }, [cart]);

  const getItemUnitPrice = useCallback(
    (item: CartItem) => {
      const base = unitPriceOf(item.product, resolveVariant(item.product, sizeOf(item)));
      return getTieredUnitPrice(base, productQty[item.product.id] || item.quantity, item.product.priceTiers);
    },
    [productQty]
  );
  const getLineMax = useCallback((item: CartItem) => lineMaxFor(cart, item.product, sizeOf(item)), [cart]);

  const unavailableItems = useMemo(
    () => cart.filter((i) => !getAvailability(i.product, sizeOf(i) || null).purchasable),
    [cart]
  );
  const totalItems = cart.reduce((s, i) => s + i.quantity, 0);
  const subtotal = Math.round(cart.reduce((s, i) => s + getItemUnitPrice(i) * i.quantity, 0) * 100) / 100;
  const shippingInfo = calculateShipping(
    cart.map((i) => ({ quantity: i.quantity, categorySlug: i.product.categorySlug })),
    undefined,
    settings,
    subtotal
  );

  const value: CartContextType = {
    cart,
    isHydrated,
    addToCart,
    removeFromCart,
    restoreItem,
    updateQuantity,
    clearCart,
    totalItems,
    subtotal,
    getItemUnitPrice,
    getLineMax,
    unavailableItems,
    settings,
    shippingInfo,
    deliveryCharge: subtotal > 0 ? shippingInfo.fee : 0,
    freeShippingThreshold: shippingInfo.freeShippingThreshold,
    freeShippingRemaining: shippingInfo.freeShippingRemaining,
    freeShippingProgress: shippingInfo.freeShippingProgress,
    isCartOpen,
    openCart: () => setIsCartOpen(true),
    closeCart: () => setIsCartOpen(false),
    isSearchOpen,
    openSearch: () => setIsSearchOpen(true),
    closeSearch: () => setIsSearchOpen(false),
    quickViewProduct,
    openQuickView: (p: Product) => setQuickViewProduct(p),
    closeQuickView: () => setQuickViewProduct(null),
    toasts,
    removeToast,
    showToast,
    cartBump,
    wishlistIds,
    wishlistCount: wishlistIds.length,
    isWishlisted: (id: string) => wishlistIds.includes(id),
    toggleWishlist,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}
