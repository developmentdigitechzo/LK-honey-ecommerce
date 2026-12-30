"use client";

import React, { useEffect, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import type { Product } from "@/types";
import { pushRecent, readRecent } from "@/lib/recently-viewed";
import { loadCatalogOnce } from "./shop-api";
import { MiniProductCard, ProductRail } from "./MiniProductCard";

/**
 * "Recently viewed": the last products this browser opened (localStorage only, nothing is sent anywhere).
 * Pass `currentId` on a product page to record it and leave it out of the list. Renders nothing when empty.
 */
export function RecentlyViewed({ currentId, limit = 4 }: { currentId?: string; limit?: number }) {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    let alive = true;
    const ids = readRecent(); // read BEFORE recording the current product so the list is what came before
    if (currentId) pushRecent(currentId);
    const wanted = ids.filter((id) => id !== currentId).slice(0, limit);
    if (!wanted.length) return;
    loadCatalogOnce().catch(() => []).then((all) => {
      if (!alive) return;
      const byId = new Map(all.map((p) => [p.id, p]));
      setItems(wanted.map((id) => byId.get(id)).filter((p): p is Product => !!p));
    });
    return () => {
      alive = false;
    };
  }, [currentId, limit]);

  if (!items.length) return null;
  return (
    <section aria-labelledby="recent-h" className="flex flex-col gap-4" data-testid="recently-viewed">
      <Heading level={2} id="recent-h" className="lk-display-3">
        Recently viewed
      </Heading>
      <ProductRail label="Recently viewed" alignToContent>
        {items.map((p) => (
          <MiniProductCard key={p.id} product={p} />
        ))}
      </ProductRail>
    </section>
  );
}
