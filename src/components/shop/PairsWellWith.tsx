"use client";

import React, { useEffect, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import type { Product } from "@/types";
import { pairsForCart } from "@/lib/pairs";
import { loadCatalogOnce } from "./shop-api";
import { MiniProductCard, ProductRail } from "./MiniProductCard";

/** Server-resolved list (product page): render it as is. */
export function PairsWellWith({ products, heading = "Pairs well with" }: { products: Product[]; heading?: string }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="pairs-well" className="flex flex-col gap-4" data-testid="pairs-well">
      <Heading level={2} id="pairs-well" className="lk-display-3">
        {heading}
      </Heading>
      <ProductRail label={heading}>
        {products.map((p) => (
          <MiniProductCard key={p.id} product={p} />
        ))}
      </ProductRail>
    </section>
  );
}

/** Cart version: needs the live catalogue (one cached request), shows pairs of what is in the cart that are not in it yet. */
export function CartPairs({ cartProducts }: { cartProducts: Product[] }) {
  const [all, setAll] = useState<Product[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadCatalogOnce().catch(() => []).then((p) => alive && setAll(p));
    return () => {
      alive = false;
    };
  }, []);
  if (!all || !cartProducts.length) return null;
  const list = pairsForCart(cartProducts, all, 4);
  if (!list.length) return null;
  return (
    <section aria-labelledby="cart-pairs" className="flex flex-col gap-3" data-testid="cart-pairs">
      <Heading level={2} id="cart-pairs" className="lk-display-3">
        Pairs well with your cart
      </Heading>
      <ProductRail label="Pairs well with your cart" columns={3}>
        {list.map((p) => (
          <MiniProductCard key={p.id} product={p} cardStyle />
        ))}
      </ProductRail>
    </section>
  );
}
