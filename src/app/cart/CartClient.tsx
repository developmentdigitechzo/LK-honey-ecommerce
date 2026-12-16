"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, ShoppingBag } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useCart } from "@/context/CartContext";
import { PageContainer } from "@/components/shop/StorePage";
import { CartLines } from "@/components/shop/CartLines";
import { CouponBox } from "@/components/shop/CouponBox";
import { OrderTotals } from "@/components/shop/OrderTotals";
import { FreeShippingProgress } from "@/components/shop/CartDrawer";
import { readSavedCoupon, saveCoupon, useQuote } from "@/components/shop/useShop";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";

export function CartClient() {
  const { cart, isHydrated, subtotal, totalItems, unavailableItems } = useCart();
  const [coupon, setCoupon] = useState("");
  useEffect(() => setCoupon(readSavedCoupon()), []);
  const sellable = unavailableItems.length === 0;
  const { state, refresh } = useQuote(cart, { couponCode: coupon || undefined, enabled: isHydrated && sellable });

  // A coupon that stops applying (cart changed) is dropped so checkout never fails on it.
  useEffect(() => {
    if (state.status === "error" && state.error.code === "coupon" && coupon) {
      setCoupon("");
      saveCoupon("");
    }
  }, [state, coupon]);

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
        <div className="rounded-container border border-border bg-surface py-12">
          <EmptyState
            headingLevel={1}
            icon={<ShoppingBag size={44} />}
            title="Your cart is empty"
            description="Browse our honey and add your favourites."
            actions={<Button label="Shop now" variant="honey" href="/shop" as={Link} icon={<ArrowRight size={16} />} />}
          />
        </div>
      </PageContainer>
    );
  }

  const discount = state.status === "ready" ? state.quote.discount : undefined;

  return (
    <PageContainer>
      <Heading level={1}>{`Your cart (${totalItems})`}</Heading>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_24rem] lg:gap-10">
        <section className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6" aria-label="Items">
          <FreeShippingProgress />
          <CartLines />
          <Button label="Continue shopping" variant="ghost" href="/shop" as={Link} />
        </section>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start" aria-label="Order summary">
          <div className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6">
            <Heading level={2}>Summary</Heading>
            <CouponBox
              cart={cart}
              applied={coupon}
              discount={discount}
              onChange={(c) => {
                setCoupon(c);
                saveCoupon(c);
              }}
            />
            <OrderTotals state={state} onRetry={refresh} estimateSubtotal={subtotal} />
            {!sellable && (
              <Text size="sm" color="primary">
                Remove unavailable items to check out.
              </Text>
            )}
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
          <WhatsAppButton
            message={`Hi, I need help with my order:\n${cart.map((i) => `${i.product.name} (${i.selectedWeight || i.product.weight}) x ${i.quantity}`).join("\n")}`}
            label="Need help? WhatsApp us"
            variant="ghost"
            isFullWidth
          />
        </aside>
      </div>
    </PageContainer>
  );
}

export default CartClient;
