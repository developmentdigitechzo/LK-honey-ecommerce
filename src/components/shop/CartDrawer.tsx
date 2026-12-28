"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingBag, Truck } from "lucide-react";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useCart } from "@/context/CartContext";
import { formatINR } from "@/components/brand/PriceTag";
import { CartLines } from "./CartLines";
import { useIsMobile } from "./useShop";

/** Free-delivery progress: rendered only when the store has configured a threshold and charges delivery. */
export function FreeShippingProgress() {
  const { shippingInfo, settings, subtotal } = useCart();
  const t = shippingInfo.freeShippingThreshold;
  if (!t || shippingInfo.pending || settings?.shippingMode === "free" || subtotal <= 0) return null;
  const done = shippingInfo.freeShippingRemaining <= 0;
  return (
    <div className="flex flex-col gap-2 rounded-element bg-honey-tint p-3">
      <span className="flex items-center gap-2">
        <Truck size={16} aria-hidden className="text-honey-deep" />
        <Text size="sm" weight="semibold">
          {done ? "You get free delivery" : `Add ${formatINR(shippingInfo.freeShippingRemaining)} for free delivery`}
        </Text>
      </span>
      <ProgressBar label="Progress to free delivery" isLabelHidden value={shippingInfo.freeShippingProgress} variant={done ? "success" : "accent"} />
    </div>
  );
}

function CartBody({ onClose }: { onClose: () => void }) {
  const { cart, isHydrated, subtotal, totalItems, unavailableItems } = useCart();

  if (!isHydrated) {
    return (
      <div className="flex justify-center py-16" aria-busy>
        <Spinner label="Loading your cart" />
      </div>
    );
  }
  if (cart.length === 0) {
    return (
      <div className="py-10">
        <EmptyState
          icon={<ShoppingBag size={40} />}
          title="Your cart is empty"
          description="Pick a honey you love. It will wait here for you."
          actions={<Button label="Shop honey" variant="primary" href="/shop" as={Link} onClick={onClose} icon={<ArrowRight size={16} />} />}
        />
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col gap-4">
      <FreeShippingProgress />
      <div className="flex-1">
        <CartLines onNavigate={onClose} compact />
      </div>
      <div className="sticky bottom-0 -mx-1 flex flex-col gap-3 border-t border-border bg-surface px-1 pb-1 pt-4">
        <div className="flex items-baseline justify-between">
          <Text weight="semibold">{`Subtotal (${totalItems} item${totalItems === 1 ? "" : "s"})`}</Text>
          <Text size="lg" weight="bold" hasTabularNumbers data-testid="drawer-subtotal">
            {formatINR(subtotal)}
          </Text>
        </div>
        {unavailableItems.length > 0 ? (
          <Text size="sm" color="primary" role="alert">
            {`${unavailableItems.map((i) => i.product.name).join(", ")} can no longer be bought. Remove ${unavailableItems.length === 1 ? "it" : "them"} to check out.`}
          </Text>
        ) : (
          <Text size="sm" color="secondary">
            Delivery and coupons are worked out at checkout.
          </Text>
        )}
        <Button
          label="Checkout"
          variant="honey"
          size="lg"
          width="100%"
          href="/checkout"
          as={Link}
          onClick={onClose}
          isDisabled={unavailableItems.length > 0}
          icon={<ArrowRight size={18} />}
        />
        <Button label="View cart" variant="ghost" width="100%" href="/cart" as={Link} onClick={onClose} />
      </div>
    </div>
  );
}

/** Global cart: right Drawer on desktop, BottomSheet on phones. */
export const CartDrawer: React.FC = () => {
  const { isCartOpen, closeCart, totalItems } = useCart();
  const isMobile = useIsMobile();
  const pathname = usePathname() || "";
  const open = isCartOpen && !pathname.startsWith("/checkout") && !pathname.startsWith("/admin");
  const onOpenChange = (o: boolean) => !o && closeCart();
  const title = totalItems ? `Your cart (${totalItems})` : "Your cart";

  if (isMobile) {
    return (
      <BottomSheet isOpen={open} onOpenChange={onOpenChange} label={title} height="tall" padding={4}>
        <div className="mb-3 flex items-center justify-between">
          <Text size="lg" weight="semibold">
            {title}
          </Text>
          <Button size="sm" variant="ghost" label="Close" onClick={closeCart} />
        </div>
        <CartBody onClose={closeCart} />
      </BottomSheet>
    );
  }
  return (
    <Drawer isOpen={open} onOpenChange={onOpenChange} label={title} width={440} padding={5}>
      <div className="flex min-h-full flex-col gap-4">
        <DrawerHeader title={title} onOpenChange={onOpenChange} />
        <CartBody onClose={closeCart} />
      </div>
    </Drawer>
  );
};

export default CartDrawer;
