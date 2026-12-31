"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Check, Grid2X2, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Selector } from "@astryxdesign/core/Selector";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Token } from "@astryxdesign/core/Token";
import type { Category, Product } from "@/types";
import { fromPrice, getAvailability, isEnquiryOnly, matchesSearch } from "@/lib/catalog";
import { PackNote } from "./PackNote";
import { SHOP_SEARCH_EVENT, SearchField } from "./SearchField";
import { ProductCard } from "./ProductCard";

export type SortKey = "featured" | "price-asc" | "price-desc" | "name";
export type AvailabilityKey = "all" | "in-stock" | "coming-soon";

export interface CatalogFilters {
  q: string;
  category: string; // category slug or ""
  size: string; // pack size or ""
  availability: AvailabilityKey;
  sort: SortKey;
}

export interface CatalogBrowserProps {
  products: Product[];
  categories: Pick<Category, "slug" | "name">[];
  initial: Partial<CatalogFilters>;
  /** Fixed category (category pages): hides the category filter. */
  lockedCategory?: string;
  /** Show the category chip section even when the category is fixed (used by the Honey Mixed Nuts category page). */
  showLockedCategoryFilter?: boolean;
  /** Path to write the URL state to (default the current path). */
  basePath: string;
}

const SORTS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name (A–Z)" },
];
const AVAIL: { value: AvailabilityKey; label: string }[] = [
  { value: "all", label: "All" },
  { value: "in-stock", label: "Available now" },
  { value: "coming-soon", label: "On request" },
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function filterProducts(products: Product[], f: CatalogFilters): Product[] {
  const list = products.filter((p) => {
    if (f.category && p.categorySlug !== f.category) return false;
    if (f.size && !(p.variants?.length ? p.variants.some((v) => norm(v.size) === norm(f.size)) : norm(p.weight) === norm(f.size))) return false;
    const enquiry = isEnquiryOnly(p);
    const buyable = !enquiry && (p.variants?.length ? p.variants.some((v) => getAvailability(p, v.size).purchasable) : getAvailability(p).purchasable);
    if (f.availability === "in-stock" && !buyable) return false;
    if (f.availability === "coming-soon" && buyable) return false;
    if (!matchesSearch(p, f.q)) return false;
    return true;
  });
  const price = (p: Product) => fromPrice(p) || Number.POSITIVE_INFINITY; // unpriced items sort last
  switch (f.sort) {
    case "price-asc":
      return [...list].sort((a, b) => price(a) - price(b));
    case "price-desc":
      return [...list].sort((a, b) => (fromPrice(b) || -1) - (fromPrice(a) || -1));
    case "name":
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    default:
      return [...list].sort((a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }
}

function toQuery(f: CatalogFilters, locked?: string) {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.category && !locked) sp.set("category", f.category);
  if (f.size) sp.set("size", f.size);
  if (f.availability !== "all") sp.set("availability", f.availability);
  if (f.sort !== "featured") sp.set("sort", f.sort);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Chip-style single-select (Astryx Token as toggles). */
function ChipGroup<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-primary">{label}</legend>
      <span className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value || "all"}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors duration-fast ${
                on ? "border-leaf-700 bg-leaf-700 text-cream" : "border-champagne-500/60 bg-cream text-ink hover:border-leaf-700"
              }`}
            >
              {on && <Check aria-hidden="true" className="size-4" />}
              {o.label}
            </button>
          );
        })}
      </span>
    </fieldset>
  );
}

function CategoryGroup({ value, options, onChange }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const iconFor = (label: string) => {
    const name = label.toLowerCase();
    if (name === "all") return <Grid2X2 aria-hidden="true" className="size-5" />;
    if (name.includes("mixed") || name.includes("nut")) return <span aria-hidden="true" className="text-xl leading-none">🥜</span>;
    if (name.includes("honey")) return <span aria-hidden="true" className="text-xl leading-none">🍯</span>;
    return <span aria-hidden="true" className="text-xl leading-none">🌼</span>;
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 flex items-center gap-2 text-sm font-bold text-primary">
        <Grid2X2 aria-hidden="true" className="size-5 text-leaf-800" />
        Category
      </legend>
      <span className="flex flex-col gap-2" role="radiogroup" aria-label="Category">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value || "all"}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`press inline-flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 text-left text-sm font-semibold transition-colors duration-fast ${
                selected
                  ? "border-leaf-700 bg-leaf-700 text-cream shadow-low"
                  : "border-champagne-500/60 bg-cream text-ink hover:border-leaf-700 hover:bg-honey-tint/45"
              }`}
            >
              {iconFor(option.label)}
              <span className={selected ? "text-cream" : "text-ink"}>{option.label || "All"}</span>
            </button>
          );
        })}
      </span>
    </fieldset>
  );
}

export function CatalogBrowser({ products, categories, initial, lockedCategory, showLockedCategoryFilter = false, basePath }: CatalogBrowserProps) {
  const [f, setF] = useState<CatalogFilters>({
    q: initial.q || "",
    category: lockedCategory || initial.category || "",
    size: initial.size || "",
    availability: (AVAIL.some((a) => a.value === initial.availability) ? initial.availability : "all") as AvailabilityKey,
    sort: (SORTS.some((s) => s.value === initial.sort) ? initial.sort : "featured") as SortKey,
  });
  const [sheetOpen, setSheetOpen] = useState(false);

  // Searching from the header or tab bar while already on this page: same page, so apply it here.
  useEffect(() => {
    if (lockedCategory) return;
    const onSearch = (e: Event) => setF((prev) => ({ q: String((e as CustomEvent).detail || ""), category: "", size: "", availability: "all", sort: prev.sort }));
    window.addEventListener(SHOP_SEARCH_EVENT, onSearch);
    return () => window.removeEventListener(SHOP_SEARCH_EVENT, onSearch);
  }, [lockedCategory]);

  useEffect(() => {
    const url = `${basePath}${toQuery(f, lockedCategory)}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url);
  }, [f, basePath, lockedCategory]);

  const sizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => (p.variants?.length ? p.variants.map((v) => v.size) : [p.weight]).filter(Boolean).forEach((s) => set.add(s)));
    return Array.from(set).sort((a, b) => {
      const g = (s: string) => (/kg/i.test(s) ? parseFloat(s) * 1000 : parseFloat(s)) || 0;
      return g(a) - g(b);
    });
  }, [products]);

  const results = useMemo(() => filterProducts(products, f), [products, f]);
  const set = <K extends keyof CatalogFilters>(k: K, v: CatalogFilters[K]) => setF((prev) => ({ ...prev, [k]: v }));
  const activeCount = (f.category && !lockedCategory ? 1 : 0) + (f.size ? 1 : 0) + (f.availability !== "all" ? 1 : 0);
  const reset = () => setF((prev) => ({ ...prev, q: "", category: lockedCategory || "", size: "", availability: "all" }));
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name || slug;

  const filterControls = (
    <div className="flex flex-col gap-6">
      {(!lockedCategory || showLockedCategoryFilter) && categories.length > 0 && (
        <CategoryGroup
          value={f.category}
          options={[{ value: "", label: "All" }, ...categories.map((c) => ({ value: c.slug, label: c.name }))]}
          onChange={(v) => set("category", v)}
        />
      )}
      {sizes.length > 1 && (
        <ChipGroup label="Pack size" value={f.size} options={[{ value: "", label: "Any" }, ...sizes.map((s) => ({ value: s, label: s }))]} onChange={(v) => set("size", v)} />
      )}
      <ChipGroup label="Availability" value={f.availability} options={AVAIL} onChange={(v) => set("availability", v)} />
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-28 flex flex-col gap-6 rounded-3xl border border-champagne-500/45 bg-surface/90 p-5 shadow-low">
          {filterControls}
          {activeCount > 0 && <Button label="Clear filters" variant="ghost" icon={<X size={16} />} onClick={reset} />}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center gap-2 lg:gap-3">
          <div className="min-w-0 flex-1">
            <SearchField value={f.q} onChange={(v) => set("q", v)} state={!f.q.trim() ? "idle" : results.length ? "found" : "none"} count={results.length} />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-haspopup="dialog"
              aria-label={activeCount ? `Filters and sort, ${activeCount} on` : "Filters and sort"}
              className="press relative grid size-12 shrink-0 place-items-center rounded-full border-0 bg-leaf-800 text-cream lg:hidden"
            >
              <SlidersHorizontal aria-hidden="true" className="size-6" />
              {activeCount > 0 && (
                <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-honey px-1 text-xs font-bold tabular-nums text-ink ring-2 ring-surface">
                  {activeCount}
                </span>
              )}
            </button>
            <div className="hidden w-56 lg:block">
              <Selector label="Sort by" isLabelHidden options={SORTS} value={f.sort} onChange={(v) => v && set("sort", v as SortKey)} width="100%" startIcon={<ArrowUpDown size={16} />} />
            </div>
          </div>
        </div>

        <aside aria-label="Shop filters" className="flex flex-col gap-5 rounded-3xl border border-champagne-500/45 bg-surface/90 p-5 shadow-low lg:hidden">
          {filterControls}
          {activeCount > 0 && <Button label="Clear filters" variant="ghost" icon={<X size={16} />} onClick={reset} />}
        </aside>

        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <Text size="sm" color="secondary">
            {`${results.length} product${results.length === 1 ? "" : "s"}`}
          </Text>
          {f.category && !lockedCategory && <Token size="sm" label={catName(f.category)} onRemove={() => set("category", "")} />}
          {f.size && <Token size="sm" label={f.size} onRemove={() => set("size", "")} />}
          {f.availability !== "all" && <Token size="sm" label={AVAIL.find((a) => a.value === f.availability)!.label} onRemove={() => set("availability", "all")} />}
          {f.q && <Token size="sm" label={`“${f.q}”`} onRemove={() => set("q", "")} />}
        </div>

        {results.length === 0 ? (
          <div className="py-6">
            <EmptyState
              icon={<PackageSearch size={40} />}
              title={products.length ? "No products match" : "Products coming soon"}
              description={products.length ? "Try clearing a filter or searching for something else." : "Our catalogue is being set up. Please check back shortly."}
              actions={
                products.length ? <Button label="Clear all" variant="primary" onClick={reset} /> : <Button label="Back to home" href="/" as={Link} variant="primary" />
              }
            />
          </div>
        ) : (
          <ul data-guide-clear className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 xl:grid-cols-4" data-testid="product-grid">
            {results.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <ProductCard product={p} priority={i < 2} />
              </li>
            ))}
          </ul>
        )}
        {results.length > 0 && <PackNote images={results.map((p) => p.image)} className="pt-2" />}
      </div>

      <BottomSheet isOpen={sheetOpen} onOpenChange={setSheetOpen} label="Filters" height="hug" padding={4}>
        <div className="flex flex-col gap-6">
          <Text weight="semibold" size="lg">
            Filters and sort
          </Text>
          <ChipGroup label="Sort by" value={f.sort} options={SORTS} onChange={(v) => set("sort", v)} />
          {filterControls}
          <div className="sticky bottom-0 grid grid-cols-2 gap-2 bg-surface py-2">
            <Button label="Clear" variant="secondary" className="min-h-12" onClick={reset} />
            <Button label={`Show ${results.length}`} variant="primary" className="min-h-12" onClick={() => setSheetOpen(false)} />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
