"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle2, Leaf, MessageCircle, ShieldCheck, ShoppingBag, Star, Truck, Zap } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Banner } from "@astryxdesign/core/Banner";
import type { Product } from "@/types";
import { BRAND } from "@/config/brand";
import { getAvailability, isEnquiryOnly, maxOrderableQty } from "@/lib/catalog";
import { useCart } from "@/context/CartContext";
import { PriceTag, formatINR } from "@/components/brand/PriceTag";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { LabelBand } from "./LabelArt";
import { ProductImageGallery } from "./ProductImageGallery";
import { PackSizePicker, defaultPackSize } from "./PackSizePicker";
import { QuantityStepper } from "./QuantityStepper";
import { WishlistButton } from "./WishlistButton";
import { NotifyMe } from "./NotifyMe";
import { PackSizeHelper } from "./PackSizeHelper";
import { BuyBar } from "./BuyBar";
import { useAddState } from "./useAddState";
import { PairsWellWith } from "./PairsWellWith";
import { RecentlyViewed } from "./RecentlyViewed";
import { HelpChoosing } from "./HelpChoosing";
import { hasSignedInBefore } from "@/components/shop/shop-api";
import { packRows } from "@/lib/pack-compare";
import { trackViewContent } from "@/lib/meta-pixel";

export interface ProductReview {
  id: string;
  name: string;
  rating: number;
  title?: string;
  comment: string;
  date: string;
  verified?: boolean;
}

export interface ProductDetailClientProps {
  product: Product;
  reviews: ProductReview[];
  /** "Pairs well with": other real, buyable products (owner-editable list, default the other honeys). */
  pairs: Product[];
  /** Absolute product URL for the WhatsApp message. */
  productUrl: string;
}

function deliveryLine(settings: Record<string, any> | null): string {
  if (!settings) return "Delivery charges shown at checkout.";
  const est = String(settings.deliveryEstimate || "").trim();
  const mode = settings.shippingMode;
  const parts: string[] = [];
  if (mode === "free") parts.push("Free delivery");
  else if (mode === "flat" && Number(settings.flatFee) > 0) parts.push(`Delivery ${formatINR(Number(settings.flatFee))}`);
  if (Number(settings.freeShippingAbove) > 0 && mode !== "free") parts.push(`free above ${formatINR(Number(settings.freeShippingAbove))}`);
  if (est) parts.push(est);
  const line = parts.join(" · ");
  return line ? line.charAt(0).toUpperCase() + line.slice(1) : "Delivery charges shown at checkout.";
}

export function ProductDetailClient({ product, reviews, pairs, productUrl }: ProductDetailClientProps) {
  const router = useRouter();
  const { addToCart, settings, cart, openCart } = useCart();
  const [size, setSize] = useState(() => defaultPackSize(product));
  const [qty, setQty] = useState(1);
  const [phase, trigger] = useAddState();
  const ctaRef = useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = useState(false);

  const enquiry = isEnquiryOnly(product);
  const a = getAvailability(product, size || null);
  const inCart = cart.filter((i) => i.product.id === product.id && (i.selectedWeight || i.product.weight) === size).reduce((s, i) => s + i.quantity, 0);
  const maxQty = Math.max(0, maxOrderableQty(product, size) - inCart);
  const lineTotal = a.price * qty;
  const variantIndex = a.variant?.imageIndex ?? 0;
  const images = product.images?.length ? product.images : [product.image];
  const isHoney = product.categorySlug === "honey";
  const isMixedNuts = product.slug === "honey-mixed-nuts";
  const detailDescription = isMixedNuts ? "Nuts with honey, in a 350 g pack." : product.description || `${product.name} from ${BRAND.name}, ${BRAND.contact.city}.`;

  useEffect(() => {
    setQty((q) => Math.max(1, Math.min(q, maxQty || 1)));
  }, [maxQty]);

  // view_item (Meta ViewContent): once per product page view.
  useEffect(() => {
    try {
      const first = getAvailability(product, defaultPackSize(product) || null);
      trackViewContent({ id: product.id, name: product.name, price: first.price, quantity: 1 });
    } catch {}
    // Signed-in customers only: lets the shop follow up on a product they looked at (the server ignores guests).
    if (hasSignedInBefore()) {
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "view", slug: product.slug }), keepalive: true }).catch(() => {});
    }
  }, [product]);

  // The phone buy bar shows whenever the button in the page is off screen (under the header, below the fold or behind the tab bar).
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setShowSticky(e.intersectionRatio < 0.9), { rootMargin: "-64px 0px -64px 0px", threshold: [0, 0.9] });
    io.observe(el);
    return () => io.disconnect();
  }, [enquiry, a.purchasable]);

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const waMessage = enquiry
    ? `Hi ${BRAND.shortName}, I'd like to know the price of ${product.name}${size ? ` (${size})` : ""}. ${productUrl}`
    : `Hi ${BRAND.shortName}, I'd like to order:\n${product.name} (${size}) x ${qty} = ${formatINR(lineTotal)}\n${productUrl}`;

  const add = (e?: React.MouseEvent) => {
    const ok = addToCart(product, qty, size, e);
    if (ok) trigger();
    return ok;
  };

  // A second tap before the page changes must not add a second unit.
  const buyingRef = useRef(false);
  const buyNow = () => {
    if (buyingRef.current) return;
    buyingRef.current = true;
    if (add() || inCart > 0) {
      router.push("/checkout");
      window.setTimeout(() => (buyingRef.current = false), 4000);
    } else {
      buyingRef.current = false;
    }
  };

  const addLabel = phase === "adding" ? "Adding" : phase === "added" ? "Added" : "Add to cart";
  const addIcon = phase === "added" ? <CheckCircle2 size={18} /> : <ShoppingBag size={18} />;
  const comparable = !enquiry && packRows(product).length > 1 && packRows(product).length === (product.variants?.length || 0); // every pack must stay selectable

  const highlights = (product.highlights?.length ? product.highlights : product.benefits || []).filter(Boolean);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-cream pb-12 pt-4 lg:pb-16">
        <Image src="/images/hero/bg-mobile.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-[62%_center] md:hidden" />
        <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="-z-20 hidden object-cover object-center md:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-cream/45 via-cream/55 to-cream/20" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex max-w-full overflow-x-auto whitespace-nowrap rounded-full border border-champagne-500/60 bg-cream/85 px-4 py-2 shadow-low backdrop-blur-sm">
            <Breadcrumbs variant="supporting">
              <BreadcrumbItem href="/" as={Link}>Home</BreadcrumbItem>
              <BreadcrumbItem href="/shop" as={Link}>Shop</BreadcrumbItem>
              {product.categorySlug && (
                <BreadcrumbItem href={`/category/${product.categorySlug}`} as={Link}>{product.category}</BreadcrumbItem>
              )}
              <BreadcrumbItem isCurrent>{product.name}</BreadcrumbItem>
            </Breadcrumbs>
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
            <div className="min-w-0">
              <ProductImageGallery images={images} slug={product.slug} name={product.name} activeIndex={variantIndex} />
            </div>

            <div className="flex min-w-0 flex-col gap-4 rounded-3xl border border-white/80 bg-cream/95 p-4 shadow-med backdrop-blur-md sm:p-6 lg:p-7" data-testid="pdp-buy" data-guide-clear>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-2">
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-leaf-700/15 bg-leaf-50 px-3 py-1 text-sm font-semibold text-leaf-800">
                  <Leaf aria-hidden="true" className="size-4" />
                  Premium Quality
                </span>
                <Heading level={1} className="lk-display-2 text-leaf-950">{product.name}</Heading>
                <a href="#reviews" className="inline-flex min-h-8 w-fit items-center gap-1.5 text-sm text-secondary hover:text-leaf-800">
                  {reviews.length > 0 ? (
                    <>
                    <Star size={16} className="fill-honey text-honey-deep" aria-hidden />
                    <span>{`${avg.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? "" : "s"}`}</span>
                    </>
                  ) : (
                    <>
                      <Star size={16} className="text-honey-deep" aria-hidden />
                      <span>Be the first to review</span>
                    </>
                  )}
                </a>
              </div>
              <WishlistButton product={product} />
            </div>

            <p className="m-0 text-sm leading-relaxed text-secondary sm:text-base">
              {detailDescription}
            </p>

            {!comparable && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-champagne-500/45 bg-white/80 p-4" aria-live="polite" data-testid="pdp-price">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Your selected pack</span>
                <PriceTag amount={enquiry ? null : a.price || null} compareAt={a.variant?.mrp ?? null} showSavings size="lg" fallback="Price coming soon" />
              </div>
              {!enquiry && settings?.pricesIncludeGst === true && (
                <span className="rounded-full bg-leaf-50 px-3 py-1 text-xs font-medium text-leaf-800">Inclusive of all taxes</span>
              )}
            </div>}

            {comparable ? (
              <PackSizeHelper product={product} value={size} onChange={setSize} />
            ) : (product.variants?.length || 0) > 1 ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-champagne-500/45 bg-white/80 p-4">
                <Text weight="semibold" size="sm" className="text-leaf-900">Pack size</Text>
                <PackSizePicker product={product} value={size} onChange={(s) => setSize(s)} size="lg" />
              </div>
            ) : isMixedNuts ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-champagne-500/45 bg-white/80 p-4">
                <Text weight="semibold" size="sm" className="text-leaf-900">Choose your pack</Text>
                <div className="flex min-h-14 items-center justify-between rounded-xl border border-leaf-800 bg-leaf-50 px-4 py-3 text-leaf-950 ring-1 ring-leaf-800/20">
                  <span className="font-semibold">{product.variants?.[0]?.size || product.weight}</span>
                  <span className="text-sm font-semibold text-leaf-700">Selected</span>
                </div>
              </div>
            ) : (
              <Text color="secondary">{`Pack: ${product.variants?.[0]?.size || product.weight}`}</Text>
            )}

            {enquiry ? (
              <div className="flex flex-col gap-3">
                <Text color="secondary">Message us on WhatsApp to ask about this product, or get notified when it launches.</Text>
                <div ref={ctaRef}>
                  <WhatsAppButton message={waMessage} label="Ask on WhatsApp" variant="honey" size="lg" isFullWidth className="min-h-12" />
                </div>
                <NotifyMe slug={product.slug} name={product.name} productId={product.id} variantSize={size} />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {(!a.purchasable || a.stock !== null) && (
                  <Text size="sm" color={a.purchasable ? "secondary" : "primary"}>
                    {a.purchasable ? (a.stock! <= 5 ? `Only ${a.stock} left` : "In stock") : a.label}
                  </Text>
                )}
                {a.purchasable ? (
                  <>
                    <div ref={ctaRef} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                      <QuantityStepper value={qty} onChange={setQty} max={Math.max(1, maxQty)} itemLabel={`${product.name} ${size}`} isDisabled={maxQty < 1} />
                      <Button
                        label={addLabel}
                        variant="primary"
                        size="md"
                        width="100%"
                        className="min-h-12 !bg-leaf-800 !text-white hover:!bg-leaf-700"
                        style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}
                        icon={addIcon}
                        isDisabled={maxQty < 1}
                        onClick={(e) => add(e)}
                      >
                        {phase === "idle" ? (
                          <>
                            <span className="sm:hidden">Add</span>
                            <span className="hidden sm:inline">Add to cart</span>
                          </>
                        ) : (
                          addLabel
                        )}
                      </Button>
                      <Button
                        label="Buy now"
                        variant="secondary"
                        size="md"
                        width="100%"
                        className="min-h-12 border-leaf-700/40 text-leaf-900 hover:bg-leaf-50"
                        icon={<Zap size={18} />}
                        onClick={buyNow}
                      >
                        <span className="sm:hidden">Buy</span>
                        <span className="hidden sm:inline">Buy now</span>
                      </Button>
                    </div>
                    {maxQty < 1 && (
                      <Text size="sm" color="secondary">
                        Maximum already in your cart
                      </Text>
                    )}
                    {inCart > 0 && <Button label={`${inCart} in cart · View cart`} variant="ghost" className="min-h-12" onClick={openCart} />}
                  </>
                ) : (
                  <NotifyMe slug={product.slug} name={product.name} productId={product.id} variantSize={size} />
                )}
                <WhatsAppButton message={waMessage} label="Order on WhatsApp" variant="secondary" isFullWidth className="min-h-12" />
              </div>
            )}

            <ul className="m-0 flex list-none flex-col gap-2 rounded-2xl border border-champagne-500/40 bg-white/75 p-4">
              <li className="flex items-start gap-3">
                <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-leaf-700" />
                <Text size="sm" color="secondary">{deliveryLine(settings)}</Text>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-leaf-700" />
                <Text size="sm" color="secondary">Secure & trusted checkout</Text>
              </li>
              {product.certification && (
                <li className="flex items-start gap-3">
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-leaf-700" />
                  <Text size="sm" color="secondary">{product.certification}</Text>
                </li>
              )}
            </ul>
            <HelpChoosing context={`I am looking at ${product.name}${size ? ` (${size})` : ""}. ${productUrl}`} />
          </div>
        </div>

        {isMixedNuts && (
          <ul className="mt-8 grid list-none gap-3 rounded-3xl border border-champagne-500/45 bg-cream/90 p-4 shadow-low sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: <Leaf aria-hidden="true" className="size-5" />, label: "Nuts with honey" },
              { icon: <ShieldCheck aria-hidden="true" className="size-5" />, label: "Pack details" },
              { icon: <Truck aria-hidden="true" className="size-5" />, label: "Delivery at checkout" },
              { icon: <MessageCircle aria-hidden="true" className="size-5" />, label: "Dedicated support" },
            ].map((item) => (
              <li key={item.label} className="flex min-h-16 items-center justify-center gap-3 rounded-2xl border border-champagne-500/40 bg-honey-tint/55 px-4 py-3 text-center text-sm font-semibold text-leaf-900">
                <span className="text-leaf-700">{item.icon}</span>
                {item.label}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-10">
          {highlights.length > 0 && (
            <section aria-labelledby="pdp-honey-highlights" className="flex flex-col gap-5 rounded-3xl border border-champagne-500/45 bg-cream/90 p-5 shadow-low sm:p-6">
              <Heading level={2} id="pdp-honey-highlights" className="lk-display-2 text-leaf-950">
                {isHoney ? "Why you'll love it" : "Highlights"}
              </Heading>
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
                {highlights.map((highlight, index) => (
                  <li key={highlight} className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border border-champagne-500/45 bg-honey-tint/55 px-4 py-5 text-center">
                    <span className="inline-flex size-11 items-center justify-center rounded-full bg-leaf-100 text-leaf-700">
                      {index % 4 === 0 ? <Leaf aria-hidden="true" className="size-5" /> : index % 4 === 1 ? <CheckCircle2 aria-hidden="true" className="size-5" /> : index % 4 === 2 ? <ShieldCheck aria-hidden="true" className="size-5" /> : <Star aria-hidden="true" className="size-5" />}
                    </span>
                    <Text weight="semibold">{highlight}</Text>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section aria-labelledby="pdp-nature" className="relative isolate mt-8 overflow-hidden rounded-3xl border border-champagne-500/45 bg-leaf-900 shadow-med">
          <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-center" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-leaf-950/90 via-leaf-900/70 to-leaf-800/35" />
          <div className="flex min-h-48 items-center justify-end px-6 py-8 sm:px-10 lg:px-14">
            <div className="max-w-md text-right">
              <span className="text-sm font-semibold uppercase tracking-[0.18em] text-honey">Nature's goodness</span>
              <h2 id="pdp-nature" className="m-0 mt-2 font-serif text-3xl font-bold leading-tight text-cream sm:text-4xl">
                In every drop
              </h2>
              <p className="mb-0 mt-3 text-base leading-relaxed text-cream/90">
                A golden addition to everyday breakfasts, drinks and favourite recipes.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-8">
          <LabelBand slug={product.slug} />
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2 lg:gap-8">
          <section aria-labelledby="pdp-info" className="flex flex-col items-start gap-3 rounded-3xl border border-champagne-500/45 bg-cream/90 p-5 shadow-low sm:p-6">
            <Heading level={2} id="pdp-info" className="lk-display-2 text-leaf-950">
              Product information
            </Heading>
            <Text as="p" color="secondary">
              {detailDescription}
            </Text>
          </section>
        </div>

        <ReviewsBlock product={product} reviews={reviews} avg={avg} />

        <div className="mt-14 flex flex-col gap-12">
          <PairsWellWith products={pairs} />
          <RecentlyViewed currentId={product.id} />
        </div>
        </div>
      </section>

      {/* Phone buy bar, above the tab bar: the selected pack and price with the main action. */}
      {(enquiry || a.purchasable) && (
        <BuyBar
          testId="sticky-atc"
          isShown={showSticky}
          summary={
            <>
              <Text size="sm" color="secondary" maxLines={1}>
                {enquiry ? product.name : `${size}${qty > 1 ? ` × ${qty}` : ""}`}
              </Text>
              <PriceTag amount={enquiry ? null : lineTotal} size={enquiry ? "sm" : "lg"} fallback="Price coming soon" />
            </>
          }
          action={
            enquiry ? (
              <WhatsAppButton message={waMessage} label="Ask price" variant="honey" size="lg" isFullWidth className="min-h-12" />
            ) : (
              <Button label={addLabel} variant="honey" size="lg" width="100%" className="min-h-12" icon={addIcon} isDisabled={maxQty < 1 || !showSticky} onClick={(e) => add(e)} />
            )
          }
        />
      )}
    </>
  );
}

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} aria-hidden className={i <= Math.round(value) ? "fill-honey text-honey-deep" : "text-border-control"} />
      ))}
    </span>
  );
}

function ReviewsBlock({ product, reviews, avg }: { product: Product; reviews: ProductReview[]; avg: number }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", rating: 5, comment: "" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!form.name.trim() || form.comment.trim().length < 5) {
      setError("Please add your name and a few words about the product.");
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name, rating: form.rating, comment: form.comment, productName: product.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "Could not send your review. Please try again.");
      setState("done");
    } catch (e: any) {
      setError(e?.message || "Could not send your review. Please try again.");
      setState("idle");
    }
  };

  const sorted = useMemo(() => reviews.slice(0, 12), [reviews]);

  return (
    <section id="reviews" aria-labelledby="reviews-h" className="mt-12 flex scroll-mt-20 flex-col gap-5 rounded-3xl border border-champagne-500/45 bg-cream/90 p-5 shadow-low sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} id="reviews-h" className="lk-display-2">
            Reviews
          </Heading>
          {reviews.length > 0 ? (
            <span className="flex items-center gap-2">
              <Stars value={avg} />
              <Text size="sm" color="secondary">{`${avg.toFixed(1)} from ${reviews.length} review${reviews.length === 1 ? "" : "s"}`}</Text>
            </span>
          ) : (
            <Text color="secondary">No reviews yet. Tried it? Tell others what you think.</Text>
          )}
        </div>
        {state !== "done" && <Button label={open ? "Close" : "Write a review"} variant="secondary" className="min-h-12" onClick={() => setOpen((o) => !o)} />}
      </div>

      {state === "done" ? (
        <Banner status="success" title="Thank you" description="Your review will appear once our team has checked it." collapsible={false} />
      ) : (
        open && (
          <div className="flex max-w-xl flex-col gap-3 rounded-container border border-border bg-surface p-4">
            <TextInput label="Your name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v.slice(0, 80) }))} autoComplete="name" width="100%" />
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-semibold text-primary">Rating</legend>
              <span className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${i} star${i > 1 ? "s" : ""}`}
                    aria-pressed={form.rating === i}
                    onClick={() => setForm((f) => ({ ...f, rating: i }))}
                    className="flex size-12 items-center justify-center rounded-element hover:bg-muted"
                  >
                    <Star size={22} aria-hidden className={i <= form.rating ? "fill-honey text-honey-deep" : "text-border-control"} />
                  </button>
                ))}
              </span>
            </fieldset>
            <TextArea label="Your review" value={form.comment} onChange={(v) => setForm((f) => ({ ...f, comment: v }))} rows={4} maxLength={1000} width="100%" />
            {error && <Banner status="error" title={error} collapsible={false} />}
            <Button label="Submit review" variant="primary" isLoading={state === "sending"} onClick={submit} />
          </div>
        )
      )}

      {sorted.length > 0 && (
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {sorted.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 border-t border-border py-4">
              <span className="flex items-center justify-between gap-2">
                <Stars value={r.rating} size={14} />
                <Text size="sm" color="secondary">
                  {r.date}
                </Text>
              </span>
              {r.title && <Text weight="semibold">{r.title}</Text>}
              <Text as="p">{r.comment}</Text>
              <span className="flex items-center gap-2">
                <Text size="sm" weight="semibold">
                  {r.name}
                </Text>
                {r.verified && <Badge variant="success" label="Verified buyer" />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ProductDetailClient;
