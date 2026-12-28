"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, RefreshCw, X } from "lucide-react";
import { Dialog } from "@astryxdesign/core/Dialog";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { Product } from "@/types";
import { useCart } from "@/context/CartContext";
import { fromPrice, isEnquiryOnly } from "@/lib/catalog";
import { formatINR } from "@/components/brand/PriceTag";
import { Skeleton } from "@/components/brand/Skeleton";
import { useMediaQuery } from "@/components/common/useMediaQuery";
import { BRAND, whatsappLink } from "@/config/brand";
import { ProductImage } from "./ProductImage";
import { fetchCatalog } from "./shop-api";

type Load = { status: "idle" | "loading" | "error" } | { status: "ready"; products: Product[] };

/** Global product search over the live catalogue (GET /api/products). Opened by `openSearch()`. */
export const SearchModal: React.FC = () => {
  const { isSearchOpen, closeSearch } = useCart();
  const router = useRouter();
  const isPhone = useMediaQuery("(max-width: 639px)");
  const [query, setQuery] = useState("");
  const [load, setLoad] = useState<Load>({ status: "idle" });

  const fetchAll = () => {
    setLoad({ status: "loading" });
    fetchCatalog().then((r) => setLoad(r.ok ? { status: "ready", products: r.products || [] } : { status: "error" }));
  };

  useEffect(() => {
    if (isSearchOpen && load.status !== "ready" && load.status !== "loading") fetchAll();
    if (!isSearchOpen) setQuery("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSearchOpen]);

  const results = useMemo(() => {
    if (load.status !== "ready") return [];
    const q = query.trim().toLowerCase();
    if (!q) return load.products;
    return load.products.filter((p) =>
      [p.name, p.category, p.description, ...(p.variants || []).map((v) => `${v.size} ${v.sku || ""}`)].join(" ").toLowerCase().includes(q)
    );
  }, [load, query]);

  if (!isSearchOpen) return null;

  const goShop = () => {
    closeSearch();
    router.push(`/shop${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  return (
    <Dialog isOpen onOpenChange={(o) => !o && closeSearch()} width={640} padding={4} variant={isPhone ? "fullscreen" : "standard"}>
      <div role="search" className="flex flex-col gap-4">
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1">
            <TextInput
              type="search"
              size="lg"
              label="Search products"
              isLabelHidden
              placeholder="Search honey, nuts…"
              startIcon="search"
              value={query}
              onChange={setQuery}
              onEnter={goShop}
              hasClear
              hasAutoFocus
              enterKeyHint="search"
              width="100%"
            />
          </span>
          <IconButton label="Close search" variant="ghost" icon={<X className="size-5" />} onClick={closeSearch} className="-mr-2 size-12 shrink-0" />
        </div>
        <div aria-live="polite" className="min-h-40">
          {load.status === "loading" || load.status === "idle" ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-busy aria-label="Loading products">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-3">
                  <Skeleton width={64} height={64} index={i} />
                  <Skeleton lines={2} index={i} />
                </li>
              ))}
            </ul>
          ) : load.status === "error" ? (
            <EmptyState isCompact title="Could not load products" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={fetchAll} />} />
          ) : results.length === 0 ? (
            <EmptyState
              isCompact
              title={query.trim() ? `No results for “${query.trim().length > 40 ? `${query.trim().slice(0, 40)}…` : query.trim()}”` : "No products listed yet"}
              description="We don't have that listed. Ask us on WhatsApp."
              actions={
                <Button
                  label="Ask on WhatsApp"
                  variant="secondary"
                  href={whatsappLink(`Hi ${BRAND.shortName}, do you have ${query.trim() || "honey available"}?`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-12"
                />
              }
            />
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {results.map((p) => (
                <li key={p.id} className="border-b border-border last:border-b-0">
                  <Link
                    href={`/product/${p.slug}`}
                    onClick={closeSearch}
                    className="press flex min-h-20 items-center gap-4 rounded-element py-2 no-underline hover:bg-muted focus-visible:bg-muted"
                  >
                    <span className="relative size-16 shrink-0 overflow-hidden rounded-element border border-border">
                      <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="64px" showIllustrationLabel={false} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="lk-card-title text-ink">{p.name}</span>
                      <span className="text-sm text-secondary">{isEnquiryOnly(p) ? "Price coming soon" : `From ${formatINR(fromPrice(p))}`}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-secondary" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {load.status === "ready" && <Button label={query.trim() && results.length > 0 ? "See all results in shop" : "Browse the shop"} variant="ghost" onClick={goShop} className="min-h-12" />}
      </div>
    </Dialog>
  );
};

export default SearchModal;
