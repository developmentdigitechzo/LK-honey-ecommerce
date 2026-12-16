"use client";

import { useState, type MouseEvent } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import type { Product } from "@/types";
import { useCartActions } from "@/context/CartContext";

/** Adds one pack (the given size) to the cart, with a brief "Added" confirmation. */
export function QuickAddButton({ product, size, sizeLabel }: { product: Product; size: string; sizeLabel: string }) {
  const { addToCart } = useCartActions();
  const [added, setAdded] = useState(false);

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only confirm when something was really added (out of stock / limit reached shows its own toast instead).
    if (addToCart(product, 1, size, e)) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1600);
    }
  };

  return (
    <Button
      label={added ? `Added ${product.name} ${sizeLabel}` : `Add ${product.name} ${sizeLabel} to cart`}
      tooltip={added ? undefined : `Add ${sizeLabel}`}
      variant="primary"
      size="sm"
      width="100%"
      icon={added ? <Check className="size-4" /> : <Plus className="size-4" />}
      onClick={onClick}
    >
      {added ? "Added" : "Add"}
    </Button>
  );
}
