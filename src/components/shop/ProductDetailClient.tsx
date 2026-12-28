"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info, Leaf, ShieldCheck, ShoppingBag, Star, Truck, Zap } from "lucide-react";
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
import { ProductImageGallery } from "./ProductImageGallery";
import { PackSizePicker, defaultPackSize } from "./PackSizePicker";
import { QuantityStepper } from "./QuantityStepper";
import { WishlistButton } from "./WishlistButton";
import { NotifyMe } from "./NotifyMe";
import { PackSizeHelper } from "./PackSizeHelper";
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

const HONEY_HIGHLIGHTS = [
  "Naturally sweet and easy to add to everyday favourites.",
  "Enjoy on toast, yoghurt, porridge, or breakfast bowls.",
  "Stir into drinks or use in dressings, marinades, and baking.",
];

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
  const [added, setAdded] = useState(false);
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

  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setShowSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const waMessage = enquiry
    ? `Hi ${BRAND.shortName}, I'd like to know the price of ${product.name}${size ? ` (${size})` : ""}. ${productUrl}`
    : `Hi ${BRAND.shortName}, I'd like to order:\n${product.name} (${size}) x ${qty} = ${formatINR(lineTotal)}\n${productUrl}`;

  const add = (e?: React.MouseEvent) => {
    const ok = addToCart(product, qty, size, e);
    if (ok) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    }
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

  const highlights = (product.highlights?.length ? product.highlights : product.benefits || []).filter(Boolean);
  const comparable = !enquiry && packRows(product).length > 1 && packRows(product).length === (product.variants?.length || 0);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-cream py-4 pb-10 lg:pb-14">
        <Image src="/images/hero/bg-mobile.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-center md:hidden" />
        <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="-z-20 hidden object-cover object-center md:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-cream/20 via-cream/30 to-leaf-50/45" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex max-w-full rounded-full border border-white/70 bg-cream/75 px-4 py-2 shadow-low backdrop-blur-sm">
            <Breadcrumbs variant="supporting">
              <BreadcrumbItem href="/" as={Link}>
                Home
              </BreadcrumbItem>
              <BreadcrumbItem href="/shop" as={Link}>
                Shop
              </BreadcrumbItem>
              {product.categorySlug && (
                <BreadcrumbItem href={`/category/${product.categorySlug}`} as={Link}>
                  {product.category}
                </BreadcrumbItem>
              )}
              <BreadcrumbItem isCurrent>{product.name}</BreadcrumbItem>
            </Breadcrumbs>
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
            <div className="min-w-0">
              <ProductImageGallery images={images} slug={product.slug} name={product.name} activeIndex={variantIndex} />
            </div>

            <div className="flex min-w-0 flex-col gap-4 rounded-3xl border border-white/80 bg-cream/90 p-5 shadow-med backdrop-blur-md sm:p-7" data-testid="pdp-buy" data-guide-clear>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="inline-flex w-fit items-center gap-2 rounded-full border border-leaf-700/15 bg-leaf-50 px-3 py-1 text-sm font-semibold text-leaf-800">
                    <Leaf aria-hidden="true" className="size-4" />
                    {product.category || "Honey"}
                  </span>
                  <Heading level={1} className="lk-display-2 text-leaf-900">{product.name}</Heading>
                  <a href="#reviews" className="inline-flex w-fit items-center gap-1.5 text-sm text-secondary transition-colors hover:text-leaf-800">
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
                {product.description || `${product.name} from ${BRAND.name}, ${BRAND.contact.city}.`}
              </p>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-champagne-500/45 bg-white/70 p-4" aria-live="polite" data-testid="pdp-price">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Your selected pack</span>
                  <PriceTag amount={enquiry ? null : a.price || null} compareAt={a.variant?.mrp ?? null} showSavings size="lg" fallback="Price coming soon" />
                </div>
                {!enquiry && settings?.pricesIncludeGst === true && (
                  <span className="shrink-0 rounded-full bg-leaf-50 px-3 py-1 text-xs font-medium text-leaf-800">Inclusive of all taxes</span>
                )}
              </div>

              {comparable ? (
                <PackSizeHelper product={product} value={size} onChange={setSize} />
              ) : (product.variants?.length || 0) > 1 ? (
                <div className="flex flex-col gap-2 rounded-2xl border border-champagne-500/45 bg-white/70 p-4">
                  <Text weight="semibold" className="text-leaf-900">Pack size</Text>
                  <PackSizePicker product={product} value={size} onChange={setSize} size="lg" />
                </div>
              ) : !enquiry ? (
                <Text color="secondary">{`Pack: ${product.variants?.[0]?.size || product.weight}`}</Text>
              ) : null}
              {enquiry && (
                <Banner status="info" title="Price coming soon" description="Message us on WhatsApp to ask about this product, or get notified when it launches." collapsible={false} />
              )}
              {enquiry && (
                <div className="flex flex-col gap-3">
                  <WhatsAppButton message={waMessage} label="Ask on WhatsApp" variant="honey" size="lg" isFullWidth />
                  <NotifyMe slug={product.slug} name={product.name} productId={product.id} variantSize={size} />
                </div>
              )}

              {!enquiry && (
                <div ref={ctaRef} className="flex flex-col gap-3">
                  {(!a.purchasable || a.stock !== null) && (
                    <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${a.purchasable ? "bg-leaf-50 text-leaf-800" : "bg-honey-tint text-ink"}`}>
                      {a.purchasable ? (a.stock! <= 5 ? `Only ${a.stock} left` : "In stock") : a.label}
                    </span>
                  )}
                  {a.purchasable ? (
                    <>
                      <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2">
                        <QuantityStepper value={qty} onChange={setQty} max={Math.max(1, maxQty)} itemLabel={`${product.name} ${size}`} isDisabled={maxQty < 1} />
                        <Button
                          label={added ? "Added" : "Add to cart"}
                          variant="primary"
                          size="lg"
                          width="100%"
                          style={{ backgroundColor: "var(--color-text-green)", color: "#fff" }}
                          icon={added ? <CheckCircle2 size={18} /> : <ShoppingBag size={18} />}
                          isDisabled={maxQty < 1}
                          onClick={(e) => add(e)}
                        />
                        <Button
                          label="Buy now"
                          variant="secondary"
                          size="lg"
                          width="100%"
                          className="!border-leaf-700/40 !text-leaf-800 hover:!bg-leaf-50"
                          icon={<Zap size={18} />}
                          onClick={buyNow}
                        />
                      </div>
                      {maxQty < 1 && (
                        <Text size="sm" color="secondary">
                          Maximum already in your cart
                        </Text>
                      )}
                      {inCart > 0 && (
                        <Button label={`${inCart} in cart · View cart`} variant="ghost" size="sm" onClick={openCart} />
                      )}
                    </>
                  ) : (
                    <NotifyMe slug={product.slug} name={product.name} productId={product.id} variantSize={size} />
                  )}
                  <WhatsAppButton message={waMessage} label="Order on WhatsApp" variant="secondary" isFullWidth />
                </div>
              )}

              <ul className="m-0 flex list-none flex-col gap-2 rounded-2xl border border-champagne-500/40 bg-white/70 p-4">
                <li className="flex items-start gap-3">
                  <Truck size={18} className="mt-0.5 shrink-0 text-leaf-700" aria-hidden />
                  <Text size="sm">{deliveryLine(settings)}</Text>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-leaf-700" aria-hidden />
                  <Text size="sm">Secure online payment</Text>
                </li>
                {product.certification && (
                  <li className="flex items-start gap-3">
                    <Info size={18} className="mt-0.5 shrink-0 text-leaf-700" aria-hidden />
                    <Text size="sm">{product.certification}</Text>
                  </li>
                )}
              </ul>

              <HelpChoosing context={`I am looking at ${product.name}${size ? ` (${size})` : ""}. ${productUrl}`} />

              <section aria-labelledby="pdp-info" className="flex flex-col gap-2 rounded-2xl border border-champagne-500/40 bg-white/55 p-4">
                <Heading level={2} id="pdp-info" className="lk-display-4 text-leaf-900">
                  Product information
                </Heading>
                <Text as="p" color="secondary">
                  {product.description || `${product.name} from ${BRAND.name}, ${BRAND.contact.city}.`}
                </Text>
                {highlights.length > 0 && !isHoney && (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <CheckCircle2 size={16} className="mt-1 shrink-0 text-leaf-700" aria-hidden />
                        <Text>{h}</Text>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          {isHoney && (
            <div className="mt-8 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <section aria-labelledby="pdp-honey-highlights" className="rounded-3xl border border-white/80 bg-cream/90 p-5 shadow-med backdrop-blur-sm sm:p-6">
                <span className="inline-flex items-center gap-2 rounded-full bg-leaf-50 px-3 py-1 text-sm font-semibold text-leaf-800">
                  <Leaf aria-hidden="true" className="size-4" />
                  Made for everyday moments
                </span>
                <Heading level={2} id="pdp-honey-highlights" className="mt-3 lk-display-4 text-leaf-900">
                  Why you&apos;ll love it
                </Heading>
                <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                  {(highlights.length ? highlights : HONEY_HIGHLIGHTS).map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2.5 rounded-2xl border border-champagne-500/35 bg-white/70 p-3">
                      <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-leaf-700" aria-hidden />
                      <Text size="sm" color="secondary">{highlight}</Text>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="relative isolate flex min-h-56 flex-col justify-end overflow-hidden rounded-3xl border border-white/60 p-6 shadow-med sm:min-h-64 sm:p-8">
                <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="(max-width: 1023px) 100vw, 45vw" className="absolute inset-0 z-0 object-cover object-[right_center]" />
                <div aria-hidden="true" className="absolute inset-0 z-0 bg-gradient-to-r from-leaf-950/85 via-leaf-900/65 to-leaf-900/50" />
                <span className="relative z-10 text-sm font-semibold uppercase tracking-widest text-honey-light">{product.name}</span>
                <h3 className="relative z-10 mt-2 max-w-sm font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl">
                  A little golden goodness in every drop.
                </h3>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <ReviewsBlock product={product} reviews={reviews} avg={avg} />

        <div className="mt-14 flex flex-col gap-12">
          <PairsWellWith products={pairs} />
          <RecentlyViewed currentId={product.id} />
        </div>
      </section>

      {/* Sticky mobile bar: appears once the main buttons scroll out of view. Sits above the app's bottom nav. */}
      {!enquiry && a.purchasable && (
        <div
          className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-surface/95 px-4 py-2 shadow-high backdrop-blur-md transition-[transform,opacity] duration-medium ease-standard motion-reduce:transition-none lg:hidden ${
            showSticky ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
          }`}
          inert={!showSticky}
          data-testid="sticky-atc"
        >
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <Text size="sm" maxLines={1}>{`${product.name} · ${size}`}</Text>
              <PriceTag amount={a.price} size="sm" />
            </div>
            <Button label={added ? "Added" : "Add to cart"} variant="honey" icon={<ShoppingBag size={16} />} isDisabled={maxQty < 1 || !showSticky} onClick={(e) => add(e)} />
          </div>
        </div>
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
    <section id="reviews" aria-labelledby="reviews-h" className="mt-14 flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={2} id="reviews-h" className="lk-display-4">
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
        {state !== "done" && <Button label={open ? "Close" : "Write a review"} variant="secondary" onClick={() => setOpen((o) => !o)} />}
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
                    className="flex size-11 items-center justify-center rounded-element hover:bg-muted"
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
        <ul className="grid gap-3 sm:grid-cols-2">
          {sorted.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-container border border-border bg-surface p-4">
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
