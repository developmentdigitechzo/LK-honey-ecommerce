"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShoppingBag, Star, Zap } from "lucide-react";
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
      <section className="mx-auto w-full max-w-7xl px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pb-16">
        <div className="hidden sm:block">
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

        <div className="grid gap-5 sm:mt-4 lg:grid-cols-2 lg:items-start lg:gap-12">
          <ProductImageGallery images={images} slug={product.slug} name={product.name} activeIndex={variantIndex} />

          <div className="flex flex-col gap-4" data-testid="pdp-buy" data-guide-clear>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <Heading level={1} className="lk-display-1">{product.name}</Heading>
                {reviews.length > 0 && (
                  <a href="#reviews" className="inline-flex min-h-12 items-center gap-1.5 text-sm text-secondary hover:text-primary">
                    <Star size={16} className="fill-honey text-honey-deep" aria-hidden />
                    <span>{`${avg.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? "" : "s"}`}</span>
                  </a>
                )}
              </div>
              <WishlistButton product={product} />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3" aria-live="polite" data-testid="pdp-price">
              <PriceTag amount={enquiry ? null : a.price || null} compareAt={a.variant?.mrp ?? null} showSavings size="lg" fallback="Price coming soon" />
              {!enquiry && settings?.pricesIncludeGst === true && (
                <Text size="sm" color="secondary">
                  Inclusive of all taxes
                </Text>
              )}
            </div>

            {comparable ? (
              <PackSizeHelper product={product} value={size} onChange={setSize} />
            ) : (product.variants?.length || 0) > 1 ? (
              <div className="flex flex-col gap-2">
                <Text weight="semibold" size="sm">
                  Pack size
                </Text>
                <PackSizePicker product={product} value={size} onChange={(s) => setSize(s)} size="lg" />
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
                    <div ref={ctaRef} className="flex items-center gap-3">
                      <QuantityStepper value={qty} onChange={setQty} max={Math.max(1, maxQty)} itemLabel={`${product.name} ${size}`} isDisabled={maxQty < 1} />
                      <div className="min-w-0 flex-1">
                        <Button label={addLabel} variant="honey" size="lg" width="100%" className="min-h-12" icon={addIcon} isDisabled={maxQty < 1} onClick={(e) => add(e)} />
                      </div>
                    </div>
                    {maxQty < 1 && (
                      <Text size="sm" color="secondary">
                        Maximum already in your cart
                      </Text>
                    )}
                    <Button label="Buy now" variant="primary" size="lg" width="100%" className="min-h-12" icon={<Zap size={18} />} onClick={buyNow} />
                    {inCart > 0 && <Button label={`${inCart} in cart · View cart`} variant="ghost" className="min-h-12" onClick={openCart} />}
                  </>
                ) : (
                  <NotifyMe slug={product.slug} name={product.name} productId={product.id} variantSize={size} />
                )}
                <WhatsAppButton message={waMessage} label="Order on WhatsApp" variant="secondary" isFullWidth className="min-h-12" />
              </div>
            )}

            <ul className="flex flex-col gap-1 border-t border-border pt-3">
              <li>
                <Text size="sm" color="secondary">{deliveryLine(settings)}</Text>
              </li>
              <li>
                <Text size="sm" color="secondary">Secure online payment</Text>
              </li>
              {product.certification && (
                <li>
                  <Text size="sm" color="secondary">{product.certification}</Text>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10">
          <LabelBand slug={product.slug} />
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-12">
          {isHoney && highlights.length > 0 && (
            <section aria-labelledby="pdp-honey-highlights" className="flex flex-col gap-3">
              <Heading level={2} id="pdp-honey-highlights" className="lk-display-2">
                Highlights
              </Heading>
              <ul className="flex flex-col divide-y divide-border border-y border-border">
                {highlights.map((highlight) => (
                  <li key={highlight} className="py-3">
                    <Text>{highlight}</Text>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="pdp-info" className="flex flex-col gap-3">
            <Heading level={2} id="pdp-info" className="lk-display-2">
              Product information
            </Heading>
            <Text as="p" color="secondary">
              {product.description || `${product.name} from ${BRAND.name}, ${BRAND.contact.city}.`}
            </Text>
            {highlights.length > 0 && !isHoney && (
              <ul className="flex flex-col divide-y divide-border border-y border-border">
                {highlights.map((h) => (
                  <li key={h} className="py-3">
                    <Text>{h}</Text>
                  </li>
                ))}
              </ul>
            )}
            <HelpChoosing context={`I am looking at ${product.name}${size ? ` (${size})` : ""}. ${productUrl}`} />
          </section>
        </div>

        <ReviewsBlock product={product} reviews={reviews} avg={avg} />

        <div className="mt-14 flex flex-col gap-12">
          <PairsWellWith products={pairs} />
          <RecentlyViewed currentId={product.id} />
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
    <section id="reviews" aria-labelledby="reviews-h" className="mt-12 flex scroll-mt-20 flex-col gap-5">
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
