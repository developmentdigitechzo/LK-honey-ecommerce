"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExitIntentModal } from "@/components/checkout/ExitIntentModal";
import { trackAddPaymentInfo, trackInitiateCheckout, trackPurchase } from "@/lib/meta-pixel";
import {
  CreditCard,
  Building2,
  Truck,
  Lock,
  Shield,
  ShieldCheck,
  Package,
  Leaf,
  Check,
  Minus,
  Plus,
  CheckCircle2,
  Mail,
  Phone,
  User,
  FileText,
  MapPin,
  Sparkles,
  ChevronRight,
  ShoppingBag,
  Loader2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Tag,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { INDIAN_STATES, calculateShipping } from "@/lib/shipping";

/* ── Payment method options ── */
const PAYMENT_METHODS = [
  {
    id: "upi",
    title: "UPI",
    subtitle: "Pay instantly using any UPI app",
    icon: CreditCard,
    recommended: true,
    badges: [
      { label: "GPay", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
      { label: "PhonePe", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
      { label: "Paytm", bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
      { label: "Amazon", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
    ],
  },
  {
    id: "card",
    title: "Credit / Debit Card",
    subtitle: "Visa, Mastercard, Rupay & more",
    icon: CreditCard,
    recommended: false,
    badges: [
      { label: "VISA", bg: "bg-blue-50", text: "text-blue-800", border: "border-blue-200" },
      { label: "Mastercard", bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
      { label: "RuPay", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
    ],
  },
  {
    id: "netbanking",
    title: "Net Banking",
    subtitle: "Pay using your bank account",
    icon: Building2,
    recommended: false,
    badges: [
      { label: "All major banks", bg: "bg-stone-50", text: "text-stone-600", border: "border-stone-200" },
    ],
  },
];

/* ── Demo order items ── */
interface OrderItem {
  id: string;
  key?: string;
  name: string;
  weight: string;
  price: number;
  image: string;
  quantity: number;
}

const DEFAULT_ITEMS: OrderItem[] = [
  {
    id: "co-1",
    key: "co-1",
    name: "Mauve Premium Modal Hijab",
    weight: "Standard (180 × 70 cm)",
    price: 549,
    image: "/images/zuhi/p-mauve-modal.svg",
    quantity: 1,
  },
  {
    id: "co-2",
    key: "co-2",
    name: "Blush Pink Chiffon Hijab",
    weight: "Standard (180 × 70 cm)",
    price: 449,
    image: "/images/zuhi/p-blush-chiffon.svg",
    quantity: 1,
  },
  {
    id: "co-3",
    key: "co-3",
    name: "Pearl Hijab Pin Set (12 pcs)",
    weight: "1 Set",
    price: 249,
    image: "/images/zuhi/p-pearl-pin-set.svg",
    quantity: 1,
  },
];

/* ── Razorpay Standard Checkout helpers ── */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/** Creates a Razorpay order, opens the modal, verifies the signature. Resolves with the 3 proof fields. */
async function collectRazorpayPayment(opts: {
  customer: { fullName: string; email: string; phone: string; address: string; state?: string };
  items: { id: string; quantity: number; weight?: string }[];
  couponCode?: string;
  expectedTotal: number;
  paymentMethod: string;
}): Promise<Record<string, string>> {
  const loaded = await loadRazorpayScript();
  if (!loaded) throw new Error("Could not load Razorpay. Check your internet connection.");

  // The server prices the cart itself; we only say what is in it
  const orderRes = await fetch("/api/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer: opts.customer,
      items: opts.items,
      couponCode: opts.couponCode,
      expectedTotal: opts.expectedTotal,
      paymentMethod: opts.paymentMethod,
    }),
  });
  const orderData = await orderRes.json();
  if (!orderRes.ok || !orderData.success) {
    throw new Error(orderData.error || "Could not start payment. Please try again.");
  }

  return new Promise((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      key: orderData.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: orderData.amount,
      currency: orderData.currency,
      order_id: orderData.order_id,
      name: "Zuhi Hijabs",
      description: "Order payment",
      prefill: { name: opts.customer.fullName, email: opts.customer.email, contact: opts.customer.phone },
      theme: { color: "#7b2d8e" },
      modal: {
        ondismiss: () => reject(new Error("Payment cancelled. You have not been charged.")),
      },
      // The server verifies this signature itself when the order is created (POST /api/orders)
      handler: (response: Record<string, string>) => {
        resolve({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_signature: response.razorpay_signature,
        });
      },
    });
    rzp.on("payment.failed", (resp: any) => {
      reject(new Error(resp?.error?.description || "Payment failed. Please try again."));
    });
    rzp.open();
  });
}

export function CheckoutClient() {
  const { cart, updateQuantity, subtotal, getItemUnitPrice, clearCart, shippingState, setShippingState, shippingRates } = useCart();

  const [selectedPayment, setSelectedPayment] = useState("upi");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [placedOrder, setPlacedOrder] = useState<any>(null);

  /* ── Order items: use real cart, fallback to demo ── */
  const [demoItems, setDemoItems] = useState<OrderItem[]>(DEFAULT_ITEMS);
  const isRealCart = cart.length > 0;

  const orderItems = isRealCart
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
        };
      })
    : demoItems;

  const updateDemoQty = (id: string, delta: number) => {
    setDemoItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      )
    );
  };

  /* ── User Auth State (Flipkart / Meesho style 1st order account creation) ── */
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [existingAccountFound, setExistingAccountFound] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  /* ── Billing form ── */
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [deliveryState, setDeliveryState] = useState<string>("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [waOptIn, setWaOptIn] = useState(false);
  const [sameAsDelivery, setSameAsDelivery] = useState(true);

  const [lookingUpCustomer, setLookingUpCustomer] = useState(false);
  const [autoFillSuccess, setAutoFillSuccess] = useState("");

  /* ── WhatsApp: record consent + schedule abandoned-cart reminders once a valid phone is entered
        (cancelled automatically when the order is placed) ── */
  useEffect(() => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10 || !cart.length) return;
    const t = setTimeout(() => {
      fetch("/api/cart-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: digits,
          name: fullName,
          email,
          optIn: waOptIn,
          total: subtotal,
          items: cart.map((c: any) => ({ name: c.product?.name, quantity: c.quantity })),
        }),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, waOptIn]);

  /* ── Check if returning customer is already logged in or previously ordered ── */
  useEffect(() => {
    // The server session (httpOnly cookie) is the source of truth, not localStorage
    fetch("/api/customers/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const c = data?.success ? data.customer : null;
        if (c) {
          setCurrentUser(c);
          if (c.name) setFullName(c.name);
          if (c.email) setEmail(c.email);
          if (c.phone) setPhone(String(c.phone).replace(/\D/g, "").slice(0, 10));
          if (c.address) setAddress(c.address);
          setAutoFillSuccess(`Welcome back, ${c.name || "valued customer"}! Your details have been auto-filled.`);
          try {
            localStorage.setItem("zuhi_user", JSON.stringify(c));
          } catch {}
        } else {
          // Stale browser-side login (session expired): forget it
          try {
            localStorage.removeItem("zuhi_user");
            localStorage.removeItem("last_order_customer");
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  /* ── Auto-fill saved customer details when email/phone matches an existing account (no password on checkout) ── */
  const checkExistingCustomer = async (identifier: string) => {
    if (currentUser) return;
    const clean = identifier.trim();
    if (!clean) return;
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
    const digits = clean.replace(/\D/g, "");
    const isPhone = digits.length === 10;

    if (!isEmail && !isPhone) return;

    try {
      setLookingUpCustomer(true);
      const res = await fetch(`/api/customers?lookup=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.success && data.exists && data.customer) {
        setExistingAccountFound(true);
        if (data.customer.name) setFullName(data.customer.name);
        if (data.customer.email) setEmail(data.customer.email);
        if (data.customer.phone) setPhone(String(data.customer.phone).replace(/\D/g, "").slice(-10));
        if (data.customer.address) setAddress(data.customer.address);
        setAutoFillSuccess(
          `Welcome back, ${data.customer.name || "valued customer"}! Your details have been auto-filled.`
        );
      } else {
        setExistingAccountFound(false);
      }
    } catch {
      // silently ignore lookup network failure
    } finally {
      setLookingUpCustomer(false);
    }
  };

  const handleQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    if (!loginIdentifier.trim()) {
      setLoginError("Please enter your mobile number or email.");
      return;
    }
    if (!loginPassword) {
      setLoginError("Please enter your password.");
      return;
    }

    setLoggingIn(true);
    try {
      const res = await fetch("/api/customers/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: loginIdentifier.trim(), password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || "Login failed. Please check credentials.");
        return;
      }
      localStorage.setItem("zuhi_user", JSON.stringify(data.customer));
      localStorage.setItem("last_order_customer", JSON.stringify(data.customer));
      setCurrentUser(data.customer);
      if (data.customer.name) setFullName(data.customer.name);
      if (data.customer.email) setEmail(data.customer.email);
      if (data.customer.phone) setPhone(data.customer.phone.replace(/\D/g, "").slice(0, 10));
      if (data.customer.address) setAddress(data.customer.address);
      setAutoFillSuccess(`Welcome back, ${data.customer.name || "valued customer"}! Logged in successfully.`);
      setLoginError("");
    } catch (err: any) {
      setLoginError(err.message || "Login failed. Please try again.");
    } finally {
      setLoggingIn(false);
    }
  };

  /* ── Calculations & Coupons ── */
  const MIN_ORDER_VALUE = 400;
  const calcSubtotal = isRealCart
    ? subtotal
    : demoItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isBelowMinOrder = calcSubtotal < MIN_ORDER_VALUE;
  const amountNeeded = Math.max(0, MIN_ORDER_VALUE - calcSubtotal);
  const checkoutShipping = calculateShipping(
    isRealCart
      ? cart.map((item) => ({
          quantity: item.quantity,
          categorySlug: item.product.categorySlug,
          category: item.product.category,
          name: item.product.name,
        }))
      : demoItems.map((item) => ({
          quantity: item.quantity,
          name: item.name,
        })),
    deliveryState,
    shippingRates,
    calcSubtotal
  );
  const deliveryCharge = calcSubtotal <= 0 ? 0 : checkoutShipping.fee;

  // "id:qty:pack,..." so the server can apply category rules using real prices
  const couponItemsParam = orderItems
    .map((i) => `${encodeURIComponent(i.id)}:${i.quantity}:${encodeURIComponent(i.weight)}`)
    .join(",");

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string>("");
  const [discount, setDiscount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  /* ── Check for coupon from URL or sessionStorage on mount ── */
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCoupon = params.get("coupon") || sessionStorage.getItem("applied_coupon_code");
      if (urlCoupon && !appliedCoupon) {
        const code = urlCoupon.trim().toUpperCase();
        setCouponCode(code);
        fetch(`/api/coupons?code=${encodeURIComponent(code)}&subtotal=${calcSubtotal}&items=${couponItemsParam}&phone=${encodeURIComponent(phone)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data.success && data.valid) {
              setAppliedCoupon(code);
              setDiscount(data.discount || 0);
              setCouponSuccess(`Coupon '${code}' applied! Saved ₹${data.discount}.`);
              setCouponError("");
            } else {
              setAppliedCoupon("");
              setDiscount(0);
              setCouponError(data.error || "Coupon could not be applied.");
            }
          })
          .catch(() => {});
      }
    } catch {}
  }, []);

  /* ── Strict Coupon Revalidation on Subtotal change ── */
  useEffect(() => {
    if (appliedCoupon) {
      fetch(`/api/coupons?code=${encodeURIComponent(appliedCoupon)}&subtotal=${calcSubtotal}&items=${couponItemsParam}&phone=${encodeURIComponent(phone)}`)
        .then((res) => res.json())
        .then((data) => {
          if (!data.success || !data.valid) {
            const removed = appliedCoupon;
            setAppliedCoupon("");
            setDiscount(0);
            setCouponSuccess("");
            setCouponError(data.error || `Coupon '${removed}' was removed as subtotal is below minimum order.`);
            try {
              sessionStorage.removeItem("applied_coupon_code");
            } catch {}
          } else {
            setDiscount(data.discount || 0);
            setCouponSuccess(`Coupon '${appliedCoupon}' applied! Saved ₹${data.discount}.`);
          }
        })
        .catch(() => {});
    }
  }, [calcSubtotal, appliedCoupon, couponItemsParam]);

  const grandTotal = Math.max(0, calcSubtotal + deliveryCharge - discount);

  // Meta Pixel + Conversions API: InitiateCheckout once per checkout visit (real cart only)
  const pixelItems = orderItems.map((i) => ({
    id: i.id,
    name: `${i.name} (${i.weight})`,
    price: i.price,
    quantity: i.quantity,
  }));
  const initiateCheckoutSent = useRef(false);
  useEffect(() => {
    if (initiateCheckoutSent.current || !isRealCart || placedOrder) return;
    initiateCheckoutSent.current = true;
    trackInitiateCheckout(pixelItems, grandTotal);
  }, [isRealCart]); // eslint-disable-line react-hooks/exhaustive-deps

  const itemCount = orderItems.length;

  /* ── Exit-intent: ask before a shopper with a real cart leaves checkout ── */
  const router = useRouter();
  const [exitOpen, setExitOpen] = useState(false);
  const exitTargetRef = useRef<string | null>(null); // internal href, or "back" for the browser back button
  const bypassRef = useRef(false);
  const guardActive = isRealCart && !placedOrder;

  useEffect(() => {
    if (!guardActive) return;

    // Extra history entry so the browser Back button can be caught once
    if (!window.history.state?.ckExit) {
      window.history.pushState({ ...(window.history.state || {}), ckExit: true }, "");
    }

    const onPopState = () => {
      if (bypassRef.current) return;
      window.history.pushState({ ...(window.history.state || {}), ckExit: true }, "");
      exitTargetRef.current = "back";
      setExitOpen(true);
    };

    const onLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      exitTargetRef.current = url.pathname + url.search + url.hash;
      setExitOpen(true);
    };

    window.addEventListener("popstate", onPopState);
    document.addEventListener("click", onLinkClick, true);
    return () => {
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, [guardActive]);

  const handleStay = () => {
    exitTargetRef.current = null;
    setExitOpen(false);
  };

  const handleExit = (reasons: string[], other: string) => {
    const target = exitTargetRef.current;
    setExitOpen(false);

    if (reasons.length > 0 || other) {
      fetch("/api/checkout-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reasons, other, cartTotal: grandTotal, itemCount: orderItems.length }),
        keepalive: true,
      }).catch(() => {});
    }

    bypassRef.current = true;
    if (target && target !== "back") {
      router.replace(target);
    } else if (target === "back") {
      window.history.go(-2);
      // Opened checkout directly (nothing to go back to) → fall back to the cart
      setTimeout(() => {
        if (window.location.pathname === "/checkout") router.replace("/cart");
      }, 400);
    } else {
      router.replace("/cart");
    }
  };

  const handleApplyCoupon = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (!code) return;

    setValidatingCoupon(true);
    setCouponError("");
    setCouponSuccess("");
    try {
      const res = await fetch(`/api/coupons?code=${encodeURIComponent(code)}&subtotal=${calcSubtotal}&items=${couponItemsParam}&phone=${encodeURIComponent(phone)}`);
      const data = await res.json();
      if (data.success && data.valid) {
        setAppliedCoupon(code);
        setDiscount(data.discount || 0);
        setCouponSuccess(`Coupon '${code}' applied! Saved ₹${data.discount}.`);
        setCouponError("");
        try {
          sessionStorage.setItem("applied_coupon_code", code);
        } catch {}
      } else {
        setAppliedCoupon("");
        setDiscount(0);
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

  const handleRemoveCoupon = () => {
    setAppliedCoupon("");
    setDiscount(0);
    setCouponCode("");
    setCouponSuccess("");
    setCouponError("");
    try {
      sessionStorage.removeItem("applied_coupon_code");
    } catch {}
  };

  /* ── Place Order Handler (Live to CRM/DB) ── */
  const handlePlaceOrder = async () => {
    setFormError("");

    if (!fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!phone.trim()) {
      setFormError("Please enter your mobile number.");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (!deliveryState.trim()) {
      setFormError("Please select your delivery state.");
      return;
    }
    if (city.trim().length < 2) {
      setFormError("Please enter your city.");
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode.trim())) {
      setFormError("Please enter a valid 6-digit PIN code.");
      return;
    }
    if (!address.trim()) {
      setFormError("Please enter your delivery address.");
      return;
    }
    if (orderItems.length === 0) {
      setFormError("Your cart is empty. Please add items before placing order.");
      return;
    }
    if (calcSubtotal < MIN_ORDER_VALUE) {
      setFormError(`Minimum order value is ₹${MIN_ORDER_VALUE}. Please add items worth ₹${amountNeeded} more to place your order.`);
      return;
    }

    // 1st Order Account Creation (optional password for new customers; returning customers checkout directly without password)
    let activeCustomer = currentUser;
    if (!activeCustomer) {
      let accountAlreadyExists = existingAccountFound;
      if (!accountAlreadyExists) {
        try {
          for (const ident of [email.trim(), cleanPhone]) {
            const checkRes = await fetch(`/api/customers?lookup=${encodeURIComponent(ident)}`);
            const checkData = await checkRes.json();
            if (checkData.success && checkData.exists) {
              accountAlreadyExists = true;
              break;
            }
          }
        } catch {}
      }

      if (!accountAlreadyExists && password && password.length < 6) {
        setFormError("Password must be at least 6 characters (or leave it empty to order as a guest).");
        return;
      }

      setSubmitting(true);
      // Only create a new account on 1st order when a password is provided and no account exists yet
      if (!accountAlreadyExists && password) try {
          const regRes = await fetch("/api/customers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: fullName.trim(),
              email: email.trim(),
              phone: cleanPhone,
              password: password,
              address: address.trim(),
              waOptIn,
            }),
          });
          const regData = await regRes.json();
          if (!regRes.ok || !regData.success) {
            throw new Error(regData.error || "Could not register account. Please check your details.");
          }
          activeCustomer = regData.customer;
          setCurrentUser(activeCustomer);
          try {
            localStorage.setItem("zuhi_user", JSON.stringify(activeCustomer));
            localStorage.setItem("last_order_customer", JSON.stringify(activeCustomer));
          } catch {}
        } catch (regErr: any) {
          setFormError(regErr.message || "Account creation failed. Please check your details.");
          setSubmitting(false);
          return;
        }
    } else {
      setSubmitting(true);
    }

    try {
      const paymentMethodName =
        selectedPayment === "cod"
          ? "Cash on Delivery"
          : selectedPayment === "upi"
          ? "UPI"
          : selectedPayment === "card"
          ? "Credit / Debit Card"
          : "Net Banking";

      // The browser only tells the server WHAT is in the cart. Prices, delivery and discount are recomputed there.
      const customerPayload = {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: cleanPhone,
        address: address.trim(),
        state: deliveryState,
        city: city.trim(),
        pincode: pincode.trim(),
      };
      const linePayload = orderItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        weight: item.weight,
      }));

      let orderBody: Record<string, unknown>;
      let paidRazorpayOrderId: string | undefined;
      if (selectedPayment === "cod") {
        orderBody = {
          customer: customerPayload,
          items: linePayload,
          couponCode: appliedCoupon || undefined,
          paymentMethod: paymentMethodName,
        };
      } else {
        // Online payment: the server creates the payment for the exact total, then saves the order after Razorpay confirms it
        trackAddPaymentInfo(pixelItems, grandTotal, paymentMethodName);
        const razorpayProof = await collectRazorpayPayment({
          customer: customerPayload,
          items: linePayload,
          couponCode: appliedCoupon || undefined,
          expectedTotal: grandTotal,
          paymentMethod: paymentMethodName,
        });
        orderBody = { razorpay: razorpayProof };
        paidRazorpayOrderId = razorpayProof.razorpay_order_id;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderBody),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to place order");
      }

      // Ensure customer session remains active for future 1-click orders (autofill next orders)
      const customerSession = {
        id: activeCustomer?.id || `cust-${Date.now()}`,
        name: fullName.trim(),
        email: email.trim(),
        phone: cleanPhone,
        address: address.trim(),
      };
      try {
        localStorage.setItem("zuhi_user", JSON.stringify(customerSession));
        localStorage.setItem("last_order_customer", JSON.stringify(customerSession));
      } catch {}
      setCurrentUser(customerSession);

      // Meta Pixel Purchase (browser half) — only for verified online payments. The server sends the
      // Conversions API half with the same event ID (ORDER-<razorpay order id>), so Meta counts it once.
      if (paidRazorpayOrderId && data.order?.paymentStatus === "Paid") {
        const purchased = (data.order.items || []).map((i: any) => ({
          id: String(i.id),
          name: i.name,
          price: Number(i.price) || 0,
          quantity: Number(i.quantity) || 1,
        }));
        trackPurchase(paidRazorpayOrderId, purchased, Number(data.order.totalAmount) || grandTotal);
      }

      if (isRealCart) {
        clearCart();
      }
      setPlacedOrder(data.order);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error("Order submit failed:", err);
      setFormError(err.message || "Failed to place order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Order Confirmed Success Screen ── */
  if (placedOrder) {
    return (
      <section className="min-h-[70vh] flex flex-col items-center justify-center py-12 px-4 sm:px-6">
        {/* ── Step Indicator (All Steps Completed / Delivery Process Complete) ── */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {/* Step 1 – Cart (Completed) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shadow-md">
              <Check className="w-5 h-5" strokeWidth={3} />
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Cart
            </span>
            <span className="text-[9px] text-stone-400">Completed</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-[#7b2d8e] -mt-5" />

          {/* Step 2 – Payment (Completed) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shadow-md">
              <Check className="w-5 h-5" strokeWidth={3} />
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Payment
            </span>
            <span className="text-[9px] text-stone-400">Completed</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-[#7b2d8e] -mt-5" />

          {/* Step 3 – Delivery (Process Complete) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shadow-md ring-4 ring-[#f8edf5]">
              <Truck className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Delivery
            </span>
            <span className="text-[9px] text-[#7b2d8e] font-semibold">Process Complete</span>
          </div>
        </div>

        <div className="max-w-xl w-full bg-white rounded-3xl border border-stone-200/80 shadow-2xl p-8 sm:p-10 text-center animate-in fade-in zoom-in-95 duration-300">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#7b2d8e] flex items-center justify-center mx-auto mb-4 ring-8 ring-emerald-50">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="text-xs uppercase tracking-wider font-bold text-[#7b2d8e] bg-[#f8edf5] px-3.5 py-1 rounded-full">
            Order Placed Successfully!
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] mt-3">
            Thank you, {placedOrder.customer.fullName}!
          </h1>
          <p className="text-stone-500 text-xs sm:text-sm mt-1.5">
            Your order <span className="font-bold font-mono text-[#7b2d8e]">{placedOrder.id}</span> has been confirmed and registered in our system.
          </p>

          <div className="mt-6 bg-[#fdf8fa] rounded-2xl p-5 border border-stone-200/80 text-left space-y-3 text-xs">
            <div className="flex justify-between items-center pb-2.5 border-b border-stone-200">
              <span className="text-stone-500">Order ID:</span>
              <span className="font-bold font-mono text-[#2d1238] text-sm">{placedOrder.id}</span>
            </div>
            <div className="flex justify-between items-center pb-2.5 border-b border-stone-200">
              <span className="text-stone-500">Payment Method:</span>
              <span className="font-bold text-[#7b2d8e] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> {placedOrder.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between items-center pb-2.5 border-b border-stone-200">
              <span className="text-stone-500">Payment Status:</span>
              <span
                className={`font-semibold px-2 py-0.5 rounded ${
                  placedOrder.paymentStatus === "Paid"
                    ? "text-emerald-700 bg-emerald-100"
                    : "text-amber-700 bg-amber-100"
                }`}
              >
                {placedOrder.paymentStatus === "Paid"
                  ? "Paid"
                  : `${placedOrder.paymentStatus} (Pay upon delivery)`}
              </span>
            </div>
            <div className="flex justify-between items-center pb-2.5 border-b border-stone-200">
              <span className="text-stone-500">Total Amount:</span>
              <span className="font-bold text-base text-[#2d1238]">₹{placedOrder.totalAmount}</span>
            </div>
            <div className="pt-1">
              <span className="text-stone-500 block mb-1">Delivering to:</span>
              <div className="font-medium text-stone-700 whitespace-pre-line bg-white p-3 rounded-xl border border-stone-200">
                {placedOrder.customer.address}
                <div className="text-stone-500 mt-1.5 flex items-center gap-3">
                  <span>Phone: +91 {placedOrder.customer.phone}</span>
                  {placedOrder.customer.email && <span>• {placedOrder.customer.email}</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-center">
            <Link
              href="/shop"
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-sm font-bold transition-all shadow-md hover:shadow-lg"
            >
              <ShoppingBag className="w-4 h-4" /> Continue Shopping
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative">
      {/* ── Decorative leaf corners ── */}
      <div className="absolute top-0 left-0 w-40 h-40 opacity-[0.08] pointer-events-none">
        <svg viewBox="0 0 200 200" className="w-full h-full text-[#7b2d8e]" fill="currentColor">
          <path d="M0,0 Q60,20 80,80 Q40,120 0,200 Z" />
          <path d="M20,0 Q100,40 120,120 Q60,80 0,40 Z" opacity="0.5" />
        </svg>
      </div>
      <div className="absolute top-0 right-0 w-40 h-40 opacity-[0.08] pointer-events-none transform scale-x-[-1]">
        <svg viewBox="0 0 200 200" className="w-full h-full text-[#7b2d8e]" fill="currentColor">
          <path d="M0,0 Q60,20 80,80 Q40,120 0,200 Z" />
          <path d="M20,0 Q100,40 120,120 Q60,80 0,40 Z" opacity="0.5" />
        </svg>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* ── Top Navigation: Back to Cart Button & Breadcrumb ── */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link
            href="/cart"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-stone-200/90 bg-white hover:bg-[#f8edf5] text-stone-700 hover:text-[#7b2d8e] text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 text-stone-500 group-hover:-translate-x-0.5 group-hover:text-[#7b2d8e] transition-transform" />
            <span>Back to Cart</span>
          </Link>

          <nav aria-label="Breadcrumb" className="text-xs text-stone-400 hidden sm:flex items-center gap-1.5">
            <Link href="/" className="hover:text-[#7b2d8e] transition-colors">Home</Link>
            <span>/</span>
            <Link href="/cart" className="hover:text-[#7b2d8e] transition-colors">Cart</Link>
            <span>/</span>
            <span className="text-[#7b2d8e] font-semibold">Checkout</span>
          </nav>
        </div>

        {/* ── Step Indicator ── */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {/* Step 1 – Cart (Completed) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shadow-md">
              <Check className="w-5 h-5" strokeWidth={3} />
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Cart
            </span>
            <span className="text-[9px] text-stone-400">Completed</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-[#7b2d8e] -mt-5" />

          {/* Step 2 – Payment (Active) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center text-sm font-bold shadow-md ring-4 ring-[#f8edf5]">
              2
            </div>
            <span className="text-[10px] font-semibold text-[#7b2d8e] mt-1.5">
              Payment
            </span>
            <span className="text-[9px] text-[#7b2d8e] font-medium">Active</span>
          </div>
          <div className="w-8 xs:w-16 sm:w-24 h-0.5 bg-stone-300 -mt-5" />

          {/* Step 3 – Delivery (Pending / Process Complete) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full border-2 border-stone-300 bg-white text-stone-400 flex items-center justify-center text-sm font-bold shadow-sm">
              3
            </div>
            <span className="text-[10px] font-semibold text-stone-400 mt-1.5">
              Delivery
            </span>
            <span className="text-[9px] text-stone-300">Pending</span>
          </div>
        </div>

        {/* ── Page Heading ── */}
        <div className="text-center mb-10">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#2d1238] tracking-tight">
            Secure Checkout
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-2">
            A few final details, then goodness is on its way.
          </p>
        </div>

        {/* ── Main Content Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* ═══════ LEFT COLUMN ═══════ */}
          <div className="lg:col-span-7 space-y-6">
            {/* ── Payment Method ── */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-card p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center">
                  <CreditCard className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#2d1238]">
                    Payment method
                  </h2>
                  <p className="text-xs text-stone-500">
                    Choose your preferred payment method
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {PAYMENT_METHODS.map((method) => {
                  const isSelected = selectedPayment === method.id;
                  return (
                    <button
                      key={method.id}
                      onClick={() => setSelectedPayment(method.id)}
                      className={`w-full text-left rounded-xl border-2 px-5 py-4 transition-all duration-200 ${
                        isSelected
                          ? "border-[#7b2d8e] bg-[#fcf9fd] shadow-sm"
                          : "border-stone-150 bg-white hover:border-stone-300 hover:bg-stone-50/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Radio circle */}
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "border-[#7b2d8e] bg-[#7b2d8e]"
                                : "border-stone-300"
                            }`}
                          >
                            {isSelected && (
                              <div className="w-2 h-2 rounded-full bg-white" />
                            )}
                          </div>

                          {/* Icon */}
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "bg-[#7b2d8e] text-white"
                                : "bg-stone-100 text-stone-500"
                            }`}
                          >
                            <method.icon className="w-4.5 h-4.5" />
                          </div>

                          {/* Text */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-[#2d1238]">
                                {method.title}
                              </span>
                              {method.recommended && (
                                <span className="px-2 py-0.5 rounded-full bg-[#7b2d8e] text-white text-[9px] font-bold uppercase tracking-wider">
                                  Recommended
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              {method.subtitle}
                            </p>
                          </div>
                        </div>

                        {/* Payment badges */}
                        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                          {method.badges.map((badge) => (
                            <span
                              key={badge.label}
                              className={`px-2 py-1 rounded-md border text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {badge.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* No COD / Prepaid Notice */}
              <div className="mt-3.5 p-3 rounded-xl bg-[#fdf7f9] border border-[#f0dcea] flex items-center gap-2.5 text-xs text-stone-600">
                <ShieldCheck className="w-4 h-4 text-[#7b2d8e] shrink-0" />
                <span><strong>Prepaid Orders Only:</strong> Cash on Delivery (COD) is not available. Pay securely using UPI, Cards or Net Banking.</span>
              </div>
            </div>

            {/* ── Billing Details ── */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-card p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-9 h-9 rounded-xl bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center">
                  <FileText className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-lg font-bold text-[#2d1238]">
                      Billing details
                    </h2>
                    {lookingUpCustomer && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7b2d8e] bg-[#f8edf5] px-2 py-0.5 rounded-full animate-pulse">
                        <Loader2 className="w-3 h-3 animate-spin" /> Checking account...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    {currentUser
                      ? "Saved account details for your order (2nd+ order autofilled)"
                      : "Create your account once with your first order"}
                  </p>
                </div>
              </div>

              {/* ── Logged In Account Badge (Returning Customer - Flipkart/Meesho Style) ── */}
              {currentUser ? (
                <div className="bg-[#f5eff7] border-2 border-[#7b2d8e]/30 rounded-2xl p-4 sm:p-4.5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e]">Returning Customer (Autofilled)</p>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">Active</span>
                      </div>
                      <p className="text-sm font-bold text-[#2d1238] truncate">{currentUser.name || fullName}</p>
                      <p className="text-xs text-stone-500 truncate">{phone ? `+91 ${phone} • ` : ""}{email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.removeItem("zuhi_user");
                        localStorage.removeItem("last_order_customer");
                      } catch {}
                      setCurrentUser(null);
                      setFullName("");
                      setPhone("");
                      setEmail("");
                      setAddress("");
                      setAutoFillSuccess("");
                    }}
                    className="text-xs text-stone-500 hover:text-red-600 font-semibold underline self-start sm:self-center cursor-pointer shrink-0"
                  >
                    Change Account
                  </button>
                </div>
              ) : (
                /* ── Fast Checkout Notice (Auto-fills by email/phone; 1st-time optional password below) ── */
                <div className="bg-gradient-to-r from-emerald-50/90 to-amber-50/70 border-2 border-[#7b2d8e]/25 rounded-2xl p-4 sm:p-5 mb-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#7b2d8e] text-white flex items-center justify-center shrink-0">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#7b2d8e]">Fast Checkout</p>
                        <p className="text-xs text-stone-600 mt-0.5">
                          Enter your email or mobile number — if you&apos;ve ordered before, your details auto-fill instantly!
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Autofill Notification Banner */}
              {autoFillSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 mb-4 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-medium">{autoFillSuccess}</span>
                </div>
              )}

              <div className="space-y-4">
                {/* Full name + Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      Full name <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                        placeholder="Enter your full name"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      Email address <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEmail(val);
                          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                            checkExistingCustomer(val);
                          }
                        }}
                        onBlur={() => {
                          if (email.trim()) checkExistingCustomer(email);
                        }}
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                        placeholder="Enter your email address"
                      />
                    </div>
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Phone number <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <span className="absolute left-10 top-1/2 -translate-y-1/2 text-sm text-stone-500 font-medium">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                        setPhone(val);
                        if (val.length === 10) {
                          checkExistingCustomer(val);
                        }
                      }}
                      onBlur={() => {
                        if (phone.length === 10) {
                          checkExistingCustomer(phone);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (
                          phone.length >= 10 &&
                          !["Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab"].includes(e.key) &&
                          !e.ctrlKey &&
                          !e.metaKey
                        ) {
                          e.preventDefault();
                        }
                      }}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 10);
                        setPhone(pasted);
                      }}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      inputMode="numeric"
                      className="w-full pl-20 pr-4 py-3 rounded-xl border border-stone-200 text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                      placeholder="10-digit mobile number"
                    />
                  </div>
                  {phone && phone.length > 0 && phone.length < 10 && (
                    <p className="text-[11px] text-amber-600 mt-1">
                      Must be 10 digits ({phone.length}/10)
                    </p>
                  )}
                </div>

                {/* WhatsApp consent (unticked by default) */}
                <label className="flex items-start gap-2.5 text-xs text-stone-600 leading-relaxed cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={waOptIn}
                    onChange={(e) => setWaOptIn(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#663a8b] shrink-0"
                  />
                  <span>
                    Send my order updates and Zuhi offers on <b className="text-[#128C7E]">WhatsApp</b>. Max 2 offers a week, reply STOP anytime.
                  </span>
                </label>

                {/* Delivery State + City + PIN code */}
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Delivery State <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={deliveryState}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      setDeliveryState(nextState);
                      setShippingState(nextState);
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                  >
                    <option value="">-- Select Delivery State --</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      City <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value.slice(0, 80))}
                      placeholder="Enter your city"
                      autoComplete="address-level2"
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      PIN code <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="6-digit PIN code"
                      autoComplete="postal-code"
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                    />
                  </div>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1.5 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#7b2d8e] shrink-0" />
                    <span>
                      {!deliveryState.trim()
                        ? "Please select your Delivery State to see shipping charges & courier"
                        : checkoutShipping.zone === "tamil_nadu"
                        ? `Tamil Nadu: Dispatched via ${checkoutShipping.courier} • ${checkoutShipping.estimatedDays}`
                        : `Other States: Dispatched via ${checkoutShipping.courier} • ${checkoutShipping.estimatedDays}`}
                      {deliveryState.trim() && checkoutShipping.isFree ? " • Free Shipping unlocked!" : ""}
                    </span>
                  </p>
                </div>

                {/* Address */}
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                    Billing address <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3.5 w-4 h-4 text-stone-400" />
                    <textarea
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      rows={3}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all resize-none"
                      placeholder="House / Flat no, Street address, Landmark, City, State, PIN code"
                    />
                  </div>
                </div>

                {/* Account Password (Only for 1st-time new customers) */}
                {!currentUser && !existingAccountFound && (
                  <div className="pt-2 border-t border-stone-150">
                    <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                      Create Account Password <span className="text-stone-400 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-10 pr-10 py-3 rounded-xl border border-stone-200 text-sm text-[#2d1238] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 focus:border-[#7b2d8e] transition-all"
                        placeholder="Optional – min 6 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-1">
                      Skip this to order as a guest. Add a password to see your order history, Zuhi Petals and 1-click checkout next time.
                    </p>
                  </div>
                )}

                {/* Same as delivery checkbox */}
                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div
                    className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-colors ${
                      sameAsDelivery
                        ? "bg-[#7b2d8e] border-[#7b2d8e]"
                        : "border-stone-300 bg-white group-hover:border-stone-400"
                    }`}
                  >
                    {sameAsDelivery && (
                      <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                    )}
                  </div>
                  <span className="text-sm text-stone-600">
                    Billing address same as delivery
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* ═══════ RIGHT COLUMN – Order Summary ═══════ */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-stone-100 shadow-card p-6 sm:p-8 lg:sticky lg:top-28 space-y-5">
              {/* Title */}
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center">
                  <ShoppingBag className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#2d1238]">
                    Order summary
                  </h2>
                  <p className="text-xs text-stone-500">
                    {itemCount} items in your cart
                  </p>
                </div>
              </div>

              {/* Items list */}
              <div className="divide-y divide-stone-100">
                {orderItems.map((item) => (
                  <div key={item.key || item.id} className="flex items-center gap-3 py-4">
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-cream-50 border border-stone-100 shrink-0">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover"
                        sizes="64px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-serif font-bold text-sm text-[#2d1238] truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-stone-500">{item.weight}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="font-bold text-sm text-[#2d1238]">
                        ₹{item.price * item.quantity}
                      </span>
                      <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden bg-white">
                        <button
                          onClick={() =>
                            isRealCart
                              ? updateQuantity(item.id, item.quantity - 1, item.weight)
                              : updateDemoQty(item.id, -1)
                          }
                          className="px-2 py-1 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2 font-bold text-xs text-[#2d1238] min-w-[24px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            isRealCart
                              ? updateQuantity(item.id, item.quantity + 1, item.weight)
                              : updateDemoQty(item.id, 1)
                          }
                          className="px-2 py-1 text-stone-500 hover:bg-stone-100 hover:text-[#7b2d8e] transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Promo / Coupon Code Input */}
              <div className="border-t border-stone-100 pt-4">
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  Have a discount coupon?
                </label>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      Coupon <span className="font-mono font-bold uppercase">{appliedCoupon}</span> applied! Saved ₹{discount}
                    </p>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-xs font-bold text-red-600 hover:text-red-700 underline cursor-pointer shrink-0 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                      <input
                        type="text"
                        placeholder="e.g. ZUHI50, MODEST10"
                        value={couponCode}
                        onChange={(e) => {
                          setCouponCode(e.target.value.toUpperCase());
                          setCouponError("");
                        }}
                        className="w-full pl-9 pr-3 py-2.5 min-h-[44px] text-xs font-mono font-bold uppercase rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:border-[#7b2d8e] focus:bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      disabled={validatingCoupon || !couponCode.trim()}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer flex items-center justify-center shrink-0"
                    >
                      {validatingCoupon ? "..." : "Apply"}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-xs text-red-600 font-medium mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {couponError}
                  </p>
                )}
              </div>

              {/* Totals */}
              <div className="border-t border-stone-100 pt-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#2d1238]">
                    ₹{calcSubtotal}
                  </span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <div>
                    <span>Delivery Charges</span>
                    <span className="block text-[11px] text-stone-400">
                      {checkoutShipping.courier} • {checkoutShipping.estimatedDays}
                    </span>
                  </div>
                  <span className="font-semibold text-[#2d1238]">
                    {deliveryCharge === 0 ? (
                      <span className="text-[#7b2d8e] font-bold">FREE</span>
                    ) : (
                      `₹${deliveryCharge}`
                    )}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#7b2d8e]">
                    <span className="font-semibold flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" /> Discount {appliedCoupon ? `(${appliedCoupon})` : ""}
                    </span>
                    <span className="font-semibold">− ₹{discount}</span>
                  </div>
                )}
              </div>

              {/* Grand Total */}
              <div className="border-t border-stone-200 pt-4 flex justify-between items-baseline">
                <span className="font-bold text-base text-[#2d1238]">
                  Grand Total
                </span>
                <span className="font-bold text-3xl text-[#2d1238]">
                  ₹{grandTotal}
                </span>
              </div>

              {/* Error Alert */}
              {formError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Minimum Order Value Warning Card */}
              {isBelowMinOrder && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-900 text-xs sm:text-sm font-medium space-y-1.5 shadow-xs">
                  <div className="flex items-center gap-2 font-bold text-amber-950">
                    <AlertCircle className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                    <span>Minimum Order Value is ₹400</span>
                  </div>
                  <p className="text-amber-800 text-xs leading-relaxed">
                    Your current subtotal is <strong>₹{calcSubtotal}</strong>. A minimum order value of ₹400 is required to checkout. Please add items worth <strong>₹{amountNeeded}</strong> more to place your order.
                  </p>
                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-1 font-bold text-[#7b2d8e] hover:text-[#5e2170] underline text-xs pt-1 cursor-pointer"
                  >
                    ← Browse Shop & Add More Items
                  </Link>
                </div>
              )}

              {/* Pay / Place Order button */}
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={submitting || isBelowMinOrder}
                className="w-full py-4 min-h-[48px] px-4 rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-semibold text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 group cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed text-center break-words"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Placing your order...</span>
                  </>
                ) : isBelowMinOrder ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Minimum Order ₹400 Required (Add ₹{amountNeeded} more)</span>
                  </>
                ) : !currentUser ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{password ? "Create Account & Pay" : "Pay"} ₹{grandTotal}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 group-hover:animate-pulse" />
                    <span>Pay ₹{grandTotal} Securely</span>
                  </>
                )}
              </button>

              {/* Security notice */}
              <div className="flex items-center justify-center gap-2 text-stone-400 text-xs">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Your payment details are encrypted and secure.</span>
              </div>

              {/* Trust badges */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-stone-100">
                {[
                  { icon: Shield, label: "Safe\npayments" },
                  { icon: Package, label: "Carefully\npacked" },
                  { icon: Sparkles, label: "Quality\nfabric" },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center text-center p-3 rounded-xl border border-stone-100 bg-stone-50/50"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center mb-1.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-semibold text-stone-600 whitespace-pre-line leading-tight">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ExitIntentModal open={exitOpen} onStay={handleStay} onExit={handleExit} />
    </section>
  );
}
