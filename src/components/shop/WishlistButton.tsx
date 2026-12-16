"use client";

import { Heart } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import type { Product } from "@/types";
import { useCart } from "@/context/CartContext";

/** Heart toggle backed by the shared wishlist in CartContext (localStorage `lk_wishlist`). */
export function WishlistButton({ product, size = "md", variant = "secondary" }: { product: Product; size?: "sm" | "md" | "lg"; variant?: "secondary" | "ghost" }) {
  const { isWishlisted, toggleWishlist, isHydrated } = useCart();
  const on = isHydrated && isWishlisted(product.id);
  return (
    <span className={`inline-flex ${on ? "text-blossom" : ""}`} data-wishlisted={on || undefined}>
      <IconButton
        size={size}
        variant={variant}
        label={on ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        icon={<Heart size={18} fill={on ? "currentColor" : "none"} />}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleWishlist(product);
        }}
      />
    </span>
  );
}
