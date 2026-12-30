"use client";

import React from "react";
import { Card } from "@astryxdesign/core/Card";
import { Badge } from "@astryxdesign/core/Badge";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Package as PackageIcon, type LucideIcon } from "lucide-react";
import type { OrderStatus, PaymentStatus } from "@/types";
import { money } from "./ui";

/* ------------------------------------------------------------------ KPI tile */

export function KpiTile({ label, value, hint, icon }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <Card padding={4} className="admin-card min-w-0">
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          {icon && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
              <Icon icon={icon} size="sm" />
            </span>
          )}
          <Text type="supporting" color="secondary" maxLines={2}>{label}</Text>
        </HStack>
        <Text size="2xl" weight="bold" hasTabularNumbers maxLines={1}>{value}</Text>
        {hint && <Text type="supporting" color="secondary" maxLines={2}>{hint}</Text>}
      </VStack>
    </Card>
  );
}

/* ------------------------------------------------------------------ sales bars (no chart library) */

export function SalesBars({ data }: { data: { label: string; revenue: number; orders: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const total = data.reduce((s, d) => s + d.revenue, 0);
  return (
    <figure className="m-0" aria-label={`Sales per day, total ${money(total)}`}>
      <ol className="m-0 flex h-40 list-none items-end gap-1 p-0" role="list">
        {data.map((d) => {
          const h = d.revenue > 0 ? Math.max(4, Math.round((d.revenue / max) * 100)) : 0;
          return (
            <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${d.label}: ${money(d.revenue)} · ${d.orders} order${d.orders === 1 ? "" : "s"}`}>
              <span className="sr-only">{`${d.label}: ${money(d.revenue)}, ${d.orders} orders`}</span>
              <span
                aria-hidden
                className={`block w-full rounded-t-inner ${d.revenue > 0 ? "bg-honey" : "bg-muted"}`}
                style={{ height: d.revenue > 0 ? `${h}%` : "3px" }}
              />
            </li>
          );
        })}
      </ol>
      <HStack hAlign="between" className="mt-2">
        <Text type="supporting" color="secondary">{data[0]?.label}</Text>
        <Text type="supporting" color="secondary">{data[data.length - 1]?.label}</Text>
      </HStack>
    </figure>
  );
}

/* ------------------------------------------------------------------ status badges */

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Placed: "New",
  Processing: "Processing",
  Packed: "Packed",
  Shipped: "Shipped",
  Delivered: "Delivered",
  Cancelled: "Cancelled",
};

const STATUS_VARIANT: Record<OrderStatus, "warning" | "info" | "yellow" | "blue" | "success" | "neutral"> = {
  Placed: "warning",
  Processing: "info",
  Packed: "yellow",
  Shipped: "blue",
  Delivered: "success",
  Cancelled: "neutral",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={STATUS_VARIANT[status] || "neutral"} label={STATUS_LABEL[status] || status} />;
}

const PAY_VARIANT: Record<PaymentStatus, "success" | "warning" | "error" | "neutral"> = {
  Paid: "success",
  Pending: "warning",
  Failed: "error",
  Refunded: "neutral",
};

export function PaymentBadge({ status, method }: { status: PaymentStatus; method?: string }) {
  const cod = /cash/i.test(method || "");
  const label = cod && status === "Pending" ? "COD · to collect" : status;
  return <Badge variant={PAY_VARIANT[status] || "neutral"} label={label} />;
}

/* ------------------------------------------------------------------ product thumbnail with a fallback */

export function ProductThumb({ src, size = 56 }: { src?: string; size?: 40 | 56 }) {
  const [failed, setFailed] = React.useState(false);
  const box = size === 40 ? "h-10 w-10" : "h-14 w-14";
  if (!src || failed) {
    return (
      <span aria-hidden className={`flex ${box} shrink-0 items-center justify-center rounded-element bg-muted text-secondary`}>
        <Icon icon={PackageIcon} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" onError={() => setFailed(true)} className={`${box} shrink-0 rounded-element border border-border object-cover`} />;
}
