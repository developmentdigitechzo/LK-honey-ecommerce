"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { Category, Product } from "@/types";
import { CatalogBrowser, type CatalogFilters } from "./CatalogBrowser";

type Props = {
  products: Product[];
  categories: Pick<Category, "slug" | "name">[];
  basePath: string;
  lockedCategory?: string;
  showLockedCategoryFilter?: boolean;
};

function WithQuery(props: Props) {
  const sp = useSearchParams();
  const get = (k: string) => sp.get(k) || "";
  return (
    <CatalogBrowser
      {...props}
      initial={{ q: get("q"), category: get("category"), size: get("size"), availability: get("availability") as CatalogFilters["availability"], sort: get("sort") as CatalogFilters["sort"] }}
    />
  );
}

/**
 * The shop page is cached (no server-side searchParams), so the filters in the address bar are read here, in the browser.
 * The cached HTML already contains the full, unfiltered list; the filtered view replaces it once the query is known.
 */
export function ShopCatalog(props: Props) {
  return (
    <Suspense fallback={<CatalogBrowser {...props} initial={{}} />}>
      <WithQuery {...props} />
    </Suspense>
  );
}
