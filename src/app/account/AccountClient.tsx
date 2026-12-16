"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Package,
  ShoppingBag,
  Heart,
  LogOut,
  Clock,
  Truck,
  CheckCircle2,
  ChevronRight,
  ArrowRight,
  Minus,
  Plus,
  Trash2,
  Loader2,
  Mail,
  Phone,
  Calendar,
  Sparkles,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Printer,
  X,
  Tag,
  IndianRupee,
  Store,
  Edit3,
  Save,
  Check,
  Star,
  Receipt,
  RotateCcw,
  Copy,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { PetalsCard } from "@/components/zuhi/PetalsCard";
import { Order, Product } from "@/types";
import { getCourierTrackingUrl, resolveOrderCourier } from "@/lib/shipping";

const STATUS_BADGE_COLORS: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  Processing: { bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200", dot: "bg-amber-500" },
  Shipped: { bg: "bg-blue-50", text: "text-blue-800", border: "border-blue-200", dot: "bg-blue-500" },
  Delivered: { bg: "bg-emerald-50", text: "text-emerald-800", border: "border-emerald-200", dot: "bg-emerald-500" },
  Cancelled: { bg: "bg-red-50", text: "text-red-800", border: "border-red-200", dot: "bg-red-500" },
};

export const AccountClient: React.FC = () => {
  const router = useRouter();
  const { cart, updateQuantity, removeFromCart, subtotal, addToCart, calculateDelivery, freeShippingThreshold } = useCart();

  // Active Tab: 'history' | 'cart' | 'wishlist' | 'profile'
  const [activeTab, setActiveTab] = useState<"history" | "cart" | "wishlist" | "profile">("history");

  // User state
  const [user, setUser] = useState<{
    id?: string;
    name: string;
    email: string;
    phone?: string;
    joined?: string;
    address?: string;
  } | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  // Orders history
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Wishlist
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [loadingWishlist, setLoadingWishlist] = useState(false);

  // Recommended products (to show when empty or to browse)
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [loadingRecommended, setLoadingRecommended] = useState(false);

  // Selected Order for Invoice Modal
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [copiedTrackingOrderId, setCopiedTrackingOrderId] = useState<string | null>(null);

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState("");

  /* ── 1. Load User Session ── */
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("zuhi_user");
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        setProfileForm({
          name: parsed.name || "",
          phone: parsed.phone || "",
          address: parsed.address || "",
        });
      } else {
        router.push("/login");
      }
    } catch {
      router.push("/login");
    } finally {
      setLoadingUser(false);
    }
  }, [router]);

  /* ── 2. Load User Orders History ── */
  useEffect(() => {
    if (!user?.email && !user?.phone) return;

    setLoadingOrders(true);
    // Server returns only the signed-in customer's own orders
    fetch("/api/orders?mine=1")
      .then((res) => {
        if (res.status === 401) {
          // Session expired: forget the stale browser-side login
          try {
            localStorage.removeItem("zuhi_user");
          } catch {}
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.success && Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      })
      .catch((err) => console.error("Failed to load orders history:", err))
      .finally(() => setLoadingOrders(false));
  }, [user]);

  /* ── 3. Load Wishlist Products ── */
  const loadWishlist = () => {
    try {
      const savedWishlist = localStorage.getItem("zuhi_wishlist");
      const ids: string[] = savedWishlist ? JSON.parse(savedWishlist) : [];

      if (ids.length === 0) {
        setWishlistProducts([]);
        return;
      }

      setLoadingWishlist(true);
      fetch("/api/products")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.products)) {
            const filtered = data.products.filter((p: Product) => ids.includes(p.id));
            setWishlistProducts(filtered);
          }
        })
        .catch((err) => console.error("Failed to load wishlist:", err))
        .finally(() => setLoadingWishlist(false));
    } catch {
      setWishlistProducts([]);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, []);

  /* ── 4. Load Recommended Products ── */
  useEffect(() => {
    setLoadingRecommended(true);
    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.products)) {
          const published = data.products.filter((p: Product) => p.status !== "Draft");
          setRecommendedProducts(published.slice(0, 4));
        }
      })
      .catch((err) => console.error("Failed to load recommended products:", err))
      .finally(() => setLoadingRecommended(false));
  }, []);

  const handleRemoveWishlist = (productId: string) => {
    try {
      const savedWishlist = localStorage.getItem("zuhi_wishlist");
      let ids: string[] = savedWishlist ? JSON.parse(savedWishlist) : [];
      ids = ids.filter((id) => id !== productId);
      localStorage.setItem("zuhi_wishlist", JSON.stringify(ids));
      setWishlistProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch {
      // LocalStorage error
    }
  };

  const handleMoveAllWishlistToCart = () => {
    wishlistProducts.forEach((p) => {
      addToCart(p);
    });
    localStorage.setItem("zuhi_wishlist", JSON.stringify([]));
    setWishlistProducts([]);
    setActiveTab("cart");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (profileForm.phone && profileForm.phone.replace(/\D/g, "").length !== 10) {
      alert("Mobile number must be exactly 10 digits.");
      setSavingProfile(false);
      return;
    }

    setSavingProfile(true);
    setProfileSuccessMsg("");

    try {
      const updatedUser = {
        ...user,
        name: profileForm.name.trim() || user.name,
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
      };

      // 1. Update localStorage
      localStorage.setItem("zuhi_user", JSON.stringify(updatedUser));
      setUser(updatedUser);

      // 2. Sync to Backend CRM if ID exists
      if (user.id) {
        await fetch("/api/customers", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: user.id,
            name: updatedUser.name,
            phone: updatedUser.phone,
            address: updatedUser.address,
          }),
        });
      }

      setProfileSuccessMsg("Profile and delivery address updated successfully!");
      setTimeout(() => setProfileSuccessMsg(""), 4000);
    } catch (err) {
      console.error("Failed to update profile:", err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    fetch("/api/customers/logout", { method: "POST" }).catch(() => {});
    try {
      localStorage.removeItem("zuhi_user");
    } catch {}
    router.push("/login");
  };

  if (loadingUser) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-9 h-9 animate-spin text-[#7b2d8e]" />
        <span className="text-sm font-medium text-stone-500">Loading your account...</span>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Cart calculations
  const totalCartQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryCharge = cart.length > 0 ? (calculateDelivery ? calculateDelivery(subtotal, totalCartQty) : (totalCartQty >= 10 ? 0 : 40)) : 0;
  const discount = cart.length > 0 ? 50 : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - discount);
  const freeShippingAway = Math.max(0, 10 - totalCartQty);
  const totalSpent = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  return (
    <div className="w-full bg-[#fcfaf7] min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

        {/* ═══════════════════════════════════════════
            1. USER HERO PROFILE HEADER
           ═══════════════════════════════════════════ */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#260b2d] via-[#7b2d8e] to-[#3f114b] text-white p-6 sm:p-10 shadow-[0_12px_40px_rgba(123,45,142,0.18)]">
          {/* Subtle Organic Background Glow Elements */}
          <div className="absolute top-0 right-0 -mt-16 -mr-16 w-80 h-80 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-20 w-72 h-72 rounded-full bg-lime-400/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            {/* Avatar & User Details */}
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="relative">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white/10 backdrop-blur-md border-2 border-white/30 flex items-center justify-center font-serif text-3xl sm:text-4xl font-extrabold text-white shadow-xl shadow-black/20">
                  {user.name ? user.name[0].toUpperCase() : "U"}
                </div>
                <div className="absolute -bottom-1 -right-1 bg-amber-400 text-stone-900 rounded-full p-1 shadow-md border-2 border-[#7b2d8e]" title="Zuhi Queen">
                  <Sparkles className="w-3.5 h-3.5 fill-stone-900" />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-950/60 text-emerald-200 border border-emerald-400/30 px-3 py-0.5 rounded-full backdrop-blur-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Zuhi Modest Queen
                  </span>
                  <span className="text-[11px] font-medium bg-white/10 text-white/90 px-2.5 py-0.5 rounded-full">
                    Customer Account
                  </span>
                </div>

                <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight mt-1.5 text-white">
                  Welcome back, {user.name}!
                </h1>

                <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs sm:text-sm text-emerald-100/80 mt-2">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-300" /> {user.email}
                  </span>
                  {user.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-emerald-300" /> +91 {user.phone}
                    </span>
                  )}
                  {user.joined && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-300" /> Member since {user.joined}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto pt-2 lg:pt-0">
              <Link
                href="/shop"
                className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#7b2d8e] font-bold text-xs sm:text-sm hover:bg-emerald-50 transition shadow-lg shadow-black/10 hover:scale-[1.02] active:scale-[0.98]"
              >
                <Store className="w-4 h-4" /> Browse the Boutique
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-red-500/80 hover:text-white text-white/90 border border-white/20 text-xs sm:text-sm font-semibold transition backdrop-blur-sm cursor-pointer"
                title="Sign out of account"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          </div>

          {/* ═══════════════════════════════════════════
              Quick Metrics Bar Inside Header
             ═══════════════════════════════════════════ */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-8 pt-6 border-t border-white/15">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 text-emerald-200 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-200 uppercase tracking-wider font-medium">Past Orders</p>
                <p className="text-xl sm:text-2xl font-bold font-serif text-white">{orders.length}</p>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 text-emerald-200 flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-200 uppercase tracking-wider font-medium">Total Spent</p>
                <p className="text-xl sm:text-2xl font-bold font-serif text-white">₹{totalSpent.toLocaleString("en-IN")}</p>
              </div>
            </div>

            <div
              onClick={() => setActiveTab("cart")}
              className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/10 flex items-center gap-3 cursor-pointer hover:bg-white/20 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 text-emerald-200 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-200 uppercase tracking-wider font-medium">In Cart</p>
                <p className="text-xl sm:text-2xl font-bold font-serif text-white">{cart.length} item{cart.length !== 1 ? "s" : ""}</p>
              </div>
            </div>

            <div
              onClick={() => {
                setActiveTab("wishlist");
                loadWishlist();
              }}
              className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/10 flex items-center gap-3 cursor-pointer hover:bg-white/20 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 text-emerald-200 flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-200 uppercase tracking-wider font-medium">Wishlist</p>
                <p className="text-xl sm:text-2xl font-bold font-serif text-white">{wishlistProducts.length} saved</p>
              </div>
            </div>
          </div>
        </div>

        <PetalsCard />

        {/* ═══════════════════════════════════════════
            2. MODERN SEGMENTED TABS
           ═══════════════════════════════════════════ */}
        <div className="bg-white p-1.5 sm:p-2 rounded-2xl border border-stone-200/90 shadow-xs flex flex-wrap sm:flex-nowrap gap-1">
          <button
            onClick={() => setActiveTab("history")}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "history"
                ? "bg-[#7b2d8e] text-white shadow-md shadow-[#7b2d8e]/20 scale-[1.01]"
                : "text-stone-600 hover:text-[#7b2d8e] hover:bg-emerald-50/50"
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Order History</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === "history" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
              }`}
            >
              {orders.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("cart")}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "cart"
                ? "bg-[#7b2d8e] text-white shadow-md shadow-[#7b2d8e]/20 scale-[1.01]"
                : "text-stone-600 hover:text-[#7b2d8e] hover:bg-emerald-50/50"
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>My Cart</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === "cart" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
              }`}
            >
              {cart.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("wishlist");
              loadWishlist();
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "wishlist"
                ? "bg-[#7b2d8e] text-white shadow-md shadow-[#7b2d8e]/20 scale-[1.01]"
                : "text-stone-600 hover:text-[#7b2d8e] hover:bg-emerald-50/50"
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>Wishlist</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold ${
                activeTab === "wishlist" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
              }`}
            >
              {wishlistProducts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("profile")}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "profile"
                ? "bg-[#7b2d8e] text-white shadow-md shadow-[#7b2d8e]/20 scale-[1.01]"
                : "text-stone-600 hover:text-[#7b2d8e] hover:bg-emerald-50/50"
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>Profile & Delivery Address</span>
          </button>
        </div>

        {/* ═══════════════════════════════════════════
            3. TAB 1: ORDER HISTORY
           ═══════════════════════════════════════════ */}
        {activeTab === "history" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-[#2d1238] font-serif">Past Orders & Invoices</h2>
                <p className="text-xs sm:text-sm text-stone-500">
                  Track live shipments, download tax receipts, and easily reorder your favourite items.
                </p>
              </div>
              {orders.length > 0 && (
                <span className="text-xs bg-emerald-50 border border-emerald-200 text-[#7b2d8e] font-semibold px-3 py-1 rounded-full self-start sm:self-auto">
                  {orders.length} Completed / In-Transit Orders
                </span>
              )}
            </div>

            {loadingOrders ? (
              <div className="p-16 text-center text-stone-400 bg-white rounded-3xl border border-stone-200 shadow-xs">
                <Loader2 className="w-8 h-8 animate-spin text-[#7b2d8e] mx-auto mb-3" />
                <span className="text-sm font-medium text-stone-600">Loading your order history...</span>
              </div>
            ) : orders.length === 0 ? (
              <div className="space-y-8">
                {/* Clean Empty State Card */}
                <div className="bg-white rounded-3xl p-8 sm:p-14 border border-stone-200/90 text-center space-y-4 shadow-xs">
                  <div className="w-20 h-20 rounded-3xl bg-emerald-50 text-[#7b2d8e] border border-emerald-200/60 flex items-center justify-center mx-auto shadow-inner">
                    <Package className="w-10 h-10 stroke-[1.5]" />
                  </div>
                  <div className="max-w-md mx-auto space-y-1.5">
                    <h3 className="font-serif text-2xl font-bold text-[#2d1238]">
                      Your wardrobe is waiting for a new drape!
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                      You haven&apos;t placed any orders yet. Discover breathable modal, flowy chiffon and festive satin hijabs!
                    </p>
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/shop"
                      className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-bold transition shadow-lg shadow-[#7b2d8e]/25 hover:scale-105 active:scale-95"
                    >
                      <ShoppingBag className="w-4 h-4" /> Start Shopping
                    </Link>
                  </div>
                </div>

                {/* Recommended Products for New Users */}
                {recommendedProducts.length > 0 && (
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#7b2d8e] bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          Handpicked For You
                        </span>
                        <h4 className="font-serif text-lg sm:text-xl font-bold text-[#2d1238] mt-1">
                          Popular Zuhi Bestsellers
                        </h4>
                      </div>
                      <Link
                        href="/shop"
                        className="text-xs font-bold text-[#7b2d8e] hover:underline flex items-center gap-1"
                      >
                        View All <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                      {recommendedProducts.map((p) => (
                        <div
                          key={p.id}
                          className="bg-stone-50/70 rounded-2xl border border-stone-200/80 overflow-hidden hover:border-[#7b2d8e] hover:shadow-md transition flex flex-col group"
                        >
                          <div className="relative aspect-square w-full bg-white overflow-hidden">
                            <img
                              src={p.image}
                              alt={p.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                            {p.originalPrice && p.originalPrice > p.price && (
                              <span className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                                {Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}% OFF
                              </span>
                            )}
                          </div>
                          <div className="p-4 flex-1 flex flex-col justify-between">
                            <div>
                              <p className="text-[10px] text-stone-400 uppercase font-bold tracking-wider">{p.category}</p>
                              <h5 className="font-bold text-sm text-[#2d1238] mt-0.5 line-clamp-1">{p.name}</h5>
                              <p className="text-xs text-stone-500 mt-0.5">{p.weight}</p>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-stone-200/60 flex items-center justify-between">
                              <span className="font-bold text-base text-[#7b2d8e]">₹{p.price}</span>
                              <button
                                onClick={() => addToCart(p)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                              >
                                <Plus className="w-3.5 h-3.5" /> Add
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {orders.map((order) => {
                  const badge = STATUS_BADGE_COLORS[order.status] || {
                    bg: "bg-stone-50",
                    text: "text-stone-700",
                    border: "border-stone-200",
                    dot: "bg-stone-400",
                  };

                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-3xl border border-stone-200/90 overflow-hidden shadow-xs hover:border-[#7b2d8e]/40 hover:shadow-md transition"
                    >
                      {/* Order Header */}
                      <div className="bg-stone-50/80 px-6 py-4 border-b border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-base text-[#2d1238]">
                              {order.id}
                            </span>
                            <span
                              className={`text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              <span className={`w-2 h-2 rounded-full ${badge.dot} animate-pulse`} />
                              {order.status}
                            </span>
                          </div>
                          <span className="text-stone-300 hidden sm:inline">•</span>
                          <span className="text-xs text-stone-500 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-stone-400" /> Placed on {order.date}
                          </span>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-xs font-medium text-stone-600 bg-white px-3 py-1 rounded-lg border border-stone-200/80 flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-emerald-600" /> {order.paymentMethod}
                          </span>
                          <div className="text-right">
                            <span className="text-xs text-stone-400 block sm:inline mr-1">Total:</span>
                            <span className="font-extrabold text-lg text-[#7b2d8e] font-serif">
                              ₹{order.totalAmount.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Visual Shipment Timeline Tracker */}
                      <div className="px-6 py-4 bg-emerald-50/30 border-b border-stone-100">
                        <div className="max-w-2xl mx-auto py-2">
                          <div className="relative flex items-center justify-between">
                            {/* Track line */}
                            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-stone-200 w-full z-0" />
                            <div
                              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-[#7b2d8e] z-0 transition-all duration-500"
                              style={{
                                width:
                                  order.status === "Delivered"
                                    ? "100%"
                                    : order.status === "Shipped"
                                    ? "66%"
                                    : "33%",
                              }}
                            />

                            {/* Step 1: Placed */}
                            <div className="relative z-10 flex flex-col items-center">
                              <div className="w-7 h-7 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shadow-xs">
                                <Check className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[10px] font-bold text-stone-700 mt-1">Confirmed</span>
                            </div>

                            {/* Step 2: Processing / Packed */}
                            <div className="relative z-10 flex flex-col items-center">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                  order.status !== "Cancelled"
                                    ? "bg-[#7b2d8e] text-white"
                                    : "bg-stone-300 text-stone-500"
                                }`}
                              >
                                <Package className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[10px] font-bold text-stone-700 mt-1">Packed</span>
                            </div>

                            {/* Step 3: Shipped / In Transit */}
                            <div className="relative z-10 flex flex-col items-center">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                  order.status === "Shipped" || order.status === "Delivered"
                                    ? "bg-[#7b2d8e] text-white"
                                    : "bg-stone-200 text-stone-400"
                                }`}
                              >
                                <Truck className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[10px] font-bold text-stone-700 mt-1">Dispatched</span>
                            </div>

                            {/* Step 4: Delivered */}
                            <div className="relative z-10 flex flex-col items-center">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                  order.status === "Delivered"
                                    ? "bg-[#7b2d8e] text-white"
                                    : "bg-stone-200 text-stone-400"
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[10px] font-bold text-stone-700 mt-1">Delivered</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Courier Tracking Strip (when admin added a Tracking ID) */}
                      {order.trackingId && (() => {
                        const courier = order.trackingCourier || resolveOrderCourier(order.customer);
                        const trackUrl = getCourierTrackingUrl(courier);
                        const isCopied = copiedTrackingOrderId === order.id;
                        return (
                          <div className="px-6 py-3 bg-purple-50/70 border-b border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="inline-flex items-center gap-1 font-bold text-[#7b2d8e]">
                                <Truck className="w-3.5 h-3.5" />
                                {courier}
                              </span>
                              <span className="text-stone-300">•</span>
                              <span className="text-stone-600">Tracking ID:</span>
                              <span className="font-mono font-bold text-[#2d1238] bg-white px-2.5 py-0.5 rounded-lg border border-purple-200/80">
                                {order.trackingId}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(order.trackingId || "").catch(() => {});
                                  setCopiedTrackingOrderId(order.id);
                                  setTimeout(() => setCopiedTrackingOrderId(null), 2000);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 hover:text-[#7b2d8e] bg-white px-2 py-0.5 rounded-lg border border-stone-200 cursor-pointer transition"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <a
                              href={trackUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs"
                            >
                              Track Order
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        );
                      })()}

                      {/* Ordered Items List */}
                      <div className="p-6 divide-y divide-stone-100">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="w-14 h-14 rounded-xl object-cover border border-stone-200 bg-stone-50 shrink-0"
                                />
                              ) : (
                                <div className="w-14 h-14 rounded-xl bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                                  <Package className="w-6 h-6" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <h4 className="font-bold text-sm text-[#2d1238] truncate">{item.name}</h4>
                                <p className="text-xs text-stone-400 mt-0.5">
                                  {item.weight ? `${item.weight} • ` : ""}Qty: {item.quantity} × ₹{item.price}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-sm text-[#2d1238]">
                                ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Order Footer Actions */}
                      <div className="bg-stone-50/60 px-6 py-3.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="text-stone-500">
                          {order.customer?.address && (
                            <span className="flex items-center gap-1.5 truncate max-w-md">
                              <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="truncate">Delivering to: {order.customer.address}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setViewingOrder(order)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 hover:text-[#7b2d8e] hover:border-[#7b2d8e] font-semibold transition cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" /> View Receipt
                          </button>
                          <Link
                            href="/shop"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-semibold transition cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reorder Items
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════
            4. TAB 2: MY CART
           ═══════════════════════════════════════════ */}
        {activeTab === "cart" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#2d1238] font-serif">Shopping Cart</h2>
                <p className="text-xs sm:text-sm text-stone-500">
                  Review your selected hijabs and complete your order.
                </p>
              </div>
              {cart.length > 0 && (
                <span className="text-xs font-bold text-[#7b2d8e] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                  {cart.length} Item{cart.length !== 1 ? "s" : ""}
                </span>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 sm:p-14 border border-stone-200/90 text-center space-y-4 shadow-xs">
                <div className="w-20 h-20 rounded-3xl bg-emerald-50 text-[#7b2d8e] border border-emerald-200/60 flex items-center justify-center mx-auto shadow-inner">
                  <ShoppingBag className="w-10 h-10 stroke-[1.5]" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 className="font-serif text-2xl font-bold text-[#2d1238]">Your cart is empty</h3>
                  <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                    New shades and trending prints are waiting for you.
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-bold transition shadow-lg shadow-[#7b2d8e]/25 hover:scale-105 active:scale-95"
                  >
                    <ShoppingBag className="w-4 h-4" /> Explore Shop
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Cart Items List */}
                <div className="lg:col-span-8 bg-white rounded-3xl border border-stone-200/90 p-5 sm:p-6 shadow-xs divide-y divide-stone-100">
                  {cart.map((item) => (
                    <div key={item.product.id} className="py-4.5 first:pt-0 last:pb-0 flex items-center gap-4">
                      <div className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-stone-50 border border-stone-200/80 shrink-0">
                        <img
                          src={item.product.image}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
                          {item.product.category}
                        </span>
                        <h4 className="font-bold text-sm sm:text-base text-[#2d1238] truncate mt-0.5">
                          {item.product.name}
                        </h4>
                        <p className="text-xs text-stone-500">{item.selectedWeight || item.product.weight}</p>
                        <p className="text-sm font-extrabold text-[#7b2d8e] mt-1">₹{item.product.price}</p>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center border border-stone-200 rounded-xl overflow-hidden bg-stone-50/60 shadow-xs">
                          <button
                            onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                            className="px-2.5 py-1.5 text-stone-600 hover:bg-stone-200/70 hover:text-[#7b2d8e] transition cursor-pointer"
                            title="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 font-bold text-xs sm:text-sm text-[#2d1238] min-w-[28px] text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            className="px-2.5 py-1.5 text-stone-600 hover:bg-stone-200/70 hover:text-[#7b2d8e] transition cursor-pointer"
                            title="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeFromCart(item.product.id)}
                          className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Cart Order Summary */}
                <div className="lg:col-span-4 bg-white rounded-3xl border border-stone-200/90 p-6 shadow-xs space-y-5 sticky top-24">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#2d1238]">Order Summary</h3>
                    <p className="text-xs text-stone-400">Taxes calculated at checkout</p>
                  </div>

                  {/* Free Delivery Bar */}
                  <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#7b2d8e] flex items-center gap-1.5">
                        <Truck className="w-4 h-4" /> Free Shipping
                      </span>
                      <span className="font-mono text-stone-600">
                        {totalCartQty >= 10
                          ? "Unlocked on 10+ Hijabs! 🎉"
                          : `Add ${freeShippingAway} more hijabs`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-emerald-200/60 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#7b2d8e] rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (totalCartQty / 10) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="space-y-2.5 text-xs text-stone-600 border-b border-stone-100 pb-4">
                    <div className="flex justify-between">
                      <span>Item Subtotal ({cart.length} items)</span>
                      <span className="font-semibold text-stone-900">₹{subtotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Standard Delivery</span>
                      <span className="font-semibold text-stone-900">
                        {deliveryCharge === 0 ? (
                          <span className="text-[#7b2d8e] font-bold">FREE</span>
                        ) : (
                          `₹${deliveryCharge}`
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#7b2d8e]">
                      <span>First Order / Welcome Discount</span>
                      <span className="font-semibold">− ₹{discount}</span>
                    </div>
                  </div>

                  {/* Grand Total */}
                  <div className="flex justify-between items-baseline pt-1">
                    <div>
                      <span className="text-xs text-stone-400 uppercase tracking-wider font-bold block">
                        Grand Total
                      </span>
                      <span className="text-2xl font-extrabold text-[#7b2d8e] font-serif">
                        ₹{grandTotal}
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400 font-medium">Incl. all taxes</span>
                  </div>

                  <Link
                    href="/checkout"
                    className="w-full py-3.5 rounded-2xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-bold transition flex items-center justify-center gap-2 shadow-lg shadow-[#7b2d8e]/25 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <div className="flex items-center justify-center gap-2 text-[11px] text-stone-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Safe & Secure 256-Bit SSL Checkout</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════
            5. TAB 3: WISHLIST
           ═══════════════════════════════════════════ */}
        {activeTab === "wishlist" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#2d1238] font-serif">My Saved Wishlist</h2>
                <p className="text-xs sm:text-sm text-stone-500">
                  Your favourite hijabs and accessories, saved for later.
                </p>
              </div>

              {wishlistProducts.length > 0 && (
                <button
                  onClick={handleMoveAllWishlistToCart}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs cursor-pointer self-start sm:self-auto"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Move All to Cart
                </button>
              )}
            </div>

            {loadingWishlist ? (
              <div className="p-16 text-center text-stone-400 bg-white rounded-3xl border border-stone-200 shadow-xs">
                <Loader2 className="w-8 h-8 animate-spin text-[#7b2d8e] mx-auto mb-3" />
                <span className="text-sm font-medium text-stone-600">Loading your wishlist...</span>
              </div>
            ) : wishlistProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 sm:p-14 border border-stone-200/90 text-center space-y-4 shadow-xs">
                <div className="w-20 h-20 rounded-3xl bg-rose-50 text-rose-500 border border-rose-200/60 flex items-center justify-center mx-auto shadow-inner">
                  <Heart className="w-10 h-10 stroke-[1.5]" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 className="font-serif text-2xl font-bold text-[#2d1238]">Your wishlist is empty</h3>
                  <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                    Tap the heart on any hijab to save it here for later!
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-bold transition shadow-lg shadow-[#7b2d8e]/25 hover:scale-105 active:scale-95"
                  >
                    <ShoppingBag className="w-4 h-4" /> Discover Products
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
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
                        onClick={() => handleRemoveWishlist(p.id)}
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
                        <h4 className="font-bold text-sm sm:text-base text-[#2d1238] mt-0.5 truncate">
                          {p.name}
                        </h4>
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
                            handleRemoveWishlist(p.id);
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
        )}

        {/* ═══════════════════════════════════════════
            6. TAB 4: PROFILE & DELIVERY ADDRESS
           ═══════════════════════════════════════════ */}
        {activeTab === "profile" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#2d1238] font-serif">Profile & Delivery Address</h2>
              <p className="text-xs sm:text-sm text-stone-500">
                Update your contact details and default shipping address for faster checkout.
              </p>
            </div>

            {profileSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-2.5 animate-fadeIn">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Personal Details */}
              <div className="bg-white rounded-3xl border border-stone-200/90 p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#7b2d8e] flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#2d1238]">Personal Information</h3>
                    <p className="text-xs text-stone-400">Used for account identification & invoices</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1.5">Full Name</label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      required
                      placeholder="Your full name"
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/10 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1.5">
                      Email Address <span className="text-stone-400 font-normal">(Registered)</span>
                    </label>
                    <input
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 text-stone-500 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1.5">Mobile Number</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                        setProfileForm({ ...profileForm, phone: val });
                      }}
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/10 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Delivery Address */}
              <div className="bg-white rounded-3xl border border-stone-200/90 p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#7b2d8e] flex items-center justify-center">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#2d1238]">Default Shipping Address</h3>
                    <p className="text-xs text-stone-400">Auto-filled at checkout for convenience</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1.5">
                    Delivery Address Details
                  </label>
                  <textarea
                    rows={5}
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    placeholder="Door No, Street Name, Area / Landmark, City, State, PIN Code"
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-stone-200 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/10 bg-white"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Providing accurate address helps our delivery partners reach you without delay.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-3 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-md shadow-[#7b2d8e]/20 cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Save Address & Details</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

      </div>

      {/* ═══════════════════════════════════════════
          INVOICE / RECEIPT MODAL
         ═══════════════════════════════════════════ */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="bg-[#7b2d8e] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-emerald-200" />
                <h3 className="font-serif font-bold text-base">Tax Invoice & Receipt</h3>
              </div>
              <button
                onClick={() => setViewingOrder(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Content */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Company & Order Info */}
              <div className="flex justify-between items-start border-b border-stone-100 pb-4">
                <div>
                  <h4 className="font-serif font-extrabold text-lg text-[#7b2d8e]">Zuhi Hijabs</h4>
                  <p className="text-xs text-stone-500">Premium fabrics · Neatly finished</p>
                  <p className="text-[11px] text-stone-400">GST: 33AAAAA0000A1Z5</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-mono font-bold text-stone-800">{viewingOrder.id}</p>
                  <p className="text-[11px] text-stone-500">{viewingOrder.date}</p>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full inline-block mt-1">
                    {viewingOrder.paymentStatus || "Paid"}
                  </span>
                </div>
              </div>

              {/* Billed To */}
              <div className="bg-stone-50 rounded-2xl p-3.5 text-xs text-stone-600 space-y-1">
                <p className="font-bold text-[#2d1238]">Billed To:</p>
                <p className="font-semibold text-stone-800">{viewingOrder.customer?.fullName || user.name}</p>
                <p>{viewingOrder.customer?.email || user.email}</p>
                {viewingOrder.customer?.phone && <p>+91 {viewingOrder.customer.phone}</p>}
                {viewingOrder.customer?.address && (
                  <p className="text-stone-500 whitespace-pre-line mt-1">{viewingOrder.customer.address}</p>
                )}
              </div>

              {/* Items Table */}
              <div className="border border-stone-200 rounded-2xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-stone-100/70 text-stone-600 font-bold border-b border-stone-200">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Item</th>
                      <th className="py-2.5 px-2 text-center">Qty</th>
                      <th className="py-2.5 px-2 text-right">Price</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {viewingOrder.items.map((it, idx) => (
                      <tr key={idx} className="hover:bg-stone-50/50">
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-stone-800">{it.name}</p>
                          {it.weight && <p className="text-[10px] text-stone-400">{it.weight}</p>}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono">{it.quantity}</td>
                        <td className="py-2.5 px-2 text-right font-mono">₹{it.price}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-stone-800">
                          ₹{it.price * it.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-stone-100">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold">₹{viewingOrder.subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span className="font-semibold">₹{viewingOrder.deliveryCharge || 0}</span>
                </div>
                {viewingOrder.discount > 0 && (
                  <div className="flex justify-between text-[#7b2d8e]">
                    <span>Discount</span>
                    <span className="font-semibold">− ₹{viewingOrder.discount}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-stone-200 text-sm font-bold text-[#2d1238]">
                  <span>Total Paid</span>
                  <span className="text-base text-[#7b2d8e] font-serif">₹{viewingOrder.totalAmount}</span>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="bg-stone-50 px-6 py-3.5 border-t border-stone-100 flex items-center justify-between">
              <span className="text-[11px] text-stone-400">Payment: {viewingOrder.paymentMethod}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:text-[#7b2d8e] text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button
                  onClick={() => setViewingOrder(null)}
                  className="px-4 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-bold hover:bg-[#5e2170] transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
