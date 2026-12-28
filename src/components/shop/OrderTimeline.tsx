"use client";

import React, { useEffect, useState } from "react";
import { Check, ClipboardCheck, Home, Package, PackageCheck, Truck, XCircle } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import type { OrderStatus } from "@/types";

const STEPS: { status: OrderStatus; label: string; icon: React.ElementType }[] = [
  { status: "Placed", label: "Placed", icon: ClipboardCheck },
  { status: "Processing", label: "Processing", icon: Package },
  { status: "Packed", label: "Packed", icon: PackageCheck },
  { status: "Shipped", label: "Shipped", icon: Truck },
  { status: "Delivered", label: "Delivered", icon: Home },
];

/**
 * Order progress: Placed → Processing → Packed → Shipped → Delivered, or a Cancelled state.
 * Vertical on phones, horizontal from sm up. The fill animates once (transform only, off under reduced motion).
 */
export function OrderTimeline({ status }: { status: OrderStatus | string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(true), 60);
    return () => window.clearTimeout(t);
  }, []);

  if (status === "Cancelled") {
    return (
      <div className="flex items-center gap-3 rounded-element border border-error/40 bg-error-muted p-3 text-error-text" role="status" data-testid="order-timeline">
        <XCircle size={20} aria-hidden />
        <Text weight="semibold" color="inherit">
          This order was cancelled
        </Text>
      </div>
    );
  }

  const current = Math.max(0, STEPS.findIndex((s) => s.status === status));
  const pct = (current / (STEPS.length - 1)) * 100;

  return (
    <ol className="relative grid gap-4 sm:grid-cols-5 sm:gap-0" aria-label={`Order status: ${STEPS[current].label}`} data-testid="order-timeline">
      {/* track + animated fill (horizontal on sm+, vertical on phones) */}
      <span aria-hidden className="absolute left-4 top-4 h-[calc(100%-2rem)] w-0.5 bg-border sm:left-[10%] sm:right-[10%] sm:h-0.5 sm:w-auto" />
      <span
        aria-hidden
        className="absolute left-4 top-4 hidden h-0.5 origin-left bg-honey-deep transition-transform duration-slow ease-entrance motion-reduce:transition-none sm:block"
        style={{ width: "80%", left: "10%", transform: `scaleX(${shown ? pct / 100 : 0})` }}
      />
      <span
        aria-hidden
        className="absolute left-4 top-4 w-0.5 origin-top bg-honey-deep transition-transform duration-slow ease-entrance motion-reduce:transition-none sm:hidden"
        style={{ height: "calc(100% - 2rem)", transform: `scaleY(${shown ? pct / 100 : 0})` }}
      />
      {STEPS.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const Icon = done ? Check : s.icon;
        return (
          <li key={s.status} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center" aria-current={active ? "step" : undefined}>
            <span
              className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-medium ${
                done || active ? "border-honey-deep bg-honey-deep text-cream" : "border-border bg-surface text-secondary"
              } ${active ? "ring-4 ring-honey/30" : ""}`}
            >
              <Icon size={16} aria-hidden />
            </span>
            <Text size="sm" weight={active ? "bold" : "medium"} color={done || active ? "primary" : "secondary"}>
              {s.label}
            </Text>
          </li>
        );
      })}
    </ol>
  );
}
