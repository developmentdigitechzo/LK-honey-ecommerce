"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@/components/brand/Skeleton";
import { formatINR } from "@/components/brand/PriceTag";
import type { QuoteState } from "./useShop";

function Row({ label, value, strong, accent, testId }: { label: string; value: React.ReactNode; strong?: boolean; accent?: boolean; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <Text size={strong ? "base" : "sm"} weight={strong ? "bold" : "normal"} color={strong ? "primary" : "secondary"}>
        {label}
      </Text>
      <span data-testid={testId}>
        <Text size={strong ? "lg" : "sm"} weight={strong ? "bold" : "semibold"} color={accent ? "accent" : "primary"} hasTabularNumbers>
          {value}
        </Text>
      </span>
    </div>
  );
}

/**
 * Totals from the server quote (POST /api/quote). While loading it keeps showing the last good
 * numbers; on error it says so and offers a retry instead of guessing.
 */
export function OrderTotals({ state, onRetry, estimateSubtotal }: { state: QuoteState; onRetry: () => void; estimateSubtotal: number }) {
  const q = state.status === "ready" ? state.quote : state.status === "loading" || state.status === "error" ? state.last : undefined;
  const loading = state.status === "loading";

  if (!q && loading) {
    return (
      <div className="flex flex-col gap-3" aria-busy aria-label="Calculating totals">
        <Skeleton height={14} />
        <Skeleton height={14} width="70%" />
        <Skeleton height={22} />
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 transition-opacity duration-fast ${loading ? "opacity-60" : ""}`} aria-busy={loading} aria-live="polite">
      <Row label="Subtotal" value={formatINR(q ? q.subtotal : estimateSubtotal)} testId="totals-subtotal" />
      {q && q.discount > 0 && <Row label={q.couponCode ? `Coupon ${q.couponCode}` : "Discount"} value={`−${formatINR(q.discount)}`} accent />}
      {q && (
        <Row
          label="Delivery"
          value={q.deliveryPending ? "To be confirmed" : q.deliveryCharge > 0 ? formatINR(q.deliveryCharge) : "Free"}
        />
      )}
      {q?.codFee ? <Row label="Cash on delivery fee" value={formatINR(q.codFee)} /> : null}
      {q?.deliveryPending && q.deliveryNote && (
        <Text size="sm" color="secondary">
          {q.deliveryNote}
        </Text>
      )}
      <div className="my-1 border-t border-border" />
      <Row label="Total" value={q ? formatINR(q.total) : "—"} strong testId="totals-total" />
      {state.status === "error" && (
        <div className="mt-2 flex items-start justify-between gap-2 rounded-element bg-error-muted p-3" role="alert">
          <span className="flex items-start gap-2 text-error-text">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <Text size="sm" color="inherit">
              {state.error.error}
            </Text>
          </span>
          {state.error.code !== "coupon" && <Button size="sm" variant="ghost" label="Retry" icon={<RefreshCw size={14} />} onClick={onRetry} />}
        </div>
      )}
    </div>
  );
}
