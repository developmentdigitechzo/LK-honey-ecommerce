"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  Store,
  Shield,
  Save,
  Tag,
  Plus,
  Trash2,
  CheckCircle2,
  Ticket,
  Percent,
  IndianRupee,
  X,
  AlertCircle,
  Loader2,
  Mail,
  Eye,
  EyeOff,
  Truck,
} from "lucide-react";
import { Coupon } from "@/lib/coupons-store";

/* ── Reusable Section & Field — DEFINED OUTSIDE TO PREVENT UNMOUNT & FOCUS LOSS ── */
const Section = ({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: any;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs p-6">
    <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-stone-100">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center">
          <Icon className="w-4.5 h-4.5" />
        </div>
        <h2 className="font-bold text-[#2d1238]">{title}</h2>
      </div>
      {action}
    </div>
    <div className="space-y-4">{children}</div>
  </div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-xs font-semibold text-stone-600 mb-1.5 uppercase tracking-wider">
      {label}
    </label>
    {children}
  </div>
);

const inputCls =
  "w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 text-[#2d1238] focus:outline-none focus:border-[#7b2d8e] focus:bg-white focus:ring-2 focus:ring-[#7b2d8e]/10 transition-all";

/** A typed number (0 is allowed); only a blank / invalid box falls back to the default. */
const numOr = (v: number | string, fallback: number) => {
  if (v === "" || v === null || v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const feeLabel = (v: number | string, fallback: number) => {
  const n = numOr(v, fallback);
  return n === 0 ? "FREE (₹0)" : `₹${n}`;
};

export default function AdminSettingsPage() {
  const [storeName, setStoreName] = useState("Zuhi Hijabs");
  const [storeEmail, setStoreEmail] = useState("zuhihijabsofficial@gmail.com");
  const [storePhone, setStorePhone] = useState("+91 70106 81385");
  const [storeAddress, setStoreAddress] = useState("");
  const [shopTimings, setShopTimings] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [saved, setSaved] = useState(false);

  // ── SMTP Server State ──
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState(465);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpPassSaved, setSmtpPassSaved] = useState(false);
  const [senderName, setSenderName] = useState("Zuhi Hijabs");
  const [showSmtpPass, setShowSmtpPass] = useState(false);

  // ── Delivery & Shipping Rates State (3-Tier Category & State Based) ──
  const [tnTier1MaxHijabs, setTnTier1MaxHijabs] = useState<number | string>(3);
  const [tnTier1Fee, setTnTier1Fee] = useState<number | string>(50);
  const [tnTier2MaxHijabs, setTnTier2MaxHijabs] = useState<number | string>(6);
  const [tnTier2Fee, setTnTier2Fee] = useState<number | string>(100);
  const [tnTier3Fee, setTnTier3Fee] = useState<number | string>(150);
  const [tnDeliveryDays, setTnDeliveryDays] = useState("2 to 3 days");
  const [otherTier1MaxHijabs, setOtherTier1MaxHijabs] = useState<number | string>(3);
  const [otherTier1Fee, setOtherTier1Fee] = useState<number | string>(80);
  const [otherTier2MaxHijabs, setOtherTier2MaxHijabs] = useState<number | string>(6);
  const [otherTier2Fee, setOtherTier2Fee] = useState<number | string>(150);
  const [otherTier3Fee, setOtherTier3Fee] = useState<number | string>(150);
  const [otherStatesCourier, setOtherStatesCourier] = useState("India Post");
  const [otherStatesDeliveryDays, setOtherStatesDeliveryDays] = useState("5 to 7 days");
  const [freeShippingMinHijabs, setFreeShippingMinHijabs] = useState<number | string>(10);
  const [handbagWeightUnits, setHandbagWeightUnits] = useState<number | string>(3);
  // ── Temporary Free Shipping Offer State ──
  const [promoFreeShippingEnabled, setPromoFreeShippingEnabled] = useState(false);
  const [promoFreeShippingMinAmount, setPromoFreeShippingMinAmount] = useState<number | string>(400);
  const [promoFreeShippingEndDate, setPromoFreeShippingEndDate] = useState("");
  const [promoFreeShippingBannerEnabled, setPromoFreeShippingBannerEnabled] = useState(true);
  const [promoFreeShippingBannerText, setPromoFreeShippingBannerText] = useState(
    "Limited-Time Offer: FREE Shipping on all orders ₹400 & above!"
  );

  // ── Coupons State ──
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [showAddCoupon, setShowAddCoupon] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDiscountType, setNewDiscountType] = useState<"fixed" | "percentage">("fixed");
  const [newDiscountValue, setNewDiscountValue] = useState("");
  const [newMinOrder, setNewMinOrder] = useState("");
  const [newMaxDiscount, setNewMaxDiscount] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [submittingCoupon, setSubmittingCoupon] = useState(false);

  // Load coupons from API
  const loadCoupons = async () => {
    setLoadingCoupons(true);
    try {
      const res = await fetch("/api/coupons");
      const data = await res.json();
      if (data.success && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch (err) {
      console.error("Failed to load coupons:", err);
    } finally {
      setLoadingCoupons(false);
    }
  };

  // Load store settings from API
  const loadSettings = async () => {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.success && data.settings) {
        setStoreName(data.settings.storeName || "Zuhi Hijabs");
        setStoreEmail(data.settings.storeEmail || "zuhihijabsofficial@gmail.com");
        setStorePhone(data.settings.storePhone || "+91 70106 81385");
        setStoreAddress(data.settings.storeAddress || "");
        setShopTimings(data.settings.shopTimings || "");
        setSmtpHost(data.settings.smtpHost || "smtp.gmail.com");
        setSmtpPort(data.settings.smtpPort || 465);
        setSmtpUser(data.settings.smtpUser || "");
        setSmtpPass("");
        setSmtpPassSaved(!!data.settings.smtpPassSet);
        setSenderName(data.settings.senderName || "Zuhi Hijabs");
        setTnTier1MaxHijabs(data.settings.tnTier1MaxHijabs ?? 3);
        setTnTier1Fee(data.settings.tnTier1Fee ?? data.settings.tnUpTo4Fee ?? 50);
        setTnTier2MaxHijabs(data.settings.tnTier2MaxHijabs ?? 6);
        setTnTier2Fee(data.settings.tnTier2Fee ?? data.settings.tnAbove4Fee ?? 100);
        setTnTier3Fee(data.settings.tnTier3Fee ?? 150);
        setTnDeliveryDays(data.settings.tnDeliveryDays || "2 to 3 days");
        setOtherTier1MaxHijabs(data.settings.otherTier1MaxHijabs ?? 3);
        setOtherTier1Fee(data.settings.otherTier1Fee ?? data.settings.otherStatesFee ?? 80);
        setOtherTier2MaxHijabs(data.settings.otherTier2MaxHijabs ?? 6);
        setOtherTier2Fee(data.settings.otherTier2Fee ?? 150);
        setOtherTier3Fee(data.settings.otherTier3Fee ?? 150);
        setOtherStatesCourier(data.settings.otherStatesCourier || "India Post");
        setOtherStatesDeliveryDays(data.settings.otherStatesDeliveryDays || "5 to 7 days");
        setFreeShippingMinHijabs(data.settings.freeShippingMinHijabs ?? 10);
        setHandbagWeightUnits(data.settings.handbagWeightUnits ?? 3);
        setPromoFreeShippingEnabled(Boolean(data.settings.promoFreeShippingEnabled));
        setPromoFreeShippingMinAmount(data.settings.promoFreeShippingMinAmount ?? 400);
        setPromoFreeShippingEndDate(data.settings.promoFreeShippingEndDate || "");
        setPromoFreeShippingBannerEnabled(data.settings.promoFreeShippingBannerEnabled ?? true);
        setPromoFreeShippingBannerText(
          data.settings.promoFreeShippingBannerText ??
            "Limited-Time Offer: FREE Shipping on all orders ₹400 & above!"
        );
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
    }
  };

  // ── Security & Authentication State ──
  const { user, updateAdminUser } = useAdminAuth();
  const [adminEmail, setAdminEmail] = useState(user?.email || "admin@zuhihijabs.in");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState("");
  const [securityError, setSecurityError] = useState("");

  // Load admin credentials from API
  const loadAdminAuth = async () => {
    try {
      const res = await fetch("/api/admin/auth");
      const data = await res.json();
      if (data.success && data.email) {
        setAdminEmail(data.email);
      }
    } catch (err) {
      console.error("Failed to load admin auth:", err);
    }
  };

  useEffect(() => {
    loadCoupons();
    loadSettings();
    loadAdminAuth();
  }, []);

  const handleUpdateSecurity = async () => {
    setSecurityError("");
    setSecuritySuccess("");

    if (!adminEmail.trim()) {
      setSecurityError("Admin email cannot be empty.");
      return;
    }

    if (newPassword || confirmPassword) {
      if (newPassword !== confirmPassword) {
        setSecurityError("New password and confirm password do not match.");
        return;
      }
      if (newPassword.length < 6) {
        setSecurityError("New password must be at least 6 characters.");
        return;
      }
    }

    setSavingSecurity(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail.trim(),
          newPassword: newPassword.trim() || undefined,
          confirmPassword: confirmPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSecuritySuccess(data.message || "Admin credentials updated successfully!");
        setNewPassword("");
        setConfirmPassword("");
        updateAdminUser(data.email);
        setTimeout(() => setSecuritySuccess(""), 5000);
      } else {
        setSecurityError(data.error || "Failed to update admin credentials.");
      }
    } catch (err) {
      console.error("Update security error:", err);
      setSecurityError("An error occurred while updating admin credentials.");
    } finally {
      setSavingSecurity(false);
    }
  };

  const handleSave = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          storeEmail,
          storePhone,
          storeAddress,
          shopTimings,
          smtpHost,
          smtpPort: Number(smtpPort) || 465,
          smtpUser,
          smtpPass,
          senderName,
          tnTier1MaxHijabs: Math.max(1, numOr(tnTier1MaxHijabs, 3)),
          tnTier1Fee: numOr(tnTier1Fee, 50),
          tnTier2MaxHijabs: Math.max(2, numOr(tnTier2MaxHijabs, 6)),
          tnTier2Fee: numOr(tnTier2Fee, 100),
          tnTier3Fee: numOr(tnTier3Fee, 150),
          tnUpTo4Fee: numOr(tnTier1Fee, 50),
          tnAbove4Fee: numOr(tnTier2Fee, 100),
          tnDeliveryDays: tnDeliveryDays.trim() || "2 to 3 days",
          otherTier1MaxHijabs: Math.max(1, numOr(otherTier1MaxHijabs, 3)),
          otherTier1Fee: numOr(otherTier1Fee, 80),
          otherTier2MaxHijabs: Math.max(2, numOr(otherTier2MaxHijabs, 6)),
          otherTier2Fee: numOr(otherTier2Fee, 150),
          otherTier3Fee: numOr(otherTier3Fee, 150),
          otherStatesFee: numOr(otherTier1Fee, 80),
          otherStatesCourier: otherStatesCourier.trim() || "India Post",
          otherStatesDeliveryDays: otherStatesDeliveryDays.trim() || "5 to 7 days",
          freeShippingMinHijabs: Math.max(1, numOr(freeShippingMinHijabs, 10)),
          handbagWeightUnits: Math.max(1, numOr(handbagWeightUnits, 3)),
          promoFreeShippingEnabled,
          promoFreeShippingMinAmount: Math.max(0, numOr(promoFreeShippingMinAmount, 400)),
          promoFreeShippingEndDate: promoFreeShippingEndDate.trim(),
          promoFreeShippingBannerEnabled,
          promoFreeShippingBannerText: promoFreeShippingBannerText.trim(),
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch (err) {
      console.error("Failed to save settings:", err);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError("");
    setCouponSuccess("");

    if (!newCode.trim()) {
      setCouponError("Please enter a coupon code.");
      return;
    }
    const val = Number(newDiscountValue);
    if (!val || val <= 0) {
      setCouponError("Please enter a valid discount amount.");
      return;
    }
    if (newDiscountType === "percentage" && val > 100) {
      setCouponError("Percentage discount cannot exceed 100%.");
      return;
    }

    setSubmittingCoupon(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim().toUpperCase(),
          description: newDesc.trim(),
          discountType: newDiscountType,
          discountValue: val,
          minOrderValue: newMinOrder ? Number(newMinOrder) : 0,
          maxDiscount: newMaxDiscount ? Number(newMaxDiscount) : undefined,
          status: "Active",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setCouponError(data.error || "Failed to add coupon.");
        return;
      }

      setCouponSuccess(`Coupon '${data.coupon.code}' created successfully!`);
      setNewCode("");
      setNewDesc("");
      setNewDiscountValue("");
      setNewMinOrder("");
      setNewMaxDiscount("");
      setShowAddCoupon(false);
      loadCoupons();
      setTimeout(() => setCouponSuccess(""), 4000);
    } catch (err: any) {
      setCouponError("Failed to add coupon. Please try again.");
    } finally {
      setSubmittingCoupon(false);
    }
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    const nextStatus = coupon.status === "Active" ? "Inactive" : "Active";
    try {
      const res = await fetch("/api/coupons", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: coupon.id, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setCoupons((prev) =>
          prev.map((c) => (c.id === coupon.id ? { ...c, status: nextStatus } : c))
        );
      }
    } catch (err) {
      console.error("Failed to toggle coupon status:", err);
    }
  };

  const handleDeleteCoupon = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to delete coupon '${code}'?`)) return;
    try {
      const res = await fetch(`/api/coupons?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setCoupons((prev) => prev.filter((c) => c.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete coupon:", err);
    }
  };

  return (
    <AdminShell title="Settings">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#2d1238]">Settings</h1>
          <p className="text-sm text-stone-500">Manage store details and promotional coupons.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={savingSettings}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-md cursor-pointer ${
            saved
              ? "bg-emerald-500 text-white"
              : "bg-[#7b2d8e] hover:bg-[#5e2170] text-white hover:shadow-lg disabled:opacity-60"
          }`}
        >
          {savingSettings ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {savingSettings ? "Saving..." : saved ? "Saved!" : "Save Changes"}
        </button>
      </div>

      <div className="space-y-6">
        {/* Store Info */}
        <Section icon={Store} title="Store Information">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Store Name">
              <input
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Zuhi Hijabs"
                className={inputCls}
              />
            </Field>
            <Field label="Support Email">
              <input
                type="email"
                value={storeEmail}
                onChange={(e) => setStoreEmail(e.target.value)}
                placeholder="e.g. zuhihijabsofficial@gmail.com"
                className={inputCls}
              />
            </Field>
            <Field label="Phone Number">
              <input
                value={storePhone}
                onChange={(e) => setStorePhone(e.target.value)}
                placeholder="e.g. +91 70106 81385"
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <Field label="Shop Timings / Operating Hours">
              <input
                value={shopTimings}
                onChange={(e) => setShopTimings(e.target.value)}
                placeholder="e.g. Mon - Sat: 8:00 AM - 8:00 PM (Sunday Closed)"
                className={inputCls}
              />
            </Field>
            <Field label="Store Address">
              <input
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                placeholder="e.g. 5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008"
                className={inputCls}
              />
            </Field>
          </div>
        </Section>

        {/* ═════════════════════════════════════════════
            DELIVERY & SHIPPING CHARGES (CATEGORY & STATE)
           ═════════════════════════════════════════════ */}
        <Section icon={Truck} title="Delivery & Shipping Charges (Tamil Nadu & Other States)">
          <p className="text-xs text-stone-500 -mt-2 mb-3">
            Configure state-wise and category-based shipping rates. Changes take effect immediately across Cart Drawer, Cart page, Checkout page, and Order APIs.
          </p>

          {/* Active Live Shipping Rates Preview Card */}
          <div className="bg-[#f8f4f9] border border-[#efd9ea] rounded-2xl p-4 mb-4">
            <span className="text-[11px] font-bold text-[#7b2d8e] uppercase tracking-wider block mb-2">
              ⚡ Active Live Shipping Rules Preview
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-2xs">
                <span className="text-[11px] text-stone-500 font-medium block">Tamil Nadu ({tnDeliveryDays || "2 to 3 days"})</span>
                <p className="text-xs font-semibold text-[#2d1238] mt-1">
                  1–{numOr(tnTier1MaxHijabs, 3)} Hijabs / Pins only: <span className="font-bold text-[#7b2d8e]">{feeLabel(tnTier1Fee, 50)}</span>
                </p>
                <p className="text-xs font-semibold text-[#2d1238] mt-0.5">
                  {numOr(tnTier1MaxHijabs, 3) + 1}–{numOr(tnTier2MaxHijabs, 6)} Hijabs: <span className="font-bold text-[#7b2d8e]">{feeLabel(tnTier2Fee, 100)}</span>
                </p>
                <p className="text-xs font-semibold text-[#2d1238] mt-0.5">
                  {numOr(tnTier2MaxHijabs, 6) + 1}–{Math.max(numOr(tnTier2MaxHijabs, 6) + 1, numOr(freeShippingMinHijabs, 10) - 1)} Hijabs: <span className="font-bold text-[#7b2d8e]">{feeLabel(tnTier3Fee, 150)}</span>
                </p>
              </div>

              <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-2xs">
                <span className="text-[11px] text-stone-500 font-medium block">Other States ({otherStatesCourier || "India Post"} • {otherStatesDeliveryDays || "5 to 7 days"})</span>
                <p className="text-xs font-semibold text-[#2d1238] mt-1">
                  1–{numOr(otherTier1MaxHijabs, 3)} Hijabs / Pins only: <span className="font-bold text-[#7b2d8e]">{feeLabel(otherTier1Fee, 80)}</span>
                </p>
                <p className="text-xs font-semibold text-[#2d1238] mt-0.5">
                  {numOr(otherTier1MaxHijabs, 3) + 1}–{numOr(otherTier2MaxHijabs, 6)} Hijabs: <span className="font-bold text-[#7b2d8e]">{feeLabel(otherTier2Fee, 150)}</span>
                </p>
                <p className="text-xs font-semibold text-[#2d1238] mt-0.5">
                  {numOr(otherTier2MaxHijabs, 6) + 1}–{Math.max(numOr(otherTier2MaxHijabs, 6) + 1, numOr(freeShippingMinHijabs, 10) - 1)} Hijabs: <span className="font-bold text-[#7b2d8e]">{feeLabel(otherTier3Fee, 150)}</span>
                </p>
              </div>

              <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-2xs">
                <span className="text-[11px] text-stone-500 font-medium block">Complimentary Free Shipping</span>
                <p className="text-sm font-bold text-[#7b2d8e] mt-1">
                  {freeShippingMinHijabs || 10}+ Hijabs = FREE
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Applies to both Tamil Nadu &amp; Other States
                </p>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Tamil Nadu Box */}
            <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">
                  Tamil Nadu Rates
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Tier 1 Max Hijabs">
                  <input
                    type="number"
                    min="1"
                    value={tnTier1MaxHijabs}
                    onChange={(e) => setTnTier1MaxHijabs(e.target.value)}
                    placeholder="3"
                    className={inputCls}
                  />
                </Field>
                <Field label="Tier 1 Amount (₹)">
                  <input
                    type="number"
                    min="0"
                    value={tnTier1Fee}
                    onChange={(e) => setTnTier1Fee(e.target.value)}
                    placeholder="50"
                    className={inputCls}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Tier 2 Max Hijabs">
                  <input
                    type="number"
                    min="2"
                    value={tnTier2MaxHijabs}
                    onChange={(e) => setTnTier2MaxHijabs(e.target.value)}
                    placeholder="6"
                    className={inputCls}
                  />
                </Field>
                <Field label="Tier 2 Amount (₹)">
                  <input
                    type="number"
                    min="0"
                    value={tnTier2Fee}
                    onChange={(e) => setTnTier2Fee(e.target.value)}
                    placeholder="100"
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label={`Tier 3 (${numOr(tnTier2MaxHijabs, 6) + 1} to ${Math.max(numOr(tnTier2MaxHijabs, 6) + 1, numOr(freeShippingMinHijabs, 10) - 1)} Hijabs) Amount (₹)`}>
                <input
                  type="number"
                  min="0"
                  value={tnTier3Fee}
                  onChange={(e) => setTnTier3Fee(e.target.value)}
                  placeholder="150"
                  className={inputCls}
                />
                <span className="text-[10px] text-stone-500 mt-1 block">Default: 1–3: ₹50, 4–6: ₹100, 7–9: ₹150</span>
              </Field>
              <Field label="Estimated Delivery Time">
                <input
                  type="text"
                  value={tnDeliveryDays}
                  onChange={(e) => setTnDeliveryDays(e.target.value)}
                  placeholder="2 to 3 days"
                  className={inputCls}
                />
              </Field>
            </div>

            {/* Other States Box */}
            <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">
                  Other States Rates
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Tier 1 Max Hijabs">
                  <input
                    type="number"
                    min="1"
                    value={otherTier1MaxHijabs}
                    onChange={(e) => setOtherTier1MaxHijabs(e.target.value)}
                    placeholder="3"
                    className={inputCls}
                  />
                </Field>
                <Field label="Tier 1 Amount (₹)">
                  <input
                    type="number"
                    min="0"
                    value={otherTier1Fee}
                    onChange={(e) => setOtherTier1Fee(e.target.value)}
                    placeholder="80"
                    className={inputCls}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Tier 2 Max Hijabs">
                  <input
                    type="number"
                    min="2"
                    value={otherTier2MaxHijabs}
                    onChange={(e) => setOtherTier2MaxHijabs(e.target.value)}
                    placeholder="6"
                    className={inputCls}
                  />
                </Field>
                <Field label="Tier 2 Amount (₹)">
                  <input
                    type="number"
                    min="0"
                    value={otherTier2Fee}
                    onChange={(e) => setOtherTier2Fee(e.target.value)}
                    placeholder="150"
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label={`Tier 3 (${numOr(otherTier2MaxHijabs, 6) + 1} to ${Math.max(numOr(otherTier2MaxHijabs, 6) + 1, numOr(freeShippingMinHijabs, 10) - 1)} Hijabs) Amount (₹)`}>
                <input
                  type="number"
                  min="0"
                  value={otherTier3Fee}
                  onChange={(e) => setOtherTier3Fee(e.target.value)}
                  placeholder="150"
                  className={inputCls}
                />
                <span className="text-[10px] text-stone-500 mt-1 block">Default: 1–3: ₹80, 4–6: ₹150, 7–9: ₹150</span>
              </Field>
              <Field label="Dispatch Courier">
                <input
                  type="text"
                  value={otherStatesCourier}
                  onChange={(e) => setOtherStatesCourier(e.target.value)}
                  placeholder="India Post"
                  className={inputCls}
                />
              </Field>
              <Field label="Estimated Delivery Time">
                <input
                  type="text"
                  value={otherStatesDeliveryDays}
                  onChange={(e) => setOtherStatesDeliveryDays(e.target.value)}
                  placeholder="5 to 7 days"
                  className={inputCls}
                />
              </Field>
            </div>

            {/* Free Shipping & Weight Rules Box */}
            <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/50 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-stone-200">
                <div className="w-2.5 h-2.5 rounded-full bg-[#7b2d8e]" />
                <h3 className="text-xs font-bold text-stone-800 uppercase tracking-wide">
                  Free Shipping &amp; Weight
                </h3>
              </div>
              <Field label="Free Shipping Min Hijabs">
                <input
                  type="number"
                  min="1"
                  value={freeShippingMinHijabs}
                  onChange={(e) => setFreeShippingMinHijabs(e.target.value)}
                  placeholder="10"
                  className={inputCls}
                />
                <span className="text-[10px] text-stone-500 mt-1 block">
                  Default: 10 hijabs (applies to all states)
                </span>
              </Field>
              <Field label="Handbag Weight Equivalent (in Hijab Units)">
                <input
                  type="number"
                  min="1"
                  value={handbagWeightUnits}
                  onChange={(e) => setHandbagWeightUnits(e.target.value)}
                  placeholder="4"
                  className={inputCls}
                />
                <span className="text-[10px] text-stone-500 mt-1 block">
                  Default: 4 (1 Handbag = 4 units → ₹50; 2+ Handbags → ₹100). Pins/Caps = 0 extra units.
                </span>
              </Field>
            </div>
          </div>
        </Section>

        {/* ═════════════════════════════════════════════
            TEMPORARY FREE SHIPPING OFFER (LIMITED-TIME)
           ═════════════════════════════════════════════ */}
        <Section icon={Tag} title="Temporary Free Shipping Offer (Limited-Time)">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#e7cde2] bg-[#fdf7fc] p-4">
            <div>
              <p className="text-sm font-bold text-[#2d1238]">
                Enable Temporary Free Shipping Offer
              </p>
              <p className="text-xs text-stone-500 mt-0.5">
                When ON and before the End Date, orders above the minimum amount get FREE shipping across all states. Turn OFF anytime to return to your regular shipping rates above.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={promoFreeShippingEnabled}
              onClick={() => setPromoFreeShippingEnabled((v) => !v)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                promoFreeShippingEnabled ? "bg-[#7b2d8e]" : "bg-stone-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  promoFreeShippingEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Minimum Order Amount (₹)">
              <input
                type="number"
                min="0"
                value={promoFreeShippingMinAmount}
                onChange={(e) => setPromoFreeShippingMinAmount(e.target.value)}
                placeholder="400"
                className={inputCls}
              />
              <span className="text-[10px] text-stone-500 mt-1 block">Default: ₹400</span>
            </Field>
            <Field label="Offer Valid Until (End Date)">
              <input
                type="date"
                value={promoFreeShippingEndDate}
                onChange={(e) => setPromoFreeShippingEndDate(e.target.value)}
                className={inputCls}
              />
              <span className="text-[10px] text-stone-500 mt-1 block">
                Offer runs up to and including this date (leave blank for no end date while ON).
              </span>
            </Field>
          </div>

          {/* Home Page Banner Toggle + Custom Text inside the same section */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#2d1238]">
                  Show Offer Banner on Home Page
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Display your custom offer text right below the Home Page hero banner while this offer is active.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={promoFreeShippingBannerEnabled}
                onClick={() => setPromoFreeShippingBannerEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  promoFreeShippingBannerEnabled ? "bg-[#7b2d8e]" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    promoFreeShippingBannerEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
            <Field label="Home Page Offer Banner Text">
              <input
                type="text"
                value={promoFreeShippingBannerText}
                onChange={(e) => setPromoFreeShippingBannerText(e.target.value)}
                placeholder="Limited-Time Offer: FREE Shipping on all orders ₹400 & above!"
                className={inputCls}
              />
            </Field>
          </div>
        </Section>

        {/* ═════════════════════════════════════════════
            EMAIL & SMTP SERVER CONFIGURATION
           ═════════════════════════════════════════════ */}
        <Section icon={Mail} title="Email Server (SMTP) & Newsletter Dispatch">
          <p className="text-xs text-stone-500 -mt-2 mb-2">
            Configure your Gmail or SMTP credentials so that subscriber newsletter emails, coupon broadcasts, and special offers are delivered to customer inboxes.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="SMTP Host / Service">
              <input
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.gmail.com"
                className={inputCls}
              />
            </Field>

            <Field label="SMTP Port">
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
                placeholder="465 (SSL) or 587 (TLS)"
                className={inputCls}
              />
            </Field>

            <Field label="Sender Display Name">
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Zuhi Hijabs"
                className={inputCls}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="SMTP Username / Gmail Address">
              <input
                type="email"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="e.g. yourbusiness@gmail.com"
                className={inputCls}
              />
            </Field>

            <Field label="SMTP Password / Google App Password">
              <div className="relative">
                <input
                  type={showSmtpPass ? "text" : "password"}
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder={smtpPassSaved ? "Saved. Leave blank to keep the current password" : "16-character Google App Password"}
                  className={`${inputCls} pr-10 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPass(!showSmtpPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showSmtpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>
          </div>
        </Section>

        {/* ═════════════════════════════════════════════
            DISCOUNT COUPONS & PROMO CODES SECTION
           ═════════════════════════════════════════════ */}
        <Section
          icon={Tag}
          title="Discount Coupons & Promotional Offers"
          action={
            <button
              onClick={() => {
                setShowAddCoupon(!showAddCoupon);
                setCouponError("");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              {showAddCoupon ? (
                <>
                  <X className="w-3.5 h-3.5" /> Cancel
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Add Coupon
                </>
              )}
            </button>
          }
        >
          {couponSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{couponSuccess}</span>
            </div>
          )}

          {/* Inline Add Coupon Form */}
          {showAddCoupon && (
            <form
              onSubmit={handleAddCoupon}
              className="bg-stone-50 border border-stone-200/90 rounded-2xl p-5 space-y-4 animate-in fade-in"
            >
              <div className="flex items-center justify-between pb-2 border-b border-stone-200/70">
                <h3 className="font-bold text-sm text-[#2d1238] flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-[#7b2d8e]" /> Create New Discount Coupon
                </h3>
                <span className="text-[11px] text-stone-500">Works across Cart & Checkout</span>
              </div>

              {couponError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{couponError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Coupon Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ZUHI50, MODEST10"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono font-bold uppercase rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Discount Type</label>
                  <select
                    value={newDiscountType}
                    onChange={(e) => setNewDiscountType(e.target.value as "fixed" | "percentage")}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                  >
                    <option value="fixed">Flat Amount (₹ OFF)</option>
                    <option value="percentage">Percentage (% OFF)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Discount Value <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder={newDiscountType === "fixed" ? "50" : "10"}
                      value={newDiscountValue}
                      onChange={(e) => setNewDiscountValue(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                      required
                      min="1"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400 font-bold">
                      {newDiscountType === "fixed" ? "₹" : "%"}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 299 (0 for no min)"
                    value={newMinOrder}
                    onChange={(e) => setNewMinOrder(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                    min="0"
                  />
                </div>

                {newDiscountType === "percentage" && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 150"
                      value={newMaxDiscount}
                      onChange={(e) => setNewMaxDiscount(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                      min="1"
                    />
                  </div>
                )}

                <div className={newDiscountType === "percentage" ? "sm:col-span-1" : "sm:col-span-2"}>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Description / Banner Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Flat ₹50 OFF on all modal hijabs"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCoupon(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-xs font-semibold hover:bg-stone-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCoupon}
                  className="px-5 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {submittingCoupon ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" /> Save Coupon
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Coupons List */}
          {loadingCoupons ? (
            <div className="py-8 text-center text-stone-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#7b2d8e] mx-auto mb-1.5" />
              <span className="text-xs">Loading coupons...</span>
            </div>
          ) : coupons.length === 0 ? (
            <div className="py-8 text-center bg-stone-50 rounded-2xl border border-dashed border-stone-200">
              <Ticket className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-600">No coupons created yet</p>
              <p className="text-xs text-stone-400 mt-0.5">
                Click &apos;+ Add Coupon&apos; above to create discount offers for your customers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-stone-200/90">
              <table className="w-full text-xs">
                <thead className="bg-stone-50 text-stone-600 font-bold border-b border-stone-200">
                  <tr>
                    <th className="py-2.5 px-3.5 text-left">Coupon Code</th>
                    <th className="py-2.5 px-3 text-left">Discount</th>
                    <th className="py-2.5 px-3 text-left">Min Order</th>
                    <th className="py-2.5 px-3 text-left">Description</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {coupons.map((coupon) => (
                    <tr key={coupon.id} className="hover:bg-stone-50/50 transition">
                      <td className="py-3 px-3.5">
                        <span className="font-mono font-bold text-xs bg-emerald-50 text-[#7b2d8e] border border-emerald-200 px-2.5 py-1 rounded-lg">
                          {coupon.code}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-stone-800">
                        {coupon.discountType === "percentage" ? (
                          <span className="flex items-center gap-1">
                            <Percent className="w-3 h-3 text-[#7b2d8e]" /> {coupon.discountValue}% OFF
                            {coupon.maxDiscount ? ` (Up to ₹${coupon.maxDiscount})` : ""}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <IndianRupee className="w-3.5 h-3.5 text-[#7b2d8e]" /> {coupon.discountValue} OFF
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-stone-600">
                        {coupon.minOrderValue && coupon.minOrderValue > 0 ? (
                          `₹${coupon.minOrderValue}`
                        ) : (
                          <span className="text-stone-400">None</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-stone-500 max-w-xs truncate">
                        {coupon.description || "—"}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => handleToggleStatus(coupon)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                            coupon.status === "Active"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                              : "bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200"
                          }`}
                          title="Click to toggle status"
                        >
                          {coupon.status}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleDeleteCoupon(coupon.id, coupon.code)}
                          className="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          title="Delete coupon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* Security & Authentication */}
        <Section icon={Shield} title="Security & Authentication">
          {securitySuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{securitySuccess}</span>
            </div>
          )}

          {securityError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{securityError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Admin Email">
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@zuhihijabs.in"
                  className={inputCls + " pl-10"}
                />
              </div>
            </Field>

            <Field label="New Password">
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className={inputCls + " pr-11"}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer p-1 rounded-md"
                  title={showNewPw ? "Hide password" : "Show password"}
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            <Field label="Confirm Password">
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className={inputCls + " pr-11"}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer p-1 rounded-md"
                  title={showConfirmPw ? "Hide password" : "Show password"}
                >
                  {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <p className="text-xs text-stone-500">
              You can change both the admin login email and password here. Future logins will require these updated credentials.
            </p>
            <button
              onClick={handleUpdateSecurity}
              disabled={savingSecurity}
              className="px-5 py-2.5 rounded-xl bg-[#7b2d8e] text-white text-xs font-semibold hover:bg-[#8a3a9e] transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {savingSecurity ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Update Admin Credentials</span>
                </>
              )}
            </button>
          </div>
        </Section>
      </div>
    </AdminShell>
  );
}
