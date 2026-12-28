"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, PackageSearch, RefreshCw } from "lucide-react";
import { Dialog } from "@astryxdesign/core/Dialog";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { Product } from "@/types";
import { useCart } from "@/context/CartContext";
import { fromPrice, isEnquiryOnly } from "@/lib/catalog";
import { formatINR } from "@/components/brand/PriceTag";
import { Skeleton } from "@/components/brand/Skeleton";
import { ProductImage } from "./ProductImage";
import { fetchCatalog } from "./shop-api";

type Load = { status: "idle" | "loading" | "error" } | { status: "ready"; products: Product[] };

/** Global product search over the live catalogue (GET /api/products). Opened by `openSearch()`. */
export const SearchModal: React.FC = () => {
  const { isSearchOpen, closeSearch } = useCart();
  const router = useRouter();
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
    if (!q) return load.products.slice(0, 6);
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
    <Dialog isOpen onOpenChange={(o) => !o && closeSearch()} width={640} padding={4}>
      <div className="flex flex-col gap-4">
        <TextInput
          type="search"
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
        <div aria-live="polite" className="min-h-40">
          {load.status === "loading" || load.status === "idle" ? (
            <ul className="flex flex-col gap-3" aria-busy>
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-3">
                  <Skeleton width={56} height={56} index={i} />
                  <Skeleton lines={2} index={i} />
                </li>
              ))}
            </ul>
          ) : load.status === "error" ? (
            <EmptyState isCompact title="Could not load products" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={fetchAll} />} />
          ) : results.length === 0 ? (
            <EmptyState isCompact icon={<PackageSearch size={32} />} title={`No results for “${query}”`} description="Try “honey” or a pack size like “1 kg”." />
          ) : (
            <>
              {!query.trim() && (
                <Text size="sm" weight="semibold" color="secondary">
                  Popular
                </Text>
              )}
              <ul className="mt-2 flex flex-col">
                {results.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/product/${p.slug}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 rounded-element p-2 hover:bg-muted focus-visible:bg-muted"
                    >
                      <span className="relative size-14 shrink-0 overflow-hidden rounded-element border border-border">
                        <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="56px" showIllustrationLabel={false} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <Text weight="semibold" maxLines={1}>
                          {p.name}
                        </Text>
                        <Text size="sm" color="secondary">
                          {isEnquiryOnly(p) ? "Price coming soon" : `From ${formatINR(fromPrice(p))}`}
                        </Text>
                      </span>
                      <ArrowRight size={16} aria-hidden className="text-secondary" />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {query.trim() && results.length > 0 && <Button label={`See all results in shop`} variant="ghost" onClick={goShop} />}
      </div>
    </Dialog>
  );
};

export default SearchModal;
