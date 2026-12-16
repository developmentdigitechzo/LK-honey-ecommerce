"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { fetchPublicSettings } from "@/lib/public-settings";
import { Product, CartItem } from "@/types";
import { flyToCart } from "@/lib/fly-to-cart";
import {
  calculateShipping,
  DEFAULT_SHIPPING_RATES,
  ShippingCalculationResult,
  ShippingLineInput,
  ShippingRateConfig,
} from "@/lib/shipping";
import { getProductEffectiveUnitPrice } from "@/lib/bulk-pricing";
import { trackAddToCart } from "@/lib/meta-pixel";

interface ToastMessage {
  id: string;
  title: string;
  message: string;
  image?: string;
  type?: "success" | "info" | "error";
}

export interface ShippingTierSettings {
  tier1MaxAmount: number;
  tier1DeliveryFee: number;
  tier2MaxAmount: number;
  tier2DeliveryFee: number;
  freeShippingMinAmount: number;
  tier3DeliveryFee: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    selectedWeight?: string,
    eventOrElement?: React.MouseEvent | MouseEvent | HTMLElement | null
  ) => void;
  removeFromCart: (productId: string, selectedWeight?: string) => void;
  updateQuantity: (productId: string, quantity: number, selectedWeight?: string) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  getItemUnitPrice: (item: CartItem) => number;
  shippingSettings: ShippingTierSettings;
  shippingRates: Required<ShippingRateConfig>;
  shippingState: string;
  setShippingState: (state: string) => void;
  shippingInfo: ShippingCalculationResult;
  deliveryCharge: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  freeShippingProgress: number;
  calculateDelivery: (amount: number, itemCount?: number, state?: string) => number;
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
  showToast: (title: string, message: string, image?: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const [shippingState, setShippingState] = useState<string>("Tamil Nadu");
  const [shippingRates, setShippingRates] = useState<Required<ShippingRateConfig>>(DEFAULT_SHIPPING_RATES);
  const [shippingSettings, setShippingSettings] = useState<ShippingTierSettings>({
    tier1MaxAmount: 499,
    tier1DeliveryFee: 40,
    tier2MaxAmount: 998,
    tier2DeliveryFee: 25,
    freeShippingMinAmount: 999,
    tier3DeliveryFee: 0,
  });

  // Fetch shipping settings from API
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settings = await fetchPublicSettings();
        if (settings) {
          setShippingSettings({
            tier1MaxAmount: Number(settings.tier1MaxAmount ?? 499),
            tier1DeliveryFee: Number(settings.tier1DeliveryFee ?? 40),
            tier2MaxAmount: Number(settings.tier2MaxAmount ?? 998),
            tier2DeliveryFee: Number(settings.tier2DeliveryFee ?? 25),
            freeShippingMinAmount: Number(settings.freeShippingMinAmount ?? 999),
            tier3DeliveryFee: Number(settings.tier3DeliveryFee ?? 0) || 0,
          });
          setShippingRates({
            tnTier1MaxHijabs: Math.max(1, Math.floor(Number(settings.tnTier1MaxHijabs ?? DEFAULT_SHIPPING_RATES.tnTier1MaxHijabs))),
            tnTier1Fee: Math.max(0, Number(settings.tnTier1Fee ?? settings.tnUpTo4Fee ?? DEFAULT_SHIPPING_RATES.tnTier1Fee)),
            tnTier2MaxHijabs: Math.max(2, Math.floor(Number(settings.tnTier2MaxHijabs ?? DEFAULT_SHIPPING_RATES.tnTier2MaxHijabs))),
            tnTier2Fee: Math.max(0, Number(settings.tnTier2Fee ?? settings.tnAbove4Fee ?? DEFAULT_SHIPPING_RATES.tnTier2Fee)),
            tnTier3Fee: Math.max(0, Number(settings.tnTier3Fee ?? DEFAULT_SHIPPING_RATES.tnTier3Fee)),
            tnUpTo4Fee: Math.max(0, Number(settings.tnUpTo4Fee ?? DEFAULT_SHIPPING_RATES.tnUpTo4Fee)),
            tnAbove4Fee: Math.max(0, Number(settings.tnAbove4Fee ?? DEFAULT_SHIPPING_RATES.tnAbove4Fee)),
            tnDeliveryDays: settings.tnDeliveryDays || DEFAULT_SHIPPING_RATES.tnDeliveryDays,
            otherTier1MaxHijabs: Math.max(1, Math.floor(Number(settings.otherTier1MaxHijabs ?? DEFAULT_SHIPPING_RATES.otherTier1MaxHijabs))),
            otherTier1Fee: Math.max(0, Number(settings.otherTier1Fee ?? settings.otherStatesFee ?? DEFAULT_SHIPPING_RATES.otherTier1Fee)),
            otherTier2MaxHijabs: Math.max(2, Math.floor(Number(settings.otherTier2MaxHijabs ?? DEFAULT_SHIPPING_RATES.otherTier2MaxHijabs))),
            otherTier2Fee: Math.max(0, Number(settings.otherTier2Fee ?? DEFAULT_SHIPPING_RATES.otherTier2Fee)),
            otherTier3Fee: Math.max(0, Number(settings.otherTier3Fee ?? DEFAULT_SHIPPING_RATES.otherTier3Fee)),
            otherStatesFee: Math.max(0, Number(settings.otherStatesFee ?? DEFAULT_SHIPPING_RATES.otherStatesFee)),
            otherStatesCourier: settings.otherStatesCourier || DEFAULT_SHIPPING_RATES.otherStatesCourier,
            otherStatesDeliveryDays: settings.otherStatesDeliveryDays || DEFAULT_SHIPPING_RATES.otherStatesDeliveryDays,
            freeShippingMinHijabs: Math.max(1, Math.floor(Number(settings.freeShippingMinHijabs ?? DEFAULT_SHIPPING_RATES.freeShippingMinHijabs))),
            handbagWeightUnits: Math.max(1, Math.floor(Number(settings.handbagWeightUnits ?? DEFAULT_SHIPPING_RATES.handbagWeightUnits))),
            promoFreeShippingEnabled: Boolean(settings.promoFreeShippingEnabled),
            promoFreeShippingMinAmount: Math.max(0, Number(settings.promoFreeShippingMinAmount ?? DEFAULT_SHIPPING_RATES.promoFreeShippingMinAmount)),
            promoFreeShippingEndDate: settings.promoFreeShippingEndDate || "",
            promoFreeShippingBannerEnabled: settings.promoFreeShippingBannerEnabled ?? true,
            promoFreeShippingBannerText: settings.promoFreeShippingBannerText ?? DEFAULT_SHIPPING_RATES.promoFreeShippingBannerText,
          });
        }
      } catch {}
    };
    fetchSettings();
  }, []);

  // Load from local storage
  useEffect(() => {
    setIsMounted(true);
    try {
      const saved = localStorage.getItem("zuhi_cart");
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch {
      // LocalStorage unavailable
    }
  }, []);

  // Save to local storage
  useEffect(() => {
    if (isMounted) {
      try {
        localStorage.setItem("zuhi_cart", JSON.stringify(cart));
      } catch {
        // ignore
      }
    }
  }, [cart, isMounted]);

  // Sync live cart to signed-in customer's DB record (debounced)
  useEffect(() => {
    if (!isMounted) return;
    const timer = setTimeout(() => {
      const productQtyMap: Record<string, number> = {};
      for (const item of cart) {
        productQtyMap[item.product.id] = (productQtyMap[item.product.id] || 0) + item.quantity;
      }
      const payload = cart.map((item) => {
        const totalProductQty = productQtyMap[item.product.id] || item.quantity;
        const unitPrice =
          getProductEffectiveUnitPrice(
            item.product,
            totalProductQty,
            item.product.price
          ) || Number(item.product.price) || 0;
        return {
          productId: item.product.id,
          name: item.product.name,
          slug: item.product.slug,
          image: item.product.image,
          selectedWeight: item.selectedWeight || item.product.weight || "Standard",
          quantity: item.quantity,
          unitPrice,
        };
      });
      fetch("/api/customers/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [cart, isMounted]);

  const showToast = (title: string, message: string, image?: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, title, message, image, type: "success" }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToCart = (
    product: Product,
    quantity = 1,
    selectedWeight?: string,
    eventOrElement?: React.MouseEvent | MouseEvent | HTMLElement | null
  ) => {
    const itemWeight = selectedWeight || product.weight || "Standard";
    const matchedVariant = product.variants?.find((v) => v.size === itemWeight);
    const effectiveStock =
      typeof matchedVariant?.stock === "number" ? matchedVariant.stock : product.stock;

    // Check if product or selected shade is out of stock
    const isOutOfStock =
      product.inStock === false ||
      (effectiveStock !== undefined && effectiveStock !== null && effectiveStock <= 0);

    if (isOutOfStock) {
      showToast("Out of Stock", `${product.name} (${itemWeight}) is currently out of stock.`, product.image);
      return;
    }

    const existingShadeQty = cart
      .filter(
        (item) =>
          item.product.id === product.id &&
          (item.selectedWeight || item.product.weight || "Standard") === itemWeight
      )
      .reduce((sum, item) => sum + item.quantity, 0);

    if (
      effectiveStock !== undefined &&
      effectiveStock !== null &&
      existingShadeQty + quantity > effectiveStock
    ) {
      showToast(
        "Stock Limit Reached",
        `Only ${effectiveStock} left for ${product.name} (${itemWeight}).`,
        product.image
      );
      return;
    }

    const variantMaxLimit =
      matchedVariant?.maxOrderQuantity && matchedVariant.maxOrderQuantity > 0
        ? Math.floor(matchedVariant.maxOrderQuantity)
        : null;
    const productMaxLimit =
      product.maxOrderQuantity && product.maxOrderQuantity > 0
        ? Math.floor(product.maxOrderQuantity)
        : null;
    const maxLimit = variantMaxLimit ?? productMaxLimit;
    const currentQtyForLimit =
      variantMaxLimit !== null
        ? existingShadeQty
        : cart
            .filter((item) => item.product.id === product.id)
            .reduce((sum, item) => sum + item.quantity, 0);

    if (maxLimit !== null && currentQtyForLimit >= maxLimit) {
      showToast(
        "Purchase Limit Reached",
        variantMaxLimit !== null
          ? `Maximum ${maxLimit} ${maxLimit === 1 ? "unit" : "units"} per order for ${product.name} (${itemWeight}).`
          : `Maximum ${maxLimit} ${maxLimit === 1 ? "unit" : "units"} per order for ${product.name}.`,
        product.image
      );
      return;
    }

    const qtyToAdd =
      maxLimit !== null ? Math.min(quantity, maxLimit - currentQtyForLimit) : quantity;

    // 1. Trigger realistic parabolic "Fly to Cart" animation
    try {
      const activeEv =
        eventOrElement ||
        (typeof window !== "undefined" ? (window.event as any) : undefined);
      flyToCart(activeEv, product.image);
    } catch {
      // safe fallback
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          (item.selectedWeight || item.product.weight || "Standard") === itemWeight
      );
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          product: {
            ...updated[existingIndex].product,
            maxOrderQuantity: product.maxOrderQuantity,
            priceTiers: product.priceTiers,
          },
          quantity: updated[existingIndex].quantity + qtyToAdd,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            product: { ...product, weight: itemWeight },
            quantity: qtyToAdd,
            selectedWeight: itemWeight,
          },
        ];
      }
    });

    // Meta Pixel + Conversions API: only after every stock / limit check above has passed
    if (qtyToAdd > 0) {
      trackAddToCart({
        id: product.id,
        name: `${product.name} (${itemWeight})`,
        price: Number(matchedVariant?.price ?? product.price) || 0,
        quantity: qtyToAdd,
        shade: itemWeight,
      });
    }

    if (maxLimit !== null && qtyToAdd < quantity) {
      showToast(
        "Purchase Limit Applied",
        `Added ${qtyToAdd} (max ${maxLimit} per order for ${product.name}).`,
        product.image
      );
    } else {
      showToast("Added to Cart", `${product.name} (${itemWeight})`, product.image);
    }
  };

  const removeFromCart = (productId: string, selectedWeight?: string) => {
    setCart((prev) =>
      prev.filter((item) => {
        if (item.product.id !== productId) return true;
        if (selectedWeight) {
          const w = item.selectedWeight || item.product.weight || "Standard";
          return w !== selectedWeight;
        }
        return false;
      })
    );
  };

  const updateQuantity = (productId: string, quantity: number, selectedWeight?: string) => {
    if (quantity <= 0) {
      removeFromCart(productId, selectedWeight);
      return;
    }

    const targetItem = cart.find((item) => {
      const w = item.selectedWeight || item.product.weight || "Standard";
      return item.product.id === productId && (!selectedWeight || w === selectedWeight);
    });

    let nextQty = quantity;
    const targetWeight = targetItem
      ? targetItem.selectedWeight || targetItem.product.weight || "Standard"
      : "";
    const matchedVar = targetItem?.product.variants?.find((v) => v.size === targetWeight);
    const variantMaxLimit =
      matchedVar?.maxOrderQuantity && matchedVar.maxOrderQuantity > 0
        ? Math.floor(matchedVar.maxOrderQuantity)
        : null;
    const productMaxLimit =
      targetItem?.product.maxOrderQuantity && targetItem.product.maxOrderQuantity > 0
        ? Math.floor(targetItem.product.maxOrderQuantity)
        : null;
    const maxLimit = variantMaxLimit ?? productMaxLimit;

    if (maxLimit !== null && targetItem) {
      const otherVariantsQty =
        variantMaxLimit !== null
          ? 0
          : cart
              .filter((item) => {
                if (item.product.id !== productId) return false;
                const w = item.selectedWeight || item.product.weight || "Standard";
                return selectedWeight ? w !== targetWeight : false;
              })
              .reduce((sum, item) => sum + item.quantity, 0);

      const allowedForLine = Math.max(0, maxLimit - otherVariantsQty);
      if (nextQty > allowedForLine) {
        nextQty = allowedForLine;
        showToast(
          "Purchase Limit Reached",
          variantMaxLimit !== null
            ? `Maximum ${maxLimit} ${maxLimit === 1 ? "unit" : "units"} per order for ${targetItem.product.name} (${targetWeight}).`
            : `Maximum ${maxLimit} ${maxLimit === 1 ? "unit" : "units"} per order for ${targetItem.product.name}.`,
          targetItem.product.image
        );
        if (nextQty <= 0) return;
      }
    }

    setCart((prev) =>
      prev.map((item) => {
        const matchesProduct = item.product.id === productId;
        const w = item.selectedWeight || item.product.weight || "Standard";
        const matchesWeight = !selectedWeight || w === selectedWeight;
        if (matchesProduct && matchesWeight) {
          return { ...item, quantity: nextQty };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const productQtyMap: Record<string, number> = {};
  for (const item of cart) {
    productQtyMap[item.product.id] = (productQtyMap[item.product.id] || 0) + item.quantity;
  }

  const getItemUnitPrice = (item: CartItem): number => {
    const totalProductQty = productQtyMap[item.product.id] || item.quantity;
    return getProductEffectiveUnitPrice(item.product, totalProductQty, item.product.price);
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + getItemUnitPrice(item) * item.quantity, 0);

  const shippingLines: ShippingLineInput[] = cart.map((item) => ({
    quantity: item.quantity,
    categorySlug: item.product.categorySlug,
    category: item.product.category,
    name: item.product.name,
  }));

  const shippingInfo = calculateShipping(shippingLines, shippingState, shippingRates, subtotal);

  const calculateDelivery = (amount: number, itemCount?: number, stateOverride?: string): number => {
    if (amount <= 0) return 0;
    const effectiveState = stateOverride !== undefined ? stateOverride : shippingState;
    if (cart.length > 0) {
      return calculateShipping(shippingLines, effectiveState, shippingRates, amount).fee;
    }
    const count = itemCount !== undefined ? itemCount : totalItems;
    return calculateShipping([{ quantity: count }], effectiveState, shippingRates, amount).fee;
  };

  const deliveryCharge = subtotal <= 0 ? 0 : shippingInfo.fee;
  const freeShippingThreshold = shippingInfo.freeShippingThreshold;
  const freeShippingRemaining = shippingInfo.freeShippingRemaining;
  const freeShippingProgress = shippingInfo.freeShippingProgress;

  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);

  const openSearch = () => setIsSearchOpen(true);
  const closeSearch = () => setIsSearchOpen(false);

  const openQuickView = (product: Product) => setQuickViewProduct(product);
  const closeQuickView = () => setQuickViewProduct(null);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        subtotal,
        getItemUnitPrice,
        shippingSettings,
        shippingRates,
        shippingState,
        setShippingState,
        shippingInfo,
        deliveryCharge,
        freeShippingThreshold,
        freeShippingRemaining,
        freeShippingProgress,
        calculateDelivery,
        isCartOpen,
        openCart,
        closeCart,
        isSearchOpen,
        openSearch,
        closeSearch,
        quickViewProduct,
        openQuickView,
        closeQuickView,
        toasts,
        removeToast,
        showToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
