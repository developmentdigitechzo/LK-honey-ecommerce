"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, PackageSearch } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { formatINR } from "@/components/brand/PriceTag";
import { Skeleton } from "@/components/brand/Skeleton";
import { OrderStatusCard } from "@/components/shop/OrderStatusCard";
import { readConfirmation, type ConfirmationData } from "@/components/shop/confirmation";
import { trackOrder, type PublicOrder } from "@/components/shop/shop-api";

export function ConfirmationClient() {
  const id = useSearchParams().get("id") || "";
  const [data, setData] = useState<ConfirmationData | null | undefined>(undefined);
  const [order, setOrder] = useState<PublicOrder | null>(null);

  useEffect(() => {
    const d = readConfirmation(id);
    setData(d);
    if (d?.contact) trackOrder(d.id, d.contact).then((r) => r.ok && setOrder(r.order));
  }, [id]);

  if (!id) {
    return (
      <EmptyState
        headingLevel={1}
        icon={<PackageSearch size={40} />}
        title="No order to show"
        description="Looking for an order? Track it with your order number."
        actions={<Button label="Track an order" variant="primary" href="/track-order" as={Link} />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-center gap-3 rounded-container border border-border bg-surface p-6 text-center">
        <CheckCircle2 size={48} className="text-success animate-lk-fade-up" aria-hidden />
        <Heading level={1} justify="center">
          Thank you! Your order is placed
        </Heading>
        <Text color="secondary" justify="center">{`Order number ${id}`}</Text>
        {data && (
          <Text justify="center">{`${data.paymentMethod === "Cash on Delivery" ? "Pay on delivery" : "Paid"}: ${formatINR(data.total)}`}</Text>
        )}
        <Text size="sm" color="secondary" justify="center">
          Keep your order number to track your order.
        </Text>
      </header>

      {data === undefined ? (
        <Skeleton height={180} />
      ) : order ? (
        <OrderStatusCard order={order} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Button label="Track order" variant="primary" href={`/track-order?order=${encodeURIComponent(id)}`} as={Link} />
        <Button label="Continue shopping" variant="secondary" href="/shop" as={Link} />
        <WhatsAppButton message={`Hi, I just placed order ${id}.`} label="WhatsApp us" variant="ghost" isFullWidth />
      </div>
    </div>
  );
}
