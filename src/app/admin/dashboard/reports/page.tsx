"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { DateInput } from "@astryxdesign/core/DateInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell } from "@astryxdesign/core/Table";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { ArrowLeft, BarChart3, Download, IndianRupee, Receipt, ShoppingBag, XCircle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHead, LoadingState, ErrorState, money } from "@/components/admin/ui";
import { KpiTile, SalesBars } from "@/components/admin/widgets";
import { dailySeries, downloadText, orderTime, ordersCsv, startOfDay, summarize, topProducts } from "@/components/admin/analytics";
import type { Order } from "@/types";

type DateStr = React.ComponentProps<typeof DateInput>["value"];
const ymd = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` as DateStr;
};
const DAY = 86_400_000;

export default function ReportsPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [preset, setPreset] = useState("30");
  const [from, setFrom] = useState<DateStr>(ymd(startOfDay() - 29 * DAY));
  const [to, setTo] = useState<DateStr>(ymd(Date.now()));

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/orders", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load orders.");
      setOrders(r.orders || []);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const applyPreset = (v: string) => {
    setPreset(v);
    const days = Number(v);
    setFrom(ymd(startOfDay() - (days - 1) * DAY));
    setTo(ymd(Date.now()));
  };

  const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : 0;
  const toMs = to ? new Date(`${to}T00:00:00`).getTime() + DAY : Number.POSITIVE_INFINITY;
  const inRange = useMemo(() => (orders || []).filter((o) => orderTime(o) >= fromMs && orderTime(o) < toMs), [orders, fromMs, toMs]);
  const sum = useMemo(() => summarize(inRange, fromMs, toMs), [inRange, fromMs, toMs]);
  const cancelled = inRange.filter((o) => o.status === "Cancelled").length;
  const days = Math.max(1, Math.min(90, Math.round((Math.min(toMs, startOfDay() + DAY) - fromMs) / DAY)));
  const series = useMemo(() => dailySeries(inRange, days, new Date(Math.min(toMs - 1, Date.now()))), [inRange, days, toMs]);
  const top = useMemo(() => topProducts(inRange, 10), [inRange]);

  return (
    <AdminShell title="Reports">
      <PageHead
        title="Sales report"
        action={
          <>
            <Button label="Dashboard" variant="ghost" icon={<Icon icon={ArrowLeft} />} href="/admin/dashboard" as={Link} />
            <Button
              label="Export orders CSV"
              icon={<Icon icon={Download} />}
              isDisabled={!inRange.length}
              onClick={() => downloadText(`lk-orders-${from}-to-${to}.csv`, ordersCsv(inRange))}
            />
          </>
        }
      />

      <SegmentedControl label="Quick range" value={preset} onChange={applyPreset} size="sm">
        <SegmentedControlItem value="7" label="7 days" />
        <SegmentedControlItem value="30" label="30 days" />
        <SegmentedControlItem value="90" label="90 days" />
      </SegmentedControl>
      <HStack gap={3} wrap="wrap">
        <DateInput label="From" value={from} max={to} onChange={(v) => { setPreset(""); setFrom(v); }} />
        <DateInput label="To" value={to} min={from} onChange={(v) => { setPreset(""); setTo(v); }} />
      </HStack>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !orders ? (
        <LoadingState rows={4} />
      ) : (
        <>
          <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
            <KpiTile icon={IndianRupee} label="Revenue" value={money(sum.revenue)} />
            <KpiTile icon={ShoppingBag} label="Orders" value={sum.orders} />
            <KpiTile icon={Receipt} label="Average order" value={money(Math.round(sum.aov))} />
            <KpiTile icon={XCircle} label="Cancelled" value={cancelled} />
          </Grid>
          {inRange.length === 0 ? (
            <Card>
              <EmptyState icon={<Icon icon={BarChart3} size="lg" color="secondary" />} title="No orders in this period" description="Pick a wider date range." />
            </Card>
          ) : (
            <>
              <Card title="Revenue per day">
                <SalesBars data={series} />
              </Card>
              <Card title="Top products by revenue" padding={0}>
                <div className="overflow-x-auto">
                  <Table density="compact">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell>Product</TableHeaderCell>
                        <TableHeaderCell>Units</TableHeaderCell>
                        <TableHeaderCell>Revenue</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {top.map((t) => (
                        <TableRow key={t.name}>
                          <TableCell>{t.name}</TableCell>
                          <TableCell><Text hasTabularNumbers>{t.units}</Text></TableCell>
                          <TableCell><Text hasTabularNumbers weight="semibold">{money(t.revenue)}</Text></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </AdminShell>
  );
}
