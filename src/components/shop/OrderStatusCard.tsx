"use client";

import React from "react";
import { ExternalLink, Truck } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { formatINR } from "@/components/brand/PriceTag";
import { isHttpsUrl } from "@/lib/safe-url";
import { OrderTimeline } from "./OrderTimeline";
import { BeeDeliveryScene } from "./BeeDeliveryScene";
import type { PublicOrder } from "./shop-api";

/** Order view shared by tracking, confirmation and account history. Only shows fields the public API returns. */
export function OrderStatusCard({ order, headingLevel = 2, actions }: { order: PublicOrder; headingLevel?: 2 | 3; actions?: React.ReactNode }) {
  const paid = order.paymentStatus === "Paid";
  return (
    <article className="flex flex-col gap-5 rounded-container border border-border bg-surface p-4 sm:p-6" data-testid="order-card">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={headingLevel} className="lk-display-4">{`Order ${order.id}`}</Heading>
          <Text size="sm" color="secondary">
            {[order.date, order.city].filter(Boolean).join(" · ")}
          </Text>
        </div>
        <span className="flex flex-wrap gap-2">
          <Badge variant={order.status === "Cancelled" ? "error" : order.status === "Delivered" ? "success" : "info"} label={order.status} />
          <Badge variant={paid ? "success" : order.paymentStatus === "Failed" ? "error" : "neutral"} label={paid ? "Paid" : `${order.paymentMethod}${order.paymentStatus ? ` · ${order.paymentStatus}` : ""}`} />
        </span>
      </header>

      <BeeDeliveryScene status={order.status} />

      <OrderTimeline status={order.status} />

      {(order.trackingId || order.trackingCourier) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-element bg-honey-tint p-3">
          <span className="flex items-center gap-2">
            <Truck size={18} aria-hidden className="text-honey-deep" />
            <Text size="sm">
              {[order.trackingCourier, order.trackingId ? `Tracking ID ${order.trackingId}` : ""].filter(Boolean).join(" · ")}
            </Text>
          </span>
          {isHttpsUrl(order.trackingUrl) && (
            <Button size="sm" variant="secondary" label="Track with courier" href={order.trackingUrl} target="_blank" rel="noopener noreferrer" icon={<ExternalLink size={14} />} />
          )}
        </div>
      )}

      <ul className="flex flex-col divide-y divide-border">
        {order.items.map((i, idx) => (
          <li key={`${i.name}-${idx}`} className="flex items-center justify-between gap-3 py-2">
            <Text size="sm">{`${i.name}${i.weight ? ` (${i.weight})` : ""} × ${i.quantity}`}</Text>
            <Text size="sm" weight="semibold" hasTabularNumbers>
              {formatINR(i.price * i.quantity)}
            </Text>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1 border-t border-border pt-3">
        {[
          ["Subtotal", formatINR(order.subtotal)],
          ...(order.discount > 0 ? [["Discount", `−${formatINR(order.discount)}`]] : []),
          ["Delivery", order.deliveryCharge > 0 ? formatINR(order.deliveryCharge) : order.deliveryPending ? "To be confirmed" : "Free"],
          ...(order.codFee && order.codFee > 0 ? [["Cash on delivery fee", formatINR(order.codFee)]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt>
              <Text size="sm" color="secondary">
                {k}
              </Text>
            </dt>
            <dd>
              <Text size="sm" hasTabularNumbers>
                {v}
              </Text>
            </dd>
          </div>
        ))}
        <div className="flex justify-between">
          <dt>
            <Text weight="bold">{order.deliveryPending ? "Total before delivery" : "Total"}</Text>
          </dt>
          <dd>
            <Text weight="bold" hasTabularNumbers>
              {formatINR(order.totalAmount)}
            </Text>
          </dd>
        </div>
      </dl>
      {actions && <div className="flex flex-wrap gap-2 border-t border-border pt-4">{actions}</div>}
    </article>
  );
}
