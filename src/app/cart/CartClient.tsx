"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, ShoppingBag } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { useCart } from "@/context/CartContext";
import { ReorderPanel } from "@/components/shop/Reorder";
import { CartPairs } from "@/components/shop/PairsWellWith";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { HelpChoosing } from "@/components/shop/HelpChoosing";
import { PageContainer } from "@/components/shop/StorePage";
import { CartLines } from "@/components/shop/CartLines";
import { CouponBox } from "@/components/shop/CouponBox";
import { OrderTotals } from "@/components/shop/OrderTotals";
import { FreeShippingProgress } from "@/components/shop/CartDrawer";
import { readSavedCoupon, saveCoupon, useQuote } from "@/components/shop/useShop";

export function CartClient() {
  const { cart, isHydrated, subtotal, totalItems, unavailableItems, syncWithCatalogue, showToast } = useCart();
  const [coupon, setCoupon] = useState("");
  /** Why a coupon was dropped: stays on screen (a toast alone is easy to miss). Cleared when another code is applied. */
  const [couponNote, setCouponNote] = useState("");
  useEffect(() => setCoupon(readSavedCoupon()), []);
  // Opening the cart re-checks it against the live catalogue (removed products, new stock limits).
  useEffect(() => {
    if (isHydrated) syncWithCatalogue().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated]);
  const sellable = unavailableItems.length === 0;
  const { state, refresh } = useQuote(cart, { couponCode: coupon || undefined, enabled: isHydrated && sellable });

  // A coupon that stops applying (cart changed) is dropped so checkout never fails on it.
  useEffect(() => {
    if (state.status === "error" && state.error.code === "coupon" && coupon) {
      showToast("Coupon removed", `${coupon} was removed. ${state.error.error || "It no longer applies to this cart."}`.slice(0, 200), undefined, "info");
      setCouponNote(`${coupon} was removed. ${state.error.error || "It no longer applies to this cart."}`.slice(0, 200));
      setCoupon("");
      saveCoupon("");
    }
  }, [state, coupon, showToast]);

  if (!isHydrated) {
    return (
      <PageContainer>
        <div className="flex justify-center py-24" aria-busy>
          <Spinner size="lg" label="Loading your cart" />
        </div>
      </PageContainer>
    );
  }

  if (cart.length === 0) {
    return (
      <PageContainer narrow>
        <ReorderPanel />
        <div className="rounded-container border border-border bg-surface py-12">
          <EmptyState
            headingLevel={1}
            icon={<ShoppingBag size={44} />}
            title="Your cart is empty"
            description="Browse our honey and add your favourites."
            actions={<Button label="Shop now" variant="honey" href="/shop" as={Link} icon={<ArrowRight size={16} />} />}
          />
        </div>
        <div className="mt-10">
          <RecentlyViewed />
        </div>
      </PageContainer>
    );
  }

  const discount = state.status === "ready" ? state.quote.discount : undefined;

  return (
    <PageContainer>
      <ReorderPanel />
      <Heading level={1} className="lk-display-3">{`Your cart (${totalItems})`}</Heading>
      {!sellable && (
        <div role="alert" className="mt-4">
          <Banner
            status="warning"
            title="Some items can no longer be bought"
            description={`${unavailableItems.map((i) => `${i.product.name} (${i.selectedWeight || i.product.weight})`).join(", ")}. Remove ${unavailableItems.length === 1 ? "it" : "them"} to check out.`}
            collapsible={false}
          />
        </div>
      )}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10">
        <section className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6" aria-label="Items">
          <FreeShippingProgress />
          <CartLines />
          <Button label="Continue shopping" variant="ghost" href="/shop" as={Link} />
        </section>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
          <div className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6">
            <Heading level={2} className="lk-display-4">Summary</Heading>
            <CouponBox
              cart={cart}
              applied={coupon}
              discount={discount}
              onChange={(c) => {
                setCoupon(c);
                saveCoupon(c);
                setCouponNote("");
              }}
            />
            {couponNote && !coupon && (
              <p role="status" className="m-0 rounded-element bg-honey-tint px-3 py-2 text-sm text-secondary [overflow-wrap:anywhere]">
                {couponNote}
              </p>
            )}
            <OrderTotals state={state} onRetry={refresh} estimateSubtotal={subtotal} />
            <Button
              label="Checkout"
              variant="honey"
              size="lg"
              width="100%"
              href="/checkout"
              as={Link}
              isDisabled={!sellable}
              icon={<ArrowRight size={18} />}
            />
            <span className="flex items-center justify-center gap-2 text-secondary">
              <ShieldCheck size={16} aria-hidden />
              <Text size="sm" color="secondary">
                Secure payment
              </Text>
            </span>
          </div>
          <HelpChoosing context={`I have this in my cart:\n${cart.map((i) => `${i.product.name} (${i.selectedWeight || i.product.weight}) x ${i.quantity}`).join("\n")}`} />
        </aside>
      </div>
      <div className="mt-12 flex flex-col gap-10">
        <CartPairs cartProducts={cart.map((i) => i.product)} />
        <RecentlyViewed />
      </div>
    </PageContainer>
  );
}

export default CartClient;
