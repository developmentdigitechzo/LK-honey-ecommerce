"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CreditCard, Lock, MapPin, ShoppingBag, Truck, User } from "lucide-react";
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
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import type { CartItem, CustomerDetails } from "@/types";
import { BRAND } from "@/config/brand";
import { INDIAN_STATES } from "@/lib/shipping";
import { LK_HEX } from "@/theme/tokens";
import { useCart } from "@/context/CartContext";
import { formatINR } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { PageContainer } from "@/components/shop/StorePage";
import { ProductImage } from "@/components/shop/ProductImage";
import { CouponBox } from "@/components/shop/CouponBox";
import { OrderTotals } from "@/components/shop/OrderTotals";
import { readSavedCoupon, saveCoupon, useQuote } from "@/components/shop/useShop";
import {
  STORAGE_KEYS,
  createRazorpayOrder,
  isEmail,
  isIndianMobile,
  isPincode,
  phoneDigits,
  placeCodOrder,
  toLinePayload,
  verifyPayment,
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
type Errors = Partial<Record<Field, string>>;

const EMPTY: Form = { fullName: "", phone: "", email: "", address: "", city: "", state: "Tamil Nadu", pincode: "" };

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.fullName.trim()) e.fullName = "Enter your full name.";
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
  | { kind: "error"; message: string; whatsapp?: boolean }
  | { kind: "dismissed" };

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

function SectionCard({ n, title, icon, done, children }: { n: number; title: string; icon: React.ReactNode; done: boolean; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6" aria-labelledby={`co-step-${n}`}>
      <div className="flex items-center gap-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-honey-deep text-cream" : "bg-muted text-primary"}`}
          aria-hidden
        >
          {n}
        </span>
        <span className="text-honey-deep" aria-hidden>
          {icon}
        </span>
        <Heading level={2} id={`co-step-${n}`}>
          {title}
        </Heading>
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
            <ProductImage src={i.product.image} slug={i.product.slug} name={i.product.name} sizes="56px" showIllustrationLabel={false} />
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
          <Text size="sm" weight="semibold" hasTabularNumbers>
            {formatINR(unit(i) * i.quantity)}
          </Text>
        </li>
      ))}
    </ul>
  );
}

export function CheckoutClient() {
  const router = useRouter();
  const { cart, isHydrated, subtotal, getItemUnitPrice, unavailableItems, settings, clearCart } = useCart();
  const [form, setForm] = useState<Form>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [waOptIn, setWaOptIn] = useState(false);
  const [method, setMethod] = useState<"online" | "cod">("online");
  const [coupon, setCoupon] = useState("");
  const [saved, setSaved] = useState<{ name?: string; phone?: string; email?: string; address?: string } | null>(null);
  const [pay, setPay] = useState<PayState>({ kind: "idle" });
  const inFlight = useRef(false);
  const rzpCache = useRef<{ key: string; orderId: string; amount: number; keyId: string; total: number } | null>(null);
  const done = useRef(false);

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
  const show = (k: Field) => (submitted || touched[k]) && errors[k];
  const status = (k: Field) => (show(k) ? { type: "error" as const, message: errors[k]! } : undefined);
  const set = (k: Field) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const blur = (k: Field) => () => setTouched((t) => ({ ...t, [k]: true }));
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

  useEffect(() => {
    if (quoteState.status === "error" && quoteState.error.code === "coupon" && coupon) {
      setCoupon("");
      saveCoupon("");
    }
  }, [quoteState, coupon]);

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
        <div className="rounded-container border border-border bg-surface py-12">
          <EmptyState
            headingLevel={1}
            icon={<ShoppingBag size={44} />}
            title="Your cart is empty"
            description="Add something before checking out."
            actions={<Button label="Shop now" variant="honey" href="/shop" as={Link} />}
          />
        </div>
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

  const succeed = (orderId: string, total: number, paymentMethod: string) => {
    done.current = true;
    const c = customer();
    try {
      // Prefill for next time on this device (no street address stored).
      const { address: _a, ...prefill } = c;
      localStorage.setItem(STORAGE_KEYS.checkoutContact, JSON.stringify(prefill));
    } catch {}
    if (waOptIn) {
      fetch("/api/optin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, phone: c.phone, name: c.fullName, email: c.email, source: "checkout" }),
      }).catch(() => {});
    }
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
      setPay({ kind: "error", message: "Some items are no longer available. Please update your cart." });
      return;
    }
    if (!quote) {
      setPay({ kind: "error", message: quoteState.status === "error" ? quoteState.error.error : "Still calculating your total. Please try again in a moment." });
      return;
    }

    inFlight.current = true;
    const items = toLinePayload(cart);
    const c = customer();
    try {
      if (method === "cod") {
        setPay({ kind: "busy", step: "Placing your order…" });
        const r = await placeCodOrder({ customer: c, items, couponCode: coupon || undefined });
        if (!r.ok) {
          setPay({ kind: "error", message: r.error });
          refresh();
          return;
        }
        succeed(r.order.id, r.order.totalAmount, "Cash on Delivery");
        return;
      }

      setPay({ kind: "busy", step: "Starting secure payment…" });
      const key = JSON.stringify({ c, items, coupon, total: quote.total });
      let rz = rzpCache.current?.key === key ? rzpCache.current : null;
      if (!rz) {
        const r = await createRazorpayOrder({ customer: c, items, couponCode: coupon || undefined, expectedTotal: quote.total });
        if (!r.ok) {
          if (r.status === 409) refresh();
          setPay({ kind: "error", message: r.error, whatsapp: r.status === 503 || r.status === 502 });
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
          handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            settled = true;
            setPay({ kind: "busy", step: "Confirming your payment…" });
            const v = await verifyPayment(resp);
            if (v.ok) {
              succeed(v.order.id, v.order.totalAmount, "Online (Razorpay)");
            } else {
              setPay({
                kind: "error",
                message: `${v.error} Payment ID: ${resp.razorpay_payment_id}. Please do not pay again; contact us and we will sort it out.`,
                whatsapp: true,
              });
            }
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
    } finally {
      inFlight.current = false;
      setPay((p) => (p.kind === "busy" && !done.current ? { kind: "idle" } : p));
    }
  };

  const busy = pay.kind === "busy";
  const total = quote?.total;
  const payLabel = busy ? pay.step : method === "cod" ? "Place order" : total !== undefined ? `Pay ${formatINR(total)}` : "Pay now";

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
    <PageContainer>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Heading level={1}>Checkout</Heading>
        <Button label="Back to cart" variant="ghost" size="sm" href="/cart" as={Link} icon={<ArrowLeft size={16} />} />
      </div>

      {/* progress */}
      <ol className="mb-5 grid grid-cols-4 gap-2" aria-label="Checkout progress">
        {[
          { label: "Contact", ok: contactDone },
          { label: "Address", ok: addressDone },
          { label: "Delivery", ok: contactDone && addressDone && !!quote },
          { label: "Payment", ok: false },
        ].map((s, i) => (
          <li key={s.label} className="flex flex-col gap-1.5">
            <span className={`h-1 rounded-full transition-colors duration-medium ${s.ok ? "bg-honey-deep" : "bg-border"}`} aria-hidden />
            <Text size="sm" weight={s.ok ? "semibold" : "normal"} color={s.ok ? "primary" : "secondary"}>
              {`${i + 1}. ${s.label}`}
              {s.ok ? <span className="sr-only"> (done)</span> : null}
            </Text>
          </li>
        ))}
      </ol>

      {/* mobile order summary */}
      <div className="mb-5 rounded-container border border-border bg-surface p-4 lg:hidden">
        <Collapsible
          defaultIsOpen={false}
          trigger={
            <span className="flex w-full items-center justify-between gap-2">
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

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:gap-10">
        <form
          className="flex flex-col gap-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            placeOrder();
          }}
        >
          <SectionCard n={1} title="Contact" icon={<User size={20} />} done={contactDone}>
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
                <CheckboxInput
                  label="Send me order updates and offers on WhatsApp"
                  description={`From ${BRAND.name}. You can opt out any time.`}
                  value={waOptIn}
                  onChange={(c) => setWaOptIn(c)}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard n={2} title="Delivery address" icon={<MapPin size={20} />} done={addressDone}>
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
                  onChange={(v) => setForm((f) => ({ ...f, state: v || "" }))}
                  hasSearch
                  presentation="adaptive"
                  status={status("state")}
                  width="100%"
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard n={3} title="Delivery" icon={<Truck size={20} />} done={!!quote}>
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
            ) : (
              <Text size="sm" color="secondary">
                Delivery charges shown at checkout.
              </Text>
            )}
          </SectionCard>

          <SectionCard n={4} title="Payment" icon={<CreditCard size={20} />} done={false}>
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

            {pay.kind === "error" && (
              <div role="alert" className="flex flex-col gap-3">
                <Banner status="error" title={pay.message} collapsible={false} />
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
            {pay.kind === "dismissed" && (
              <div role="status">
                <Banner status="warning" title="Payment not completed" description="No money was taken. You can try again whenever you are ready." collapsible={false} />
              </div>
            )}

            <Button
              type="submit"
              label={payLabel}
              variant="honey"
              size="lg"
              width="100%"
              isLoading={busy}
              isDisabled={unavailableItems.length > 0}
              icon={<Lock size={18} />}
            />
            <Text size="sm" color="secondary" justify="center">
              {quote ? "The total above is confirmed by our server." : "Your total is confirmed before payment."}
            </Text>
          </SectionCard>
        </form>

        <aside className="hidden lg:block" aria-label="Order summary">
          <div className="sticky top-28 flex flex-col gap-4 rounded-container border border-border bg-surface p-6">
            <Heading level={2}>Order summary</Heading>
            {summary}
          </div>
        </aside>
      </div>
    </PageContainer>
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
