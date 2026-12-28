"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product } from "@/types";
import { fetchPublicSettings } from "@/lib/public-settings";
import { calculateShipping, type ShippingCalculationResult, type ShippingConfig } from "@/lib/shipping";
import { tieredLineUnitPrice } from "@/lib/bulk-pricing";
import { getAvailability, MAX_QTY_PER_LINE, resolveVariant, unitPriceOf } from "@/lib/catalog";
import { flyToCart } from "@/lib/fly-to-cart";
import { trackAddToCart } from "@/lib/meta-pixel";
import { fetchCatalog, STORAGE_KEYS } from "@/components/shop/shop-api";

/**
 * Cart, wishlist and global overlay state for the storefront.
 *
 * Totals here are ESTIMATES for instant feedback. What the customer pays is always the
 * server's answer from POST /api/quote and /api/create-order (see src/lib/pricing.ts).
 */

export interface ToastMessage {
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
  showToast: (title: string, message: string, image?: string, type?: ToastMessage["type"]) => void;
  /** Re-check the cart against the live catalogue (drops removed products, lowers quantities to current stock). */
  syncWithCatalogue: () => Promise<void>;
  /** Put several packs in the cart at once (reorder). One toast; returns what was added and what could not be. */
  addMany: (lines: AddManyLine[]) => AddManyResult;
  /** Move a cart line to another pack size of the same product (keeps the quantity, merges into an existing line). */
  changeLineSize: (productId: string, fromSize: string, toSize: string) => boolean;
  /** Increments on every successful add: bind it to a `data-pulse`/key on the cart icon for a bump. */
  cartBump: number;
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => void;
}

export interface AddManyLine {
  product: Product;
  size: string;
  quantity: number;
}
export interface AddManyResult {
  added: { name: string; size: string; quantity: number; wanted: number }[];
  skipped: { name: string; size: string; reason: string }[];
}

/**
 * Three contexts so a component re-renders only for what it reads:
 *  - actions: stable callbacks (never change identity), for buttons that only add / remove / open things
 *  - state: the cart, derived totals, overlays, wishlist
 *  - toasts: only the toast host listens
 * `useCart()` returns the merged view for older callers.
 */
type CartActions = Pick<
  CartContextType,
  | "syncWithCatalogue" | "addToCart" | "removeFromCart" | "restoreItem" | "updateQuantity" | "clearCart" | "addMany" | "changeLineSize"
  | "openCart" | "closeCart" | "openSearch" | "closeSearch" | "openQuickView" | "closeQuickView" | "showToast" | "toggleWishlist"
>;
type CartState = Omit<CartContextType, keyof CartActions>;
const CartActionsContext = createContext<CartActions | undefined>(undefined);
const CartStateContext = createContext<CartState | undefined>(undefined);
const ToastContext = createContext<{ toasts: ToastMessage[]; removeToast: (id: string) => void } | undefined>(undefined);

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

/** A saved cart line is kept only if it has everything the storefront renders (id, name, slug) and a sane quantity. */
function sanitizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const i of raw as any[]) {
    const p = i?.product;
    if (!p || typeof p !== "object") continue;
    if (typeof p.id !== "string" || !p.id || typeof p.name !== "string" || !p.name || typeof p.slug !== "string" || !p.slug) continue;
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_QTY_PER_LINE) continue;
    out.push(i as CartItem);
  }
  return out;
}

function sanitizeIds(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

/** Plain-language reason a reordered pack could not be added. */
function skipReason(reason?: string): string {
  switch (reason) {
    case "out_of_stock":
      return "sold out right now";
    case "enquiry_only":
      return "price coming soon, ask us on WhatsApp";
    case "no_variant":
      return "that pack size is no longer sold";
    default:
      return "no longer available";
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
  const [cart, setCartState] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);
  const [cartBump, setCartBump] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const cartRef = useRef<CartItem[]>([]);
  const wishlistRef = useRef<string[]>([]);
  const wishlistReady = useRef(false);

  /** The one way the cart changes: the ref is updated synchronously so two rapid clicks see each other (no over-add). */
  const commit = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    const next = updater(cartRef.current);
    cartRef.current = next;
    setCartState(next);
  }, []);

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

  /** Re-checks every cart line against the live catalogue (removed products, new stock limits, fresh prices and photos). */
  const syncWithCatalogue = useCallback(async () => {
    if (!cartRef.current.length) return;
    const r = await fetchCatalog();
    if (!r.ok || !Array.isArray(r.products)) return; // catalogue unreachable: keep the saved cart as it is
    const byId = new Map(r.products.map((p) => [p.id, p]));
    const gone: string[] = [];
    let reduced = false;
    commit((prev) =>
      prev
        .filter((i) => {
          if (byId.has(i.product.id)) return true;
          gone.push(i.product.name);
          return false;
        })
        .map((i) => {
          const fresh = { ...byId.get(i.product.id)!, weight: sizeOf(i) };
          const max = lineMaxFor(prev, fresh, sizeOf(i));
          // Only clamp lines that can still be bought; unavailable ones are flagged in the cart instead.
          const quantity = max > 0 && i.quantity > max ? max : i.quantity;
          if (quantity !== i.quantity) reduced = true;
          return { ...i, product: fresh, quantity };
        })
    );
    if (gone.length) {
      showToast("Cart updated", `${gone.join(", ")} ${gone.length === 1 ? "is" : "are"} no longer available and ${gone.length === 1 ? "was" : "were"} removed.`, undefined, "info");
    } else if (reduced) {
      showToast("Cart updated", "We lowered a quantity to what is in stock now.", undefined, "info");
    }
  }, [commit, showToast]);
  const syncRef = useRef(syncWithCatalogue);
  syncRef.current = syncWithCatalogue;

  /* ---------- load settings, saved cart, wishlist; refresh cart against the live catalogue */
  useEffect(() => {
    let alive = true;
    fetchPublicSettings().then((s) => alive && setSettings((s as PublicStoreSettings) || null));

    const valid = sanitizeCart(readJson<unknown>(STORAGE_KEYS.cart, []));
    cartRef.current = valid;
    setCartState(valid);
    const wl = sanitizeIds(readJson<unknown>(STORAGE_KEYS.wishlist, []));
    wishlistRef.current = wl;
    wishlistReady.current = true;
    setWishlistIds(wl);
    setIsHydrated(true);

    if (valid.length) void syncRef.current();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      const json = JSON.stringify(cart);
      if (localStorage.getItem(STORAGE_KEYS.cart) !== json) localStorage.setItem(STORAGE_KEYS.cart, json);
    } catch {}
  }, [cart, isHydrated]);

  useEffect(() => {
    if (!wishlistReady.current) return;
    try {
      const json = JSON.stringify(wishlistIds);
      if (localStorage.getItem(STORAGE_KEYS.wishlist) !== json) localStorage.setItem(STORAGE_KEYS.wishlist, json);
    } catch {}
  }, [wishlistIds]);

  /* ---------- another tab changed the cart / wishlist: follow it, so a stale tab never overwrites newer data
     (and a cart cleared after an order in one tab does not come back from another) */
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.cart || e.key === null) {
        const next = e.key === null ? [] : sanitizeCart(readJson<unknown>(STORAGE_KEYS.cart, []));
        if (JSON.stringify(next) !== JSON.stringify(cartRef.current)) {
          cartRef.current = next;
          setCartState(next);
        }
      }
      if (e.key === STORAGE_KEYS.wishlist || e.key === null) {
        const next = e.key === null ? [] : sanitizeIds(readJson<unknown>(STORAGE_KEYS.wishlist, []));
        if (JSON.stringify(next) !== JSON.stringify(wishlistRef.current)) {
          wishlistRef.current = next;
          setWishlistIds(next);
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /* ---------- sync to a signed-in customer's record (only when this browser has signed in; the marker is just a flag) */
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
      })
        .then((r) => {
          // The session ended (expired / signed out elsewhere): forget the "signed in" flag so guests are not asked again.
          if (r.status === 401) {
            try {
              localStorage.removeItem(STORAGE_KEYS.user);
            } catch {}
          }
        })
        .catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [cart, isHydrated]);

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
        showToast("Limit reached", "Your cart has the most we can send.", undefined, "info");
        return false;
      }

      commit((prev) => {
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
    [commit, showToast]
  );

  const addMany = useCallback(
    (lines: AddManyLine[]): AddManyResult => {
      const result: AddManyResult = { added: [], skipped: [] };
      for (const l of lines) {
        const { product } = l;
        const variant = resolveVariant(product, l.size || product.weight || null);
        const size = variant?.size || l.size || product.weight || "";
        const a = getAvailability(product, size || null);
        if (!a.purchasable) {
          result.skipped.push({ name: product.name, size, reason: skipReason(a.reason) });
          continue;
        }
        const current = cartRef.current;
        const have = current.find((i) => sameLine(i, product.id, size))?.quantity || 0;
        const max = lineMaxFor(current, product, size);
        const add = Math.max(0, Math.min(Math.floor(l.quantity) || 1, max - have));
        if (add <= 0) {
          result.skipped.push({ name: product.name, size, reason: "already the most we can send" });
          continue;
        }
        commit((prev) => {
          const idx = prev.findIndex((i) => sameLine(i, product.id, size));
          if (idx > -1) {
            const next = [...prev];
            next[idx] = { ...next[idx], product: { ...product, weight: size }, quantity: next[idx].quantity + add };
            return next;
          }
          return [...prev, { product: { ...product, weight: size }, quantity: add, selectedWeight: size }];
        });
        result.added.push({ name: product.name, size, quantity: add, wanted: Math.floor(l.quantity) || 1 });
        try {
          trackAddToCart({ id: product.id, name: `${product.name} (${size})`, price: a.price, quantity: add } as any);
        } catch {}
      }
      if (result.added.length) {
        setCartBump((n) => n + 1);
        showToast("Added to cart", `${result.added.length} item${result.added.length === 1 ? "" : "s"} from your earlier order`);
      }
      return result;
    },
    [commit, showToast]
  );

  const removeFromCart = useCallback(
    (productId: string, selectedWeight?: string) => {
      commit((prev) => prev.filter((i) => !sameLine(i, productId, selectedWeight)));
    },
    [commit]
  );

  const restoreItem = useCallback(
    (item: CartItem, index: number) => {
      commit((prev) => {
        if (prev.some((i) => sameLine(i, item.product.id, sizeOf(item)))) return prev;
        const next = [...prev];
        next.splice(Math.min(Math.max(0, index), next.length), 0, item);
        return next;
      });
    },
    [commit]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number, selectedWeight?: string) => {
      if (quantity <= 0) {
        removeFromCart(productId, selectedWeight);
        return;
      }
      commit((prev) =>
        prev.map((i) => {
          if (!sameLine(i, productId, selectedWeight)) return i;
          const max = lineMaxFor(prev, i.product, sizeOf(i));
          return { ...i, quantity: Math.max(1, Math.min(Math.floor(quantity), max || i.quantity)) };
        })
      );
    },
    [commit, removeFromCart]
  );

  const changeLineSize = useCallback(
    (productId: string, fromSize: string, toSize: string): boolean => {
      const line = cartRef.current.find((i) => sameLine(i, productId, fromSize));
      if (!line || fromSize === toSize) return false;
      const a = getAvailability(line.product, toSize);
      if (!a.purchasable) {
        showToast("Not available", `${line.product.name} ${toSize} is ${a.label.toLowerCase()}.`, undefined, "info");
        return false;
      }
      const without = cartRef.current.filter((i) => !sameLine(i, productId, fromSize));
      const have = without.find((i) => sameLine(i, productId, toSize))?.quantity || 0;
      const max = lineMaxFor(without, line.product, toSize);
      const qty = Math.min(line.quantity + have, max);
      if (qty <= 0) return false;
      commit((prev) => {
        const rest = prev.filter((i) => !sameLine(i, productId, fromSize));
        const idx = rest.findIndex((i) => sameLine(i, productId, toSize));
        if (idx > -1) {
          const next = [...rest];
          next[idx] = { ...next[idx], quantity: qty };
          return next;
        }
        const at = prev.findIndex((i) => sameLine(i, productId, fromSize));
        const next = [...rest];
        next.splice(Math.min(at, next.length), 0, { product: { ...line.product, weight: toSize }, quantity: qty, selectedWeight: toSize });
        return next;
      });
      showToast("Pack changed", `${line.product.name} · ${toSize}`);
      return true;
    },
    [commit, showToast]
  );

  const clearCart = useCallback(() => commit(() => []), [commit]);

  /* ---------- wishlist (pure state update; saving happens in the effect above) */
  const toggleWishlist = useCallback(
    (product: Product) => {
      const has = wishlistRef.current.includes(product.id);
      const next = has ? wishlistRef.current.filter((x) => x !== product.id) : [...wishlistRef.current, product.id];
      wishlistRef.current = next;
      setWishlistIds(next);
      showToast(has ? "Removed from wishlist" : "Saved to wishlist", product.name, undefined, "info");
    },
    [showToast]
  );
  const isWishlisted = useCallback((id: string) => wishlistIds.includes(id), [wishlistIds]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);
  const openQuickView = useCallback((p: Product) => setQuickViewProduct(p), []);
  const closeQuickView = useCallback(() => setQuickViewProduct(null), []);

  /* ---------- derived values */
  const productQty = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of cart) m[i.product.id] = (m[i.product.id] || 0) + i.quantity;
    return m;
  }, [cart]);
  const packQty = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of cart) m[`${i.product.id}::${sizeOf(i)}`] = (m[`${i.product.id}::${sizeOf(i)}`] || 0) + i.quantity;
    return m;
  }, [cart]);

  /** Same tier rules as the server (shared helper), so line prices add up to the quoted subtotal. */
  const getItemUnitPrice = useCallback(
    (item: CartItem) => {
      const size = sizeOf(item);
      const base = unitPriceOf(item.product, resolveVariant(item.product, size));
      return tieredLineUnitPrice(
        item.product,
        size,
        base,
        packQty[`${item.product.id}::${size}`] || item.quantity,
        productQty[item.product.id] || item.quantity
      );
    },
    [productQty, packQty]
  );
  const getLineMax = useCallback((item: CartItem) => lineMaxFor(cart, item.product, sizeOf(item)), [cart]);

  const unavailableItems = useMemo(
    () => cart.filter((i) => !getAvailability(i.product, sizeOf(i) || null).purchasable),
    [cart]
  );
  const totalItems = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);
  const subtotal = useMemo(
    () => Math.round(
        cart
          // lines that cannot be bought are flagged in the cart and are not part of what the shopper pays
          .filter((i) => getAvailability(i.product, sizeOf(i) || null).purchasable)
          .reduce((s, i) => s + getItemUnitPrice(i) * i.quantity, 0) * 100
      ) / 100,
    [cart, getItemUnitPrice]
  );
  const shippingInfo = useMemo(
    () =>
      calculateShipping(
        cart.map((i) => ({ quantity: i.quantity, categorySlug: i.product.categorySlug })),
        undefined,
        settings,
        subtotal
      ),
    [cart, settings, subtotal]
  );

  const actions = useMemo<CartActions>(
    () => ({
      syncWithCatalogue,
      addToCart,
      addMany,
      removeFromCart,
      restoreItem,
      updateQuantity,
      changeLineSize,
      clearCart,
      openCart,
      closeCart,
      openSearch,
      closeSearch,
      openQuickView,
      closeQuickView,
      showToast,
      toggleWishlist,
    }),
    [syncWithCatalogue, addToCart, addMany, removeFromCart, restoreItem, updateQuantity, changeLineSize, clearCart, openCart, closeCart, openSearch, closeSearch, openQuickView, closeQuickView, showToast, toggleWishlist]
  );

  const state = useMemo<CartState>(
    () => ({
      cart,
      isHydrated,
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
      isSearchOpen,
      quickViewProduct,
      cartBump,
      wishlistIds,
      wishlistCount: wishlistIds.length,
      isWishlisted,
    }),
    [cart, isHydrated, totalItems, subtotal, getItemUnitPrice, getLineMax, unavailableItems, settings, shippingInfo, isCartOpen, isSearchOpen, quickViewProduct, cartBump, wishlistIds, isWishlisted]
  );

  const toastValue = useMemo(() => ({ toasts, removeToast }), [toasts, removeToast]);

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>
        <ToastContext.Provider value={toastValue}>{children}</ToastContext.Provider>
      </CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
};

/** Stable cart actions only. Use this in components that just add / open / toast: they do not re-render on cart changes. */
export function useCartActions(): CartActions {
  const c = useContext(CartActionsContext);
  if (!c) throw new Error("useCartActions must be used within a CartProvider");
  return c;
}

/** Cart state and derived totals (no actions). */
export function useCartState(): CartState {
  const c = useContext(CartStateContext);
  if (!c) throw new Error("useCartState must be used within a CartProvider");
  return c;
}

/** Toasts for the toast host. */
export function useToasts() {
  const c = useContext(ToastContext);
  if (!c) throw new Error("useToasts must be used within a CartProvider");
  return c;
}

/** Everything (state + actions) for components that need both. */
export function useCart(): CartContextType {
  const actions = useCartActions();
  const state = useCartState();
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}
