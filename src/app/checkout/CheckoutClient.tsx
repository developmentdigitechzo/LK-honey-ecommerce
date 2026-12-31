"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Headphones, Leaf, Lock, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Banner } from "@astryxdesign/core/Banner";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Spinner } from "@astryxdesign/core/Spinner";
import type { CartItem, CustomerDetails } from "@/types";
import { BRAND } from "@/config/brand";
import { INDIAN_STATES } from "@/lib/shipping";
import { LK_HEX } from "@/theme/tokens";
import { useCart } from "@/context/CartContext";
import { trackInitiateCheckout, trackPurchase } from "@/lib/meta-pixel";
import { GIFT_NOTE_MAX } from "@/lib/gift-note";
import { formatINR } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { PageContainer } from "@/components/shop/StorePage";
import { BuyBar } from "@/components/shop/BuyBar";
import { EmptyCart } from "@/components/shop/EmptyCart";
import { ProductImage } from "@/components/shop/ProductImage";
import { getAvailability } from "@/lib/catalog";
import { CouponBox } from "@/components/shop/CouponBox";
import { OrderTotals } from "@/components/shop/OrderTotals";
import { readSavedCoupon, saveCoupon, useQuote } from "@/components/shop/useShop";
import {
  STORAGE_KEYS,
  createRazorpayOrder,
  isEmail,
  isIndianMobile,
  isPincode,
  newAttemptKey,
  phoneDigits,
  placeCodOrder,
  postOptIn,
  toLinePayload,
  verifyPayment,
  type ApiError,
} from "@/components/shop/shop-api";
import { saveConfirmation } from "@/components/shop/confirmation";

type Form = {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};
type Field = keyof Form;
type CheckoutStep = 1 | 2 | 3 | 4;
const STEP_LABELS = ["Contact", "Address", "Delivery", "Payment"] as const;
type Errors = Partial<Record<Field, string>>;

const EMPTY: Form = { fullName: "", phone: "", email: "", address: "", city: "", state: "", pincode: "" };

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.fullName.trim()) e.fullName = "Enter your full name.";
  else if (f.fullName.trim().length > 150) e.fullName = "Please use a shorter name.";
  if (!isIndianMobile(f.phone)) e.phone = "Enter a valid 10-digit mobile number.";
  if (!isEmail(f.email)) e.email = "Enter a valid email address.";
  if (f.address.trim().length < 5) e.address = "Enter your house number, street and area.";
  if (f.city.trim().length < 2) e.city = "Enter your town or city.";
  if (!f.state) e.state = "Choose your state.";
  if (!isPincode(f.pincode)) e.pincode = "Enter a valid 6-digit PIN code.";
  return e;
}

const CONTACT: Field[] = ["fullName", "phone", "email"];
const ADDRESS: Field[] = ["address", "city", "state", "pincode"];

type PayState =
  | { kind: "idle" }
  | { kind: "busy"; step: string }
  | {
      kind: "error";
      message: string;
      whatsapp?: boolean;
      /** Offer a "Review your cart" link (stock or availability changed). */
      reviewCart?: boolean;
      /** "warning" for things the shopper should simply re-check (price changed, coupon removed). */
      tone?: "warning";
    }
  /** Razorpay took the payment but we could not confirm it yet: keep the details and let the shopper retry. */
  | { kind: "verify_failed"; paymentId: string; message: string }
  | { kind: "dismissed" };

type PaymentResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
const PENDING_VERIFY_KEY = "lk_pending_verify";
const DRAFT_KEY = "lk_checkout_draft";
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const isTransient = (e: ApiError) => e.status === 0 || e.status >= 500 || e.status === 429;

declare global {
  interface Window {
    Razorpay?: any;
  }
}

let razorpayScript: Promise<boolean> | null = null;
function loadRazorpay(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!razorpayScript) {
    razorpayScript = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.async = true;
      s.onload = () => resolve(!!window.Razorpay);
      s.onerror = () => {
        razorpayScript = null;
        resolve(false);
      };
      document.body.appendChild(s);
    });
  }
  return razorpayScript;
}

function SectionCard({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-champagne-500/55 border-t-4 border-t-honey bg-gradient-to-br from-white/95 via-cream/95 to-honey-tint/35 p-5 shadow-med sm:p-7" aria-labelledby={`co-step-${n}`}>
      <div className="flex items-center justify-between gap-3 border-b border-champagne-500/55 pb-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-base font-extrabold text-white shadow-low ring-4 ring-honey-tint" style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}>{n}</span>
          <Heading level={2} id={`co-step-${n}`} className="lk-display-4 text-leaf-950">
            {title}
          </Heading>
        </div>
        {done && (
          <span className="flex items-center gap-1 rounded-full bg-leaf-50 px-3 py-1 text-success-text">
            <Check size={18} aria-hidden />
            <Text size="sm" color="inherit">Done</Text>
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function SummaryItems({ cart, unit }: { cart: CartItem[]; unit: (i: CartItem) => number }) {
  return (
    <ul className="flex flex-col gap-3">
      {cart.map((i) => (
        <li key={`${i.product.id}-${i.selectedWeight}`} className="flex items-center gap-3">
          <span className="relative size-14 shrink-0 overflow-hidden rounded-element border border-border">
            <ProductImage src={i.product.image} slug={i.product.slug} name={i.product.name} sizes="56px" />
            <span className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs font-bold text-cream">{i.quantity}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <Text size="sm" weight="semibold" maxLines={1}>
              {i.product.name}
            </Text>
            <Text size="sm" color="secondary">
              {i.selectedWeight || i.product.weight}
            </Text>
          </span>
          {getAvailability(i.product, i.selectedWeight || i.product.weight || null).purchasable ? (
            <Text size="sm" weight="semibold" hasTabularNumbers>
              {formatINR(unit(i) * i.quantity)}
            </Text>
          ) : (
            <Text size="sm" color="secondary">
              Not available
            </Text>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CheckoutClient() {
  const router = useRouter();
  const { cart, isHydrated, subtotal, getItemUnitPrice, unavailableItems, settings, clearCart, removeFromCart, showToast, syncWithCatalogue } = useCart();
  const [form, setForm] = useState<Form>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [waOptIn, setWaOptIn] = useState(false);
  const [refillOptIn, setRefillOptIn] = useState(false);
  const [isGift, setIsGift] = useState(false);
  const [giftNote, setGiftNote] = useState("");
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [method, setMethod] = useState<"online" | "cod">("online");
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);
  const [coupon, setCoupon] = useState("");
  const [saved, setSaved] = useState<{ name?: string; phone?: string; email?: string; address?: string } | null>(null);
  const [pay, setPay] = useState<PayState>({ kind: "idle" });
  const inFlight = useRef(false);
  const rzpCache = useRef<{ key: string; orderId: string; amount: number; keyId: string; total: number } | null>(null);
  const done = useRef(false);
  /** One id per checkout attempt (COD double-submit / retry protection). Renewed only when the payload changes or after success. */
  const attempt = useRef<{ key: string; sig: string } | null>(null);
  const paidResp = useRef<PaymentResponse | null>(null);
  const beganCheckout = useRef(false);
  const draftLoaded = useRef(false);
  const payMessage = useRef<HTMLDivElement>(null);

  // On a phone the pay button is pinned at the bottom: bring the payment message it caused into view.
  useEffect(() => {
    if (pay.kind === "idle" || pay.kind === "busy") return;
    if (pay.kind === "error" && pay.message === "Please fix the highlighted fields.") return; // the first bad field is focused instead
    if (window.matchMedia("(max-width: 1023px)").matches) payMessage.current?.scrollIntoView({ block: "center" });
  }, [pay]);

  useEffect(() => {
    if (!draftLoaded.current || done.current) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ form, giftNote: isGift ? giftNote : "" }));
    } catch {}
  }, [form, giftNote, isGift]);

  const codEnabled = settings?.codEnabled === true;
  useEffect(() => {
    if (!codEnabled && method === "cod") setMethod("online");
  }, [codEnabled, method]);

  /* prefill: signed-in customer (server session) first, else the last contact used in this browser */
  useEffect(() => {
    setCoupon(readSavedCoupon());
    try {
      const last = JSON.parse(localStorage.getItem(STORAGE_KEYS.checkoutContact) || "null");
      if (last && typeof last === "object") setForm((f) => ({ ...f, ...pick(last) }));
    } catch {}
    // A refresh must not lose what was typed: the unfinished form is kept for this tab only (sessionStorage).
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (draft && typeof draft === "object") {
        setForm((f) => ({ ...f, ...pick(draft.form || {}) }));
        if (typeof draft.giftNote === "string" && draft.giftNote) {
          setIsGift(true);
          setGiftNote(draft.giftNote.slice(0, 300));
        }
      }
    } catch {}
    draftLoaded.current = true;
    // Only ask the server when this browser has signed in before (avoids a 401 round-trip for guests).
    let signedIn = false;
    try {
      signedIn = !!localStorage.getItem(STORAGE_KEYS.user);
    } catch {}
    if (!signedIn) return;
    fetch("/api/customers/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const c = d?.success ? d.customer : null;
        if (!c) return;
        setSaved({ name: c.name, phone: c.phone, email: c.email, address: c.address });
        setForm((f) => ({
          ...f,
          fullName: f.fullName || c.name || "",
          email: f.email || c.email || "",
          phone: f.phone || phoneDigits(c.phone || ""),
        }));
      })
      .catch(() => {});
  }, []);

  const errors = useMemo(() => validate(form), [form]);
  const fieldError = (k: Field) => serverErrors[k] || ((submitted || touched[k]) && errors[k]) || undefined;
  const status = (k: Field) => {
    const m = fieldError(k);
    return m ? { type: "error" as const, message: m } : undefined;
  };
  const set = (k: Field) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (serverErrors[k]) setServerErrors((e) => ({ ...e, [k]: undefined }));
  };
  const blur = (k: Field) => () => setTouched((t) => ({ ...t, [k]: true }));
  const openStep = (step: CheckoutStep) => {
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const continueTo = (fields: Field[], step: CheckoutStep) => {
    setTouched((current) => {
      const next = { ...current };
      fields.forEach((field) => { next[field] = true; });
      return next;
    });
    const firstInvalid = fields.find((field) => errors[field]);
    if (firstInvalid) {
      const field = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"] input, [data-field="${firstInvalid}"] textarea, [data-field="${firstInvalid}"] button`);
      field?.focus();
      field?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    openStep(step);
  };
  const contactDone = CONTACT.every((k) => !errors[k]);
  const addressDone = ADDRESS.every((k) => !errors[k]);

  const phone = phoneDigits(form.phone);
  const { state: quoteState, refresh } = useQuote(cart, {
    couponCode: coupon || undefined,
    state: form.state || undefined,
    phone: phone.length === 10 ? phone : undefined,
    email: isEmail(form.email) ? form.email.trim() : undefined,
    paymentMethod: method,
    enabled: isHydrated && unavailableItems.length === 0,
  });
  const quote = quoteState.status === "ready" ? quoteState.quote : undefined;

  // A coupon that stops applying is dropped, and the shopper is told (the total changes when it goes).
  useEffect(() => {
    if (quoteState.status === "error" && quoteState.error.code === "coupon" && coupon) {
      showToast("Coupon removed", `${coupon} was removed. ${quoteState.error.error || "It no longer applies to this order."}`.slice(0, 200), undefined, "info");
      setCoupon("");
      saveCoupon("");
    }
  }, [quoteState, coupon, showToast]);

  // begin_checkout (Meta InitiateCheckout): once per visit, when there is something to buy.
  useEffect(() => {
    if (!isHydrated || beganCheckout.current || cart.length === 0) return;
    beganCheckout.current = true;
    trackInitiateCheckout(
      cart.map((i) => ({ id: i.product.id, name: `${i.product.name} (${i.selectedWeight || i.product.weight})`, price: getItemUnitPrice(i), quantity: i.quantity })),
      subtotal
    );
  }, [isHydrated, cart, getItemUnitPrice, subtotal]);

  // Resume: Razorpay took a payment earlier but confirming it failed (page closed / offline). Offer the retry again.
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(PENDING_VERIFY_KEY) || "null");
      if (d?.resp?.razorpay_payment_id && d?.resp?.razorpay_order_id && d?.resp?.razorpay_signature) {
        paidResp.current = d.resp;
        setPay({
          kind: "verify_failed",
          paymentId: d.resp.razorpay_payment_id,
          message: "We could not finish confirming your last payment. Your money is safe. Please try again.",
        });
      }
    } catch {}
  }, []);

  if (!isHydrated) {
    return (
      <PageContainer>
        <div className="flex justify-center py-24" aria-busy>
          <Spinner size="lg" label="Loading checkout" />
        </div>
      </PageContainer>
    );
  }
  if (cart.length === 0 && !done.current) {
    return (
      <PageContainer narrow>
        <EmptyCart headingLevel={1} />
      </PageContainer>
    );
  }

  const customer = (): CustomerDetails => ({
    fullName: form.fullName.trim(),
    phone,
    email: form.email.trim(),
    address: form.address.trim(),
    city: form.city.trim(),
    state: form.state,
    pincode: form.pincode.replace(/\D/g, ""),
  });

  const succeed = (orderId: string, total: number, paymentMethod: string, pixelOrderId: string = orderId) => {
    done.current = true;
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    attempt.current = null; // the next checkout gets a fresh id
    paidResp.current = null;
    try {
      sessionStorage.removeItem(PENDING_VERIFY_KEY);
    } catch {}
    const c = customer();
    try {
      // Prefill for next time on this device (no street address stored).
      const { address: _a, ...prefill } = c;
      localStorage.setItem(STORAGE_KEYS.checkoutContact, JSON.stringify(prefill));
    } catch {}
    // WhatsApp consent: only what the shopper ticked (both boxes start unticked).
    if (waOptIn) postOptIn({ phone: c.phone, name: c.fullName, email: c.email, source: "checkout" }).catch(() => {});
    if (refillOptIn) postOptIn({ phone: c.phone, name: c.fullName, email: c.email, source: "refill_reminder" }).catch(() => {});
    try {
      trackPurchase(
        pixelOrderId,
        cart.map((i) => ({ id: i.product.id, name: `${i.product.name} (${i.selectedWeight || i.product.weight})`, price: getItemUnitPrice(i), quantity: i.quantity })),
        total
      );
    } catch {}
    saveConfirmation({
      id: orderId,
      total,
      paymentMethod,
      contact: c.phone,
      items: cart.map((i) => ({ name: i.product.name, weight: i.selectedWeight || i.product.weight, quantity: i.quantity })),
    });
    saveCoupon("");
    clearCart();
    router.replace(`/order-confirmation?id=${encodeURIComponent(orderId)}`);
  };

  /** Confirms a payment Razorpay already took. A temporary failure is retried a few times, then offered as a button. */
  const confirmPayment = async (resp: PaymentResponse) => {
    paidResp.current = resp;
    try {
      sessionStorage.setItem(PENDING_VERIFY_KEY, JSON.stringify({ resp, at: Date.now() }));
    } catch {}
    inFlight.current = true;
    setPay({ kind: "busy", step: "Confirming your payment…" });
    try {
      let v = await verifyPayment(resp);
      for (const delay of [800, 2000, 4000]) {
        if (v.ok || !isTransient(v)) break;
        await wait(delay);
        v = await verifyPayment(resp);
      }
      if (v.ok) {
        succeed(v.order.id, v.order.totalAmount, "Online (Razorpay)", resp.razorpay_order_id);
        return;
      }
      if (isTransient(v)) {
        setPay({ kind: "verify_failed", paymentId: resp.razorpay_payment_id, message: "We could not confirm your payment just yet. Your money is safe: please try again." });
      } else {
        // The server answered and said no (signature / checkout not found): retrying will not help, a person must look.
        try {
          sessionStorage.removeItem(PENDING_VERIFY_KEY);
        } catch {}
        setPay({
          kind: "error",
          message: `${v.error} Payment ID: ${resp.razorpay_payment_id}. Please do not pay again; contact us and we will sort it out.`,
          whatsapp: true,
        });
      }
    } finally {
      inFlight.current = false;
    }
  };

  /** Turns a server refusal into the right message and the right next step (S-02, S-16). */
  const explain = (r: ApiError) => {
    const code = r.code || "";
    if (code === "invalid_state") {
      setCurrentStep(2);
      setSubmitted(true);
      setServerErrors((e) => ({ ...e, state: r.error }));
      setPay({ kind: "error", message: r.error });
      document.querySelector<HTMLElement>('[data-field="state"] button, [data-field="state"] input')?.focus();
      return;
    }
    if (code === "coupon") {
      const gone = coupon;
      setCoupon("");
      saveCoupon("");
      refresh();
      setPay({ kind: "error", tone: "warning", message: `${gone ? `Coupon ${gone}` : "Your coupon"} could not be applied and was removed. Please check your total, then place the order again.` });
      return;
    }
    if (code === "cod_open_limit") {
      setMethod("online");
      setPay({ kind: "error", message: "You have several cash-on-delivery orders waiting. Please pay online instead, or message us and we will help.", whatsapp: true });
      return;
    }
    if (r.status === 409 && r.data && typeof r.data.total === "number") {
      refresh();
      setPay({ kind: "error", tone: "warning", message: `Prices were updated. Your new total is ${formatINR(r.data.total)}. Please review it and pay again.` });
      return;
    }
    if (["insufficient_stock", "not_found", "max_qty", "out_of_stock", "not_published", "no_variant", "enquiry_only"].includes(code) || r.status === 409) {
      refresh();
      syncWithCatalogue().catch(() => {});
      setPay({ kind: "error", message: r.error, reviewCart: true });
      return;
    }
    if (r.status === 409) refresh();
    setPay({ kind: "error", message: r.error, whatsapp: r.status === 503 || r.status === 502 });
  };

  const placeOrder = async () => {
    if (inFlight.current) return; // double-click guard
    setSubmitted(true);
    const firstBad = (Object.keys(errors) as Field[])[0];
    if (firstBad) {
      const el = document.querySelector<HTMLElement>(`[data-field="${firstBad}"] input, [data-field="${firstBad}"] textarea, [data-field="${firstBad}"] button`);
      el?.focus();
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      setPay({ kind: "error", message: "Please fix the highlighted fields." });
      return;
    }
    if (unavailableItems.length) {
      setPay({ kind: "error", message: "Some items are no longer available. Please update your cart.", reviewCart: true });
      return;
    }
    if (!quote) {
      setPay({ kind: "error", message: quoteState.status === "error" ? quoteState.error.error : "Still calculating your total. Please try again in a moment." });
      return;
    }

    inFlight.current = true;
    const items = toLinePayload(cart);
    const c = customer();
    const note = isGift ? giftNote.trim() : "";
    // The id of this attempt stays the same for retries of the SAME order; a changed cart / details / coupon / note starts a new one.
    const sig = JSON.stringify({ c, items, coupon, note, method });
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { key: newAttemptKey(), sig };
    try {
      if (method === "cod") {
        setPay({ kind: "busy", step: "Placing your order…" });
        const r = await placeCodOrder({ customer: c, items, couponCode: coupon || undefined, expectedTotal: quote.total, giftNote: note || undefined, idempotencyKey: attempt.current.key });
        if (!r.ok) {
          explain(r);
          return;
        }
        succeed(r.order.id, r.order.totalAmount, "Cash on Delivery");
        return;
      }

      setPay({ kind: "busy", step: "Starting secure payment…" });
      const key = JSON.stringify({ c, items, coupon, note, total: quote.total });
      let rz = rzpCache.current?.key === key ? rzpCache.current : null;
      if (!rz) {
        const r = await createRazorpayOrder({ customer: c, items, couponCode: coupon || undefined, expectedTotal: quote.total, giftNote: note || undefined });
        if (!r.ok) {
          explain(r);
          return;
        }
        if (!r.key_id) {
          setPay({ kind: "error", message: "Online payment is not set up yet. Please contact us on WhatsApp to place your order.", whatsapp: true });
          return;
        }
        rz = { key, orderId: r.order_id, amount: r.amount, keyId: r.key_id, total: r.total };
        rzpCache.current = rz;
      }

      const loaded = await loadRazorpay();
      if (!loaded) {
        setPay({ kind: "error", message: "Could not load the payment window. Check your connection and try again." });
        return;
      }

      let paid: PaymentResponse | null = null;
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        const rzp = new window.Razorpay({
          key: rz!.keyId,
          amount: rz!.amount,
          currency: "INR",
          name: BRAND.name,
          description: `Order of ${cart.length} item${cart.length === 1 ? "" : "s"}`,
          order_id: rz!.orderId,
          prefill: { name: c.fullName, email: c.email, contact: c.phone },
          theme: { color: LK_HEX.ink },
          handler: (resp: PaymentResponse) => {
            settled = true;
            paid = resp;
            resolve();
          },
          modal: {
            ondismiss: () => {
              if (!settled) setPay({ kind: "dismissed" });
              finish();
            },
          },
        });
        rzp.on("payment.failed", (resp: any) => {
          setPay({ kind: "error", message: resp?.error?.description || "The payment failed. No money was taken. Please try again." });
        });
        rzp.open();
      });
      // Money was taken: confirm it (with retries) outside the Razorpay callback so a failure keeps the details.
      if (paid) {
        inFlight.current = false;
        await confirmPayment(paid);
      }
    } finally {
      inFlight.current = false;
      setPay((p) => (p.kind === "busy" && !done.current ? { kind: "idle" } : p));
    }
  };

  const busy = pay.kind === "busy";
  const total = quote?.total;
  const payLabel = busy ? pay.step : method === "cod" ? "Place order" : total !== undefined ? `Pay ${formatINR(total)}` : "Pay now";
  const stepStatus = busy ? pay.step : `Step ${currentStep} of 4: ${STEP_LABELS[currentStep - 1].toLowerCase()}`;
  const activeStepIndex = currentStep - 1;

  const summary = (
    <div className="flex flex-col gap-4">
      <SummaryItems cart={cart} unit={getItemUnitPrice} />
      <CouponBox
        cart={cart}
        applied={coupon}
        discount={quote?.discount}
        contact={{ phone: phone.length === 10 ? phone : undefined, email: isEmail(form.email) ? form.email : undefined }}
        onChange={(c) => {
          setCoupon(c);
          saveCoupon(c);
        }}
      />
      <OrderTotals state={quoteState} onRetry={refresh} estimateSubtotal={subtotal} />
    </div>
  );

  return (
    <div
      className="min-h-full"
      style={{
        backgroundImage: "linear-gradient(color-mix(in srgb, var(--color-background-body) 65%, transparent), color-mix(in srgb, var(--color-background-body) 65%, transparent)), url('/images/nuts/Dreamy%20Honey%20Garden%20Bokeh%20Banner.webp')",
        backgroundAttachment: "fixed",
        backgroundPosition: "center",
        backgroundSize: "cover",
      }}
    >
    <PageContainer>
      <section className="relative isolate mb-5 min-h-[180px] overflow-hidden rounded-3xl border border-champagne-500/45 bg-cream shadow-low">
        <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" priority className="-z-20 object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-cream/92 via-cream/75 to-cream/35" />
        <div className="relative z-20 flex min-h-[180px] flex-col items-start justify-center gap-4 px-5 py-5 sm:px-7">
          <div>
            <span className="text-sm font-semibold uppercase tracking-[0.16em] text-honey-deep">Secure checkout</span>
            <Heading level={1} className="lk-display-1 mt-1 text-leaf-950">Checkout</Heading>
          </div>
        </div>
      </section>

      {unavailableItems.length > 0 && (
        <div role="alert" className="mb-5">
          <Banner
            status="warning"
            title="Some items in your cart can no longer be bought"
            description={`${unavailableItems.map((i) => `${i.product.name} (${i.selectedWeight || i.product.weight})`).join(", ")}. ${unavailableItems.some((i) => getAvailability(i.product, i.selectedWeight || i.product.weight || null).reason === "enquiry_only") ? "Its price is not set yet, so it cannot be ordered online; ask us on WhatsApp. " : ""}Remove ${unavailableItems.length === 1 ? "it" : "them"} to continue with the rest of your order.`}
            endContent={
              <span className="flex gap-2">
                <Button
                  label={unavailableItems.length === 1 ? "Remove item" : "Remove items"}
                  variant="secondary"
                  size="sm"
                  onClick={() => unavailableItems.forEach((i) => removeFromCart(i.product.id, i.selectedWeight || i.product.weight || undefined))}
                />
                <Button label="Fix in cart" variant="ghost" size="sm" href="/cart" as={Link} />
              </span>
            }
            collapsible={false}
          />
        </div>
      )}

      {/* progress */}
      <ol className="mb-7 flex items-start px-2 pb-2 pt-2 sm:px-5" aria-label="Checkout progress">
        {[
          { label: "Contact", ok: currentStep > 1 && contactDone },
          { label: "Address", ok: currentStep > 2 && addressDone },
          { label: "Delivery", ok: currentStep > 3 && contactDone && addressDone && !!quote },
          { label: "Payment", ok: false },
        ].map((s, i) => (
          <li key={s.label} aria-current={i === activeStepIndex ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
            {i > 0 && <span aria-hidden="true" className={`absolute left-0 right-1/2 top-5 h-0.5 ${i <= activeStepIndex ? "bg-leaf-700" : "bg-champagne-500/55"}`} />}
            {i < 3 && <span aria-hidden="true" className={`absolute left-1/2 right-0 top-5 h-0.5 ${i < activeStepIndex ? "bg-leaf-700" : "bg-champagne-500/55"}`} />}
            <span className={`relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold shadow-low ${s.ok ? "border-leaf-700 bg-leaf-700 text-white" : i === activeStepIndex ? "border-leaf-700 bg-leaf-700 text-white ring-4 ring-honey-tint" : "border-champagne-500/70 bg-cream text-leaf-900"}`} aria-hidden>
              {s.ok ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`text-xs sm:text-sm ${i === activeStepIndex ? "font-bold text-leaf-900" : s.ok ? "font-semibold text-ink" : "font-medium text-secondary"}`}>
              {s.label}
            </span>
            {i === activeStepIndex && <span aria-hidden="true" className="absolute -bottom-2 h-0.5 w-12 rounded-full bg-leaf-700 sm:w-16" />}
          </li>
        ))}
      </ol>

      {/* mobile order summary */}
      <div className="mb-5 rounded-3xl border border-champagne-500/45 bg-cream/95 px-4 py-3 shadow-low lg:hidden">
        <Collapsible
          defaultIsOpen={false}
          trigger={
            <span className="flex min-h-10 w-full items-center justify-between gap-2">
              <Text weight="semibold">Order summary</Text>
              <Text weight="bold" hasTabularNumbers>
                {total !== undefined ? formatINR(total) : formatINR(subtotal)}
              </Text>
            </span>
          }
        >
          <div className="pt-4">{summary}</div>
        </Collapsible>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10">
        <form
          id="checkout-form"
          className="flex min-w-0 flex-col gap-8 [&_[data-field]]:scroll-mb-32"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            placeOrder();
          }}
        >
          {currentStep === 1 && (
          <SectionCard n={1} title="Contact" done={contactDone}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2" data-field="fullName">
                <TextInput label="Full name" isRequired value={form.fullName} onChange={set("fullName")} onBlur={blur("fullName")} status={status("fullName")} autoComplete="name" width="100%" />
              </div>
              <div data-field="phone">
                <TextInput
                  type="tel"
                  label="Mobile number"
                  isRequired
                  description="10 digits, for delivery updates"
                  value={form.phone}
                  onChange={(v) => set("phone")(v.replace(/[^\d+\s-]/g, "").slice(0, 16))}
                  onBlur={blur("phone")}
                  status={status("phone")}
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  width="100%"
                />
              </div>
              <div data-field="email">
                <TextInput
                  type="email"
                  label="Email"
                  isRequired
                  description="For your order receipt"
                  value={form.email}
                  onChange={set("email")}
                  onBlur={blur("email")}
                  status={status("email")}
                  inputMode="email"
                  autoComplete="email"
                  width="100%"
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex flex-col gap-3">
                  <CheckboxInput
                    label="Send me order updates and offers on WhatsApp"
                    description={`From ${BRAND.name}. You can opt out any time.`}
                    value={waOptIn}
                    onChange={(c) => setWaOptIn(c)}
                  />
                  <CheckboxInput
                    label="Remind me when it's time to refill"
                    description={`A WhatsApp message from ${BRAND.name}. Reply STOP any time.`}
                    value={refillOptIn}
                    onChange={(c) => setRefillOptIn(c)}
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="button" label="Continue to address" variant="primary" size="lg" onClick={() => continueTo(CONTACT, 2)} />
            </div>
          </SectionCard>
          )}

          {currentStep === 2 && (
          <SectionCard n={2} title="Delivery address" done={addressDone}>
            {saved?.address && (
              <Button
                label="Use my saved address"
                variant="secondary"
                size="sm"
                onClick={() => setForm((f) => ({ ...f, address: saved.address || f.address }))}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2" data-field="address">
                <TextArea
                  label="Address"
                  isRequired
                  description="House no., street, area, landmark"
                  rows={3}
                  value={form.address}
                  onChange={set("address")}
                  onBlur={blur("address")}
                  status={status("address")}
                  width="100%"
                />
              </div>
              <div data-field="city">
                <TextInput label="Town / city" isRequired value={form.city} onChange={set("city")} onBlur={blur("city")} status={status("city")} autoComplete="address-level2" width="100%" />
              </div>
              <div data-field="pincode">
                <TextInput
                  label="PIN code"
                  isRequired
                  value={form.pincode}
                  onChange={(v) => set("pincode")(v.replace(/\D/g, "").slice(0, 6))}
                  onBlur={blur("pincode")}
                  status={status("pincode")}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  width="100%"
                />
              </div>
              <div className="sm:col-span-2" data-field="state">
                <Selector
                  label="State"
                  isRequired
                  options={INDIAN_STATES}
                  value={form.state}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, state: v || "" }));
                    setServerErrors((e) => ({ ...e, state: undefined }));
                  }}
                  placeholder="Choose your state"
                  hasSearch
                  presentation="adaptive"
                  status={status("state")}
                  width="100%"
                />
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <CheckboxInput
                label="This is a gift"
                description="Add a short note and we will write it on a card."
                value={isGift}
                onChange={(c) => setIsGift(c)}
              />
              {isGift && (
                <TextArea
                  label="Gift note"
                  description={`${giftNote.length}/${GIFT_NOTE_MAX}`}
                  placeholder="Happy birthday! With love, …"
                  rows={3}
                  maxLength={GIFT_NOTE_MAX}
                  value={giftNote}
                  onChange={(v) => setGiftNote(v.slice(0, GIFT_NOTE_MAX))}
                  width="100%"
                />
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
              <Button type="button" label="Back to contact" variant="secondary" onClick={() => openStep(1)} />
              <Button type="button" label="Continue to delivery" variant="primary" size="lg" onClick={() => continueTo(ADDRESS, 3)} />
            </div>
          </SectionCard>
          )}

          {currentStep === 3 && (
          <SectionCard n={3} title="Delivery" done={!!quote}>
            {quoteState.status === "loading" && !quote ? (
              <span className="flex items-center gap-2">
                <Spinner size="sm" />
                <Text size="sm" color="secondary">
                  Checking delivery…
                </Text>
              </span>
            ) : quote ? (
              <div className="flex flex-col gap-1">
                <Text weight="semibold">
                  {quote.deliveryPending ? "Delivery charges to be confirmed" : quote.deliveryCharge > 0 ? `Standard delivery · ${formatINR(quote.deliveryCharge)}` : "Free delivery"}
                </Text>
                {quote.deliveryPending && quote.deliveryNote && (
                  <Text size="sm" color="secondary">
                    {quote.deliveryNote}
                  </Text>
                )}
                {settings?.deliveryEstimate ? (
                  <Text size="sm" color="secondary">{`Usually arrives in ${settings.deliveryEstimate}`}</Text>
                ) : null}
              </div>
            ) : quoteState.status === "error" ? (
              <Text size="sm" color="primary">
                {quoteState.error.error}
              </Text>
            ) : unavailableItems.length > 0 ? (
              <Text size="sm" color="secondary">
                Delivery is worked out once your cart is fixed.
              </Text>
            ) : !form.state ? (
              <Text size="sm" color="secondary">
                Choose your state above to see delivery.
              </Text>
            ) : (
              <Text size="sm" color="secondary">
                Delivery is worked out as you fill in your details.
              </Text>
            )}
            <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
              <Button type="button" label="Back to address" variant="secondary" onClick={() => openStep(2)} />
              <Button type="button" label="Continue to payment" variant="primary" size="lg" isDisabled={!quote || unavailableItems.length > 0 || busy} onClick={() => openStep(4)} />
            </div>
          </SectionCard>
          )}

          {currentStep === 4 && (
          <SectionCard n={4} title="Payment" done={false}>
            <div className="flex justify-start">
              <Button type="button" label="Back to delivery" variant="secondary" isDisabled={busy || pay.kind === "verify_failed"} onClick={() => openStep(3)} />
            </div>
            <div className="rounded-2xl border border-champagne-500/45 bg-white/75 p-3">
              <RadioList label="Payment method" isLabelHidden value={method} onChange={(v) => setMethod(v as "online" | "cod")}>
                <RadioListItem value="online" label="Pay online" description="UPI, cards, net banking and wallets via Razorpay" />
                {codEnabled && (
                  <RadioListItem
                    value="cod"
                    label="Cash on delivery"
                    description={settings?.codFee ? `Extra ${formatINR(Number(settings.codFee))} fee` : "Pay when it arrives"}
                  />
                )}
              </RadioList>
            </div>

            <div ref={payMessage} className="flex flex-col gap-3 empty:hidden">
            {pay.kind === "error" && (
              <div role="alert" className="flex flex-col gap-3">
                <Banner status={pay.tone === "warning" ? "warning" : "error"} title={pay.message} collapsible={false} />
                {pay.reviewCart && <Button label="Review your cart" variant="secondary" href="/cart" as={Link} icon={<ShoppingBag size={16} />} />}
                {pay.whatsapp && (
                  <WhatsAppButton
                    message={`Hi, I'd like to place an order:\n${cart.map((i) => `${i.product.name} (${i.selectedWeight || i.product.weight}) x ${i.quantity}`).join("\n")}`}
                    label="Order on WhatsApp"
                    variant="secondary"
                    isFullWidth
                  />
                )}
              </div>
            )}
            {pay.kind === "verify_failed" && (
              <div role="alert" className="flex flex-col gap-3">
                <Banner
                  status="warning"
                  title="Payment received, confirmation pending"
                  description={`${pay.message} Payment ID: ${pay.paymentId}. Please do not pay again.`}
                  collapsible={false}
                />
                <Button
                  label="Retry confirmation"
                  variant="honey"
                  isLoading={busy}
                  onClick={() => paidResp.current && confirmPayment(paidResp.current)}
                />
                <WhatsAppButton
                  message={`Hi, I paid for my order but the website could not confirm it. Payment ID: ${pay.paymentId}`}
                  label="Contact us with this payment ID"
                  variant="secondary"
                  isFullWidth
                />
              </div>
            )}
            {pay.kind === "dismissed" && (
              <div role="status">
                <Banner status="warning" title="Payment not completed" description="No money was taken. You can try again whenever you are ready." collapsible={false} />
              </div>
            )}

            </div>

            <div className="hidden lg:block">
              <Button
                type="submit"
                label={payLabel}
                variant="honey"
                size="lg"
                width="100%"
                isLoading={busy}
                isDisabled={pay.kind === "verify_failed"}
                icon={<Lock size={18} />}
              />
            </div>
            <Text size="sm" color="secondary" justify="center">
              {unavailableItems.length > 0
                ? "Some items can no longer be bought. Remove them (see the notice at the top) to place your order."
                : quote
                  ? "The total above is confirmed by our server."
                  : "Your total is confirmed before payment."}
            </Text>
            {/* phones: the pay button stays in the thumb zone with the step and total beside it */}
            {pay.kind !== "verify_failed" && (
              <BuyBar
                testId="checkout-bar"
                inPlace
                edge="screen"
                summary={
                  <>
                    <span role="status">
                      <Text size="sm" color="secondary" maxLines={2}>{unavailableItems.length > 0 ? "Remove unavailable items to pay" : stepStatus}</Text>
                    </span>
                    {total == null && <Text size="sm" color="secondary">Subtotal</Text>}
                    <Text size="xl" weight="bold" hasTabularNumbers>{formatINR(total ?? subtotal)}</Text>
                  </>
                }
                action={
                  <Button
                    type="submit"
                    form="checkout-form"
                    label={busy ? "Please wait" : payLabel}
                    variant="honey"
                    size="lg"
                    width="100%"
                    className="min-h-12"
                    isLoading={busy}
                    icon={<Lock size={18} />}
                  />
                }
              />
            )}
          </SectionCard>
          )}
        </form>

        <aside className="hidden lg:block" aria-label="Order summary">
          <div className="sticky top-28 flex flex-col gap-4 overflow-hidden rounded-3xl border border-champagne-500/45 bg-cream shadow-med">
            <div className="flex items-center gap-2 px-5 py-4" style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}>
              <ShoppingBag aria-hidden="true" className="size-5" />
              <Heading level={2} className="lk-display-4" style={{ color: "#fff" }}>Order summary</Heading>
            </div>
            <div className="flex flex-col gap-4 px-5 pb-5">
            {summary}
            </div>
          </div>
        </aside>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-3 rounded-3xl border border-champagne-500/45 bg-honey-tint/55 p-4 sm:grid-cols-4 sm:p-5">
        {[
          { icon: <Leaf aria-hidden="true" />, label: "Pure & natural" },
          { icon: <ShieldCheck aria-hidden="true" />, label: "Secure checkout" },
          { icon: <Truck aria-hidden="true" />, label: "Delivery updates" },
          { icon: <Headphones aria-hidden="true" />, label: "Dedicated support" },
        ].map((item) => (
          <div key={item.label} className="flex min-h-14 items-center justify-center gap-2 text-center text-sm font-semibold text-leaf-900 [&>svg]:size-5 [&>svg]:text-leaf-700">
            {item.icon}
            {item.label}
          </div>
        ))}
      </div>
    </PageContainer>
    </div>
  );
}

function pick(o: any): Partial<Form> {
  const out: Partial<Form> = {};
  for (const k of ["fullName", "phone", "email", "address", "city", "state", "pincode"] as Field[]) {
    if (typeof o?.[k] === "string" && o[k]) out[k] = o[k];
  }
  return out;
}

export default CheckoutClient;
