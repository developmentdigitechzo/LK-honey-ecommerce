"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { ArrowLeft, Boxes, Save } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHead, Tabs, LoadingState, ErrorState, useApi } from "@/components/admin/ui";
import { ProductThumb } from "@/components/admin/widgets";
import { hasVariants, stockOf } from "@/lib/catalog";
import type { Product } from "@/types";

/** One editable row = one pack of one product (or the product itself when it has no packs). */
interface Row {
  key: string;
  product: Product;
  pack: string;
  sku?: string;
  /** null = stock not tracked. */
  stock: number | null;
}

function rowsOf(products: Product[]): Row[] {
  const rows: Row[] = [];
  for (const p of products) {
    if (hasVariants(p)) {
      for (const v of p.variants || []) rows.push({ key: `${p.id}::${v.size}`, product: p, pack: v.size, sku: v.sku, stock: stockOf(p, v) });
    } else {
      rows.push({ key: `${p.id}::`, product: p, pack: p.weight || "Single pack", sku: undefined, stock: stockOf(p) });
    }
  }
  return rows;
}

type Tab = "all" | "low" | "out" | "untracked";

export default function InventoryPage() {
  const { call, say } = useApi();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [threshold, setThreshold] = useState(5);
  const [thresholdText, setThresholdText] = useState("5");
  const [savingLimit, setSavingLimit] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  /** Edited stock text per row key (only rows the person changed). */
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [r, pref] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/prefs", { cache: "no-store" }).then((x) => x.json()).catch(() => null),
      ]);
      if (!r?.success) throw new Error(r?.error || "Could not load products.");
      setProducts(r.products || []);
      setEdits({});
      if (pref?.success) {
        setThreshold(pref.prefs.lowStockThreshold);
        setThresholdText(String(pref.prefs.lowStockThreshold));
      }
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => rowsOf(products || []), [products]);
  const counts = useMemo(
    () => ({
      all: rows.length,
      low: rows.filter((r) => r.stock !== null && r.stock > 0 && r.stock <= threshold).length,
      out: rows.filter((r) => r.stock === 0).length,
      untracked: rows.filter((r) => r.stock === null).length,
    }),
    [rows, threshold]
  );
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter((r) => (tab === "all" ? true : tab === "low" ? r.stock !== null && r.stock <= threshold : tab === "out" ? r.stock === 0 : r.stock === null))
      .filter((r) => !term || r.product.name.toLowerCase().includes(term) || r.pack.toLowerCase().includes(term) || (r.sku || "").toLowerCase().includes(term));
  }, [rows, tab, q, threshold]);

  const saveRow = async (r: Row, next: number | null) => {
    setBusy(r.key);
    const p = r.product;
    const body: Record<string, any> = { id: p.id, updatedAt: p.updatedAt };
    if (hasVariants(p)) body.variants = (p.variants || []).map((v) => (v.size === r.pack ? { ...v, stock: next } : v));
    else body.stock = next;
    const d = await call("/api/products", { method: "PUT", body });
    setBusy("");
    if (d?.product) {
      setProducts((list) => (list || []).map((x) => (x.id === d.product.id ? d.product : x)));
      setEdits((e) => {
        const { [r.key]: _gone, ...rest } = e;
        return rest;
      });
      say("ok", next === null ? `${p.name} ${r.pack}: stock tracking off` : `${p.name} ${r.pack}: ${next} in stock`);
    } else {
      load(); // refresh after a conflict so the next try uses the latest version
    }
  };

  const saveLimit = async () => {
    const n = Number(thresholdText);
    if (!Number.isInteger(n) || n < 0 || n > 1000) {
      say("err", "Enter a whole number from 0 to 1000.");
      return;
    }
    setSavingLimit(true);
    const d = await call("/api/admin/prefs", { method: "PUT", body: { lowStockThreshold: n } });
    setSavingLimit(false);
    if (d?.prefs) {
      setThreshold(d.prefs.lowStockThreshold);
      say("ok", `Low-stock limit is now ${d.prefs.lowStockThreshold}`);
    }
  };

  return (
    <AdminShell title="Inventory">
      <PageHead
        title="Inventory"
        sub="Stock for every pack size. Change a number and save."
        action={<Button label="Products" variant="ghost" icon={<Icon icon={ArrowLeft} />} href="/admin/products" as={Link} />}
      />

      <Card title="Low-stock limit">
        <Text color="secondary">A pack counts as &quot;low&quot; when this many or fewer are left. It drives the dashboard warning and the Low tab below.</Text>
        <HStack gap={2} vAlign="end" wrap="wrap">
          <TextInput label="Warn at or below" inputMode="numeric" value={thresholdText} onChange={(v) => setThresholdText(v.replace(/\D/g, "").slice(0, 4))} width={160} />
          <Button label="Save limit" icon={<Icon icon={Save} />} isLoading={savingLimit} isDisabled={thresholdText === String(threshold)} onClick={saveLimit} />
        </HStack>
      </Card>

      <TextInput label="Search inventory" isLabelHidden placeholder="Product, pack size or SKU" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      <Tabs
        value={tab}
        onChange={(k) => setTab(k as Tab)}
        tabs={[
          { key: "all", label: "All packs", count: counts.all },
          { key: "low", label: "Low", count: counts.low + counts.out },
          { key: "out", label: "Sold out", count: counts.out },
          { key: "untracked", label: "Not tracked", count: counts.untracked },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !products ? (
        <LoadingState />
      ) : rows.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={Boxes} size="lg" color="secondary" />}
            title="No products yet"
            description="Add a product with its pack sizes (for example 500 g and 1 kg). Then set how many you have of each here."
            actions={<Button label="Add product" variant="primary" href="/admin/products/new" as={Link} />}
          />
        </AxCard>
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState icon={<Icon icon={Boxes} size="lg" color="secondary" />} title="Nothing here" description={q ? "No pack matches your search." : "No packs in this group."} />
        </AxCard>
      ) : (
        <VStack gap={3}>
          {counts.untracked > 0 && tab === "all" && (
            <Banner status="info" title="Packs with “Not tracked” never run out" description="Enter a number to start counting stock. When it reaches 0 the pack shows as sold out in the store." collapsible={false} />
          )}
          {shown.map((r) => {
            const text = edits[r.key];
            const dirty = text !== undefined && text !== (r.stock === null ? "" : String(r.stock));
            const parsed = text === undefined || text === "" ? null : Number(text);
            const invalid = text !== undefined && text !== "" && (!Number.isInteger(parsed) || (parsed as number) < 0 || (parsed as number) > 100000);
            const low = r.stock !== null && r.stock <= threshold;
            return (
              <AxCard key={r.key} padding={3}>
                <VStack gap={3}>
                  <HStack gap={3} vAlign="center">
                    <ProductThumb src={r.product.image || r.product.images?.[0]} size={40} />
                    <VStack gap={0} className="min-w-0 flex-1">
                      <Text weight="semibold" maxLines={1}>{r.product.name}</Text>
                      <Text type="supporting" color="secondary" maxLines={1}>{r.pack}{r.sku ? ` · ${r.sku}` : ""}</Text>
                    </VStack>
                    {r.stock === null ? <Badge variant="neutral" label="Not tracked" /> : r.stock === 0 ? <Badge variant="error" label="Sold out" /> : low ? <Badge variant="warning" label="Low" /> : <Badge variant="success" label="In stock" />}
                  </HStack>
                  <HStack gap={2} vAlign="end" wrap="wrap">
                    <TextInput
                      label={`Stock for ${r.product.name} ${r.pack}`}
                      isLabelHidden
                      placeholder="Not tracked"
                      inputMode="numeric"
                      value={text ?? (r.stock === null ? "" : String(r.stock))}
                      onChange={(v) => setEdits((e) => ({ ...e, [r.key]: v.replace(/\D/g, "").slice(0, 6) }))}
                      status={invalid ? { type: "error", message: "Whole number, 0 or more" } : undefined}
                      width={140}
                    />
                    <Button
                      label="Save"
                      icon={<Icon icon={Save} />}
                      isDisabled={!dirty || invalid}
                      isLoading={busy === r.key}
                      onClick={() => saveRow(r, parsed)}
                    />
                    {r.stock !== null && (
                      <Button label="Stop tracking" variant="ghost" isDisabled={busy === r.key} onClick={() => saveRow(r, null)} />
                    )}
                  </HStack>
                </VStack>
              </AxCard>
            );
          })}
        </VStack>
      )}
    </AdminShell>
  );
}
