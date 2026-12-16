"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Grid } from "@astryxdesign/core/Grid";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Badge } from "@astryxdesign/core/Badge";
import {
  IndianRupee, ShoppingBag, PackageOpen, Receipt, Plus, ListChecks, AlertTriangle, PackageCheck, ExternalLink, BarChart3, Boxes,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHead, LoadingState, ErrorState, money, fmtDate } from "@/components/admin/ui";
import { KpiTile, SalesBars, OrderStatusBadge } from "@/components/admin/widgets";
import { dailySeries, lowStock, needsAction, orderTime, startOfDay, summarize } from "@/components/admin/analytics";
import { useAdminAuth } from "@/context/AdminAuthContext";
import type { Order, Product } from "@/types";

type Range = "today" | "7d" | "30d";

export default function DashboardPage() {
  const { user } = useAdminAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState<Range>("7d");

  const load = useCallback(async () => {
    setError("");
    try {
      const [o, p] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/products", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (o?.success === false) throw new Error(o.error);
      setOrders(Array.isArray(o?.orders) ? o.orders : []);
      setProducts(Array.isArray(p?.products) ? p.products : []);
    } catch (e: any) {
      setError(e?.message || "Could not load the dashboard.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const kpi = useMemo(() => {
    if (!orders) return null;
    const today = startOfDay();
    const from = range === "today" ? today : range === "7d" ? today - 6 * 86_400_000 : today - 29 * 86_400_000;
    return {
      sel: summarize(orders, from),
      today: summarize(orders, today),
      toPack: orders.filter((o) => o.status === "Placed" || o.status === "Processing").length,
      review: orders.filter((o) => o.needsReview).length,
    };
  }, [orders, range]);
  const series = useMemo(() => (orders ? dailySeries(orders, 14) : []), [orders]);
  const actionList = useMemo(
    () => (orders || []).filter(needsAction).sort((a, b) => orderTime(b) - orderTime(a)).slice(0, 6),
    [orders]
  );
  const low = useMemo(() => (products ? lowStock(products, 5).slice(0, 8) : []), [products]);
  const enquiryOnly = useMemo(
    () => (products || []).filter((p) => p.status === "Published" && !(p.variants?.length ? p.variants.some((v) => Number(v.price) > 0) : Number(p.price) > 0)).length,
    [products]
  );

  const hello = user?.name && user.name !== "Owner" && user.name !== "Admin" ? `Hello, ${user.name}` : "Dashboard";
  const rangeLabel = range === "today" ? "Today" : range === "7d" ? "Last 7 days" : "Last 30 days";

  return (
    <AdminShell title="Dashboard">
      <PageHead
        title={hello}
        sub={new Date(now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        action={
          <>
            <Button label="Add product" icon={<Icon icon={Plus} />} href="/admin/products/new" as={Link} variant="primary" />
            <Button label="New orders" icon={<Icon icon={ListChecks} />} href="/admin/orders?tab=new" as={Link} />
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !orders || !kpi ? (
        <LoadingState rows={5} />
      ) : (
        <VStack gap={4}>
          <SegmentedControl label="Period" value={range} onChange={(v) => setRange(v as Range)} size="sm">
            <SegmentedControlItem value="today" label="Today" />
            <SegmentedControlItem value="7d" label="7 days" />
            <SegmentedControlItem value="30d" label="30 days" />
          </SegmentedControl>

          <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
            <KpiTile icon={IndianRupee} label={`Revenue · ${rangeLabel}`} value={money(kpi.sel.revenue)} hint={`Today ${money(kpi.today.revenue)}`} />
            <KpiTile icon={ShoppingBag} label={`Orders · ${rangeLabel}`} value={kpi.sel.orders} hint={`Today ${kpi.today.orders}`} />
            <KpiTile icon={Receipt} label="Average order" value={money(Math.round(kpi.sel.aov))} hint={rangeLabel} />
            <KpiTile icon={PackageOpen} label="To pack" value={kpi.toPack} hint={kpi.review ? `${kpi.review} need review` : "New + processing"} />
          </Grid>

          {orders.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Icon icon={PackageCheck} size="lg" color="accent" />}
                title="Your store is ready for its first order"
                description="New orders show up here with what to pack next. Check your products and prices meanwhile."
                actions={
                  <>
                    <Button label="Check products" href="/admin/products" as={Link} variant="primary" />
                    <Button label="View store" href="/" as={Link} icon={<Icon icon={ExternalLink} />} target="_blank" />
                  </>
                }
              />
            </Card>
          ) : (
            <Grid columns={{ minWidth: 300, repeat: "fit" }} gap={4}>
              <Card
                title="Needs action"
                action={<Button label="All orders" size="sm" variant="ghost" href="/admin/orders" as={Link} />}
              >
                {actionList.length === 0 ? (
                  <EmptyState isCompact icon={<Icon icon={PackageCheck} color="success" />} title="All caught up" description="No orders waiting to be packed." />
                ) : (
                  <List hasDividers edge="flush">
                    {actionList.map((o) => (
                      <ListItem
                        key={o.id}
                        href={`/admin/orders?id=${encodeURIComponent(o.id)}`}
                        label={`${o.customer?.fullName || "Customer"} · ${money(o.totalAmount)}`}
                        description={`${o.id} · ${fmtDate(orderTime(o))}`}
                        endContent={o.needsReview ? <Badge variant="error" label="Review" /> : <OrderStatusBadge status={o.status} />}
                      />
                    ))}
                  </List>
                )}
              </Card>

              <Card title="Sales · last 14 days" action={<Button label="Reports" size="sm" variant="ghost" icon={<Icon icon={BarChart3} />} href="/admin/dashboard/reports" as={Link} />}>
                <SalesBars data={series} />
              </Card>
            </Grid>
          )}

          <Grid columns={{ minWidth: 300, repeat: "fit" }} gap={4}>
            <Card title="Low stock" action={<Button label="Products" size="sm" variant="ghost" href="/admin/products" as={Link} />}>
              {low.length === 0 ? (
                <EmptyState
                  isCompact
                  icon={<Icon icon={Boxes} color="secondary" />}
                  title="Nothing running low"
                  description="Only packs with stock tracking turned on are checked."
                />
              ) : (
                <List hasDividers edge="flush">
                  {low.map((r) => (
                    <ListItem
                      key={`${r.productId}-${r.pack}`}
                      href={`/admin/products/edit/${encodeURIComponent(r.productId)}`}
                      label={r.name}
                      description={r.pack}
                      endContent={<Badge variant={r.stock === 0 ? "error" : "warning"} label={r.stock === 0 ? "Sold out" : `${r.stock} left`} />}
                    />
                  ))}
                </List>
              )}
            </Card>
            {enquiryOnly > 0 && (
              <Card title="Price pending">
                <HStack gap={2} vAlign="start">
                  <Icon icon={AlertTriangle} color="warning" />
                  <Text color="secondary">
                    {enquiryOnly} published product{enquiryOnly === 1 ? "" : "s"} show &quot;Ask on WhatsApp&quot; until you add a price.
                  </Text>
                </HStack>
                <Button label="Review products" size="sm" href="/admin/products?filter=enquiry" as={Link} />
              </Card>
            )}
          </Grid>
        </VStack>
      )}
    </AdminShell>
  );
}
