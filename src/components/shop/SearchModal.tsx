"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, PackageSearch, RefreshCw, X } from "lucide-react";
import { Dialog } from "@astryxdesign/core/Dialog";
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
import { WhatsAppGlyph } from "@/components/brand/WhatsAppButton";
import { ProductImage } from "./ProductImage";
import { SHOP_SEARCH_EVENT, SearchField, type SearchState } from "./SearchField";
import { fetchCatalog } from "./shop-api";

type Load = { status: "idle" | "loading" | "error" } | { status: "ready"; products: Product[] };

const RECENT_KEY = "lk_recent_searches";
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 3) : [];
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  const t = q.trim();
  if (t.length < 2) return;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 3)));
  } catch {}
}

/** The product name with the typed letters marked. */
function Marked({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/** Keeps the panel inside the part of the screen the phone keyboard leaves free. */
function useVisibleArea(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) return;
    const fit = () => {
      ref.current?.style.setProperty("--vv-h", `${vv.height}px`);
      ref.current?.style.setProperty("--vv-top", `${vv.offsetTop}px`);
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [on]);
  return ref;
}

/** Global product search over the live catalogue (GET /api/products). Opened by `openSearch()`. */
export const SearchModal: React.FC = () => {
  const { isSearchOpen, closeSearch } = useCart();
  const router = useRouter();
  const isPhone = useMediaQuery("(max-width: 639px)");
  const [query, setQuery] = useState("");
  const [load, setLoad] = useState<Load>({ status: "idle" });
  const [recent, setRecent] = useState<string[]>([]);
  const area = useVisibleArea(isSearchOpen);

  const fetchAll = () => {
    setLoad({ status: "loading" });
    fetchCatalog().then((r) => setLoad(r.ok ? { status: "ready", products: r.products || [] } : { status: "error" }));
  };

  useEffect(() => {
    if (isSearchOpen && load.status !== "ready" && load.status !== "loading") fetchAll();
    if (isSearchOpen) setRecent(readRecent());
    else setQuery("");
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

  // The button just pressed goes away, so keep the place by moving to the field.
  const focusField = () => area.current?.querySelector("input")?.focus();
  const typed = query.trim();
  const state: SearchState = load.status === "error" ? "error" : load.status !== "ready" ? "loading" : !typed ? "idle" : results.length ? "found" : "none";
  const goShop = () => {
    if (state === "found") saveRecent(typed);
    closeSearch();
    if (window.location.pathname === "/shop") window.dispatchEvent(new CustomEvent(SHOP_SEARCH_EVENT, { detail: typed }));
    else router.push(`/shop${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  return (
    <Dialog isOpen onOpenChange={(o) => !o && closeSearch()} width={640} padding={0} variant={isPhone ? "fullscreen" : "standard"} aria-label="Search">
      <div role="search" ref={area} className="lk-sp">
        <div className="lk-sp-dock">
          <SearchField value={query} onChange={setQuery} onEnter={goShop} state={state} count={results.length} autoFocus />
          <IconButton label="Close search" variant="ghost" icon={<X className="size-6" />} onClick={closeSearch} className="size-12 shrink-0" />
        </div>
        <div className="lk-sp-body">
          {load.status === "ready" && !typed && recent.length > 0 && (
            <div className="lk-sp-recent" role="group" aria-label="Recent searches">
              {recent.map((r) => (
                <button key={r} type="button" onClick={() => {
                    setQuery(r);
                    focusField();
                  }}>
                  <History aria-hidden="true" />
                  {r}
                </button>
              ))}
            </div>
          )}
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
            <EmptyState isCompact title="Could not load products" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={() => {
              fetchAll();
              focusField();
            }} />} />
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
            <ul className="lk-sp-list">
              {results.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/product/${p.slug}`}
                    onClick={() => {
                      saveRecent(query);
                      closeSearch();
                    }}
                    className="press lk-sp-row"
                  >
                    <span className="lk-sp-photo">
                      <ProductImage src={p.image} slug={p.slug} name={p.name} sizes="76px" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="lk-card-title text-ink">
                        <Marked text={p.name} q={typed} />
                      </span>
                      <span className="text-sm text-secondary">{(p.variants?.length ? p.variants.map((v) => v.size) : [p.weight]).filter(Boolean).join(", ")}</span>
                    </span>
                    <span className="shrink-0 text-right text-base font-bold tabular-nums text-ink">{isEnquiryOnly(p) ? <span className="text-sm font-medium text-secondary">Ask for price</span> : formatINR(fromPrice(p))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {load.status === "ready" && !typed && (
            <div className="lk-sp-quick">
              <Link href="/track-order" onClick={closeSearch} className="press">
                <PackageSearch aria-hidden="true" />
                Track my order
              </Link>
              <a href={whatsappLink(`Hi ${BRAND.shortName}, I have a question.`)} target="_blank" rel="noopener noreferrer" className="press">
                <WhatsAppGlyph />
                Ask us
              </a>
            </div>
          )}
          {state === "found" && <Button label="See in shop" variant="secondary" width="100%" onClick={goShop} className="mt-4 min-h-12" />}
        </div>
      </div>
    </Dialog>
  );
};

export default SearchModal;
