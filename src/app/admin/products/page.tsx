"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Badge } from "@astryxdesign/core/Badge";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card } from "@astryxdesign/core/Card";
import { Boxes, Eye, EyeOff, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductThumb } from "@/components/admin/widgets";
import { PageHead, Tabs, LoadingState, ErrorState, money, useApi } from "@/components/admin/ui";
import { hasVariants, isEnquiryOnly, stockOf } from "@/lib/catalog";
import type { Product } from "@/types";

type Filter = "all" | "published" | "hidden" | "enquiry" | "low";

const isPublishedStatus = (p: Product) => String(p.status || "Published") === "Published";

function priceSummary(p: Product): string {
  if (isEnquiryOnly(p)) return "Price pending · enquiry only";
  if (hasVariants(p)) {
    return (p.variants || [])
      .map((v) => `${v.size} ${Number(v.price) > 0 ? money(v.price) : "enquiry"}`)
      .join(" · ");
  }
  return `${p.weight ? `${p.weight} ` : ""}${money(p.price)}`;
}

function minTrackedStock(p: Product): number | null {
  const list = hasVariants(p) ? (p.variants || []).map((v) => stockOf(p, v)) : [stockOf(p)];
  const tracked = list.filter((s): s is number => s !== null);
  return tracked.length ? Math.min(...tracked) : null;
}

export default function ProductsPage() {
  const params = useSearchParams();
  const { call, say } = useApi();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>(() => (["all", "published", "hidden", "enquiry", "low"].includes(params?.get("filter") || "") ? (params!.get("filter") as Filter) : "all"));
  const [busyId, setBusyId] = useState("");
  const [limit, setLimit] = useState(5);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/products", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load products.");
      setProducts(r.products || []);
      fetch("/api/admin/prefs", { cache: "no-store" }).then((x) => x.json()).then((d) => d?.success && setLimit(d.prefs.lowStockThreshold)).catch(() => {});
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const all = products || [];
    return {
      all: all.length,
      published: all.filter(isPublishedStatus).length,
      hidden: all.filter((p) => !isPublishedStatus(p)).length,
      enquiry: all.filter((p) => isEnquiryOnly(p)).length,
      low: all.filter((p) => {
        const s = minTrackedStock(p);
        return s !== null && s <= limit;
      }).length,
    };
  }, [products, limit]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (products || [])
      .filter((p) => {
        if (filter === "published" && !isPublishedStatus(p)) return false;
        if (filter === "hidden" && isPublishedStatus(p)) return false;
        if (filter === "enquiry" && !isEnquiryOnly(p)) return false;
        if (filter === "low") {
          const s = minTrackedStock(p);
          if (s === null || s > limit) return false;
        }
        if (!term) return true;
        return [p.name, p.category, ...(p.variants || []).map((v) => v.sku || "")].some((s) => String(s || "").toLowerCase().includes(term));
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name));
  }, [products, q, filter, limit]);

  const setStatus = async (p: Product, publish: boolean) => {
    setBusyId(p.id);
    const r = await call("/api/products", { method: "PUT", body: { id: p.id, status: publish ? "Published" : "Unpublished" } });
    setBusyId("");
    if (r?.product) {
      setProducts((list) => (list || []).map((x) => (x.id === p.id ? r.product : x)));
      say("ok", publish ? `${p.name} is live${isEnquiryOnly(p) ? " (enquiry only)" : ""}` : `${p.name} is hidden`);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const p = toDelete;
    setBusyId(p.id);
    const r = await call(`/api/products?id=${encodeURIComponent(p.id)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (r) {
      setProducts((list) => (list || []).filter((x) => x.id !== p.id));
      say("ok", `${p.name} deleted`);
    }
  };

  return (
    <AdminShell title="Products">
      <PageHead
        title="Products"
        sub={products ? `${counts.published} live · ${counts.hidden} hidden` : undefined}
        action={
          <>
            <Button label="Inventory" variant="ghost" icon={<Icon icon={Boxes} />} href="/admin/products/inventory" as={Link} />
            <Button label="Add product" variant="primary" icon={<Icon icon={Plus} />} href="/admin/products/new" as={Link} />
          </>
        }
      />

      <TextInput label="Search products" isLabelHidden placeholder="Search by name, category or SKU" startIcon="search" value={q} onChange={setQ} hasClear width="100%" />
      <Tabs
        value={filter}
        onChange={(k) => setFilter(k as Filter)}
        tabs={[
          { key: "all", label: "All", count: counts.all },
          { key: "published", label: "Live", count: counts.published },
          { key: "hidden", label: "Hidden", count: counts.hidden },
          { key: "enquiry", label: "Price pending", count: counts.enquiry },
          { key: "low", label: "Low stock", count: counts.low },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !products ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon icon={Package} size="lg" color="secondary" />}
            title={products.length === 0 ? "No products yet" : "No products match"}
            description={products.length === 0 ? "Add your first honey to start selling." : "Try another search or tab."}
            actions={products.length === 0 ? <Button label="Add product" variant="primary" href="/admin/products/new" as={Link} /> : <Button label="Clear filters" onClick={() => { setQ(""); setFilter("all"); }} />}
          />
        </Card>
      ) : (
        <Card padding={0}>
          <List hasDividers>
            {shown.map((p) => {
              const live = isPublishedStatus(p);
              const low = minTrackedStock(p);
              return (
                <ListItem
                  key={p.id}
                  align="start"
                  startContent={<ProductThumb src={p.image} />}
                  label={
                    <Link href={`/admin/products/edit/${encodeURIComponent(p.id)}`} className="font-semibold text-primary no-underline hover:underline">
                      {p.name}
                    </Link>
                  }
                  description={
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">{priceSummary(p)}</Text>
                      <HStack gap={1} wrap="wrap">
                        <Badge variant={live ? "success" : "neutral"} label={live ? "Live" : p.status === "Draft" ? "Draft" : "Hidden"} />
                        {isEnquiryOnly(p) && <Badge variant="warning" label="Price pending" />}
                        {low !== null && low <= limit && <Badge variant={low === 0 ? "error" : "warning"} label={low === 0 ? "Sold out pack" : `Low: ${low}`} />}
                        {p.category && <Badge label={p.category} />}
                      </HStack>
                    </VStack>
                  }
                  endContent={
                    <HStack gap={1}>
                      <IconButton
                        label={live ? `Hide ${p.name}` : `Publish ${p.name}`}
                        tooltip={live ? "Hide from store" : "Publish"}
                        variant="ghost"
                        icon={<Icon icon={live ? EyeOff : Eye} />}
                        isLoading={busyId === p.id}
                        onClick={() => setStatus(p, !live)}
                      />
                      <IconButton label={`Edit ${p.name}`} tooltip="Edit" variant="ghost" icon={<Icon icon={Pencil} />} href={`/admin/products/edit/${encodeURIComponent(p.id)}`} as={Link} />
                      <IconButton label={`Delete ${p.name}`} tooltip="Delete" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setToDelete(p)} />
                    </HStack>
                  }
                />
              );
            })}
          </List>
        </Card>
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.name || "product"}?`}
        description="It disappears from the store. Past orders keep their details. Hiding it instead keeps it for later."
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}
