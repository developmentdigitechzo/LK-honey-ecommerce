"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Token } from "@astryxdesign/core/Token";
import type { Category, Product } from "@/types";
import { fromPrice, getAvailability, isEnquiryOnly } from "@/lib/catalog";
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
  const q = norm(f.q);
  const list = products.filter((p) => {
    if (f.category && p.categorySlug !== f.category) return false;
    if (f.size && !(p.variants?.length ? p.variants.some((v) => norm(v.size) === norm(f.size)) : norm(p.weight) === norm(f.size))) return false;
    const enquiry = isEnquiryOnly(p);
    const buyable = !enquiry && (p.variants?.length ? p.variants.some((v) => getAvailability(p, v.size).purchasable) : getAvailability(p).purchasable);
    if (f.availability === "in-stock" && !buyable) return false;
    if (f.availability === "coming-soon" && buyable) return false;
    if (q && !norm(`${p.name} ${p.category} ${p.description || ""}`).includes(q)) return false;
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
              className={`press min-h-12 rounded-full border px-4 text-sm font-medium transition-colors duration-fast ${
                on ? "border-ink bg-ink text-cream" : "border-border-control bg-surface text-primary hover:border-ink"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </span>
    </fieldset>
  );
}

export function CatalogBrowser({ products, categories, initial, lockedCategory, basePath }: CatalogBrowserProps) {
  const [f, setF] = useState<CatalogFilters>({
    q: initial.q || "",
    category: lockedCategory || initial.category || "",
    size: initial.size || "",
    availability: (AVAIL.some((a) => a.value === initial.availability) ? initial.availability : "all") as AvailabilityKey,
    sort: (SORTS.some((s) => s.value === initial.sort) ? initial.sort : "featured") as SortKey,
  });
  const [sheetOpen, setSheetOpen] = useState(false);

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
      {!lockedCategory && categories.length > 0 && (
        <ChipGroup
          label="Category"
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
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr] lg:gap-10">
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-28 flex flex-col gap-6 border-t border-border pt-4">
          {filterControls}
          {activeCount > 0 && <Button label="Clear filters" variant="ghost" icon={<X size={16} />} onClick={reset} />}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <TextInput
              type="search"
              label="Search products"
              isLabelHidden
              placeholder="Search honey, nuts…"
              startIcon="search"
              value={f.q}
              onChange={(v) => set("q", v)}
              hasClear
              width="100%"
            />
          </div>
          <div className="flex items-end gap-2">
            <span className="w-full lg:hidden">
              <Button
                label={activeCount ? `Filters and sort (${activeCount})` : "Filters and sort"}
                variant="secondary"
                width="100%"
                className="min-h-12"
                icon={<SlidersHorizontal size={16} />}
                onClick={() => setSheetOpen(true)}
              />
            </span>
            <div className="hidden w-56 lg:block">
              <Selector label="Sort by" isLabelHidden options={SORTS} value={f.sort} onChange={(v) => v && set("sort", v as SortKey)} width="100%" startIcon={<ArrowUpDown size={16} />} />
            </div>
          </div>
        </div>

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
          <ul data-guide-clear className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-3 2xl:grid-cols-4" data-testid="product-grid">
            {results.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <ProductCard product={p} priority={i < 2} />
              </li>
            ))}
          </ul>
        )}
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
