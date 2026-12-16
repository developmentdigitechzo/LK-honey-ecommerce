"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, PackageSearch, RefreshCw, Search } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { TextInput } from "@astryxdesign/core/TextInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { formatINR } from "@/components/brand/PriceTag";
import { Skeleton } from "@/components/brand/Skeleton";
import { OrderStatusCard } from "@/components/shop/OrderStatusCard";
import { ReorderButton } from "@/components/shop/Reorder";
import { readConfirmation, type ConfirmationData } from "@/components/shop/confirmation";
import { isEmail, isIndianMobile, trackOrder, type PublicOrder } from "@/components/shop/shop-api";

type Live = { kind: "loading" } | { kind: "ok"; order: PublicOrder } | { kind: "error"; message: string };

/**
 * The order confirmation page. "Thank you, your order is placed" is shown only when this tab just placed the order
 * (the hand-off from checkout) or the server has returned the order. Anyone else who opens the link sees a neutral
 * "look up your order" step instead, never a success claim for an order number we have not checked.
 */
export function ConfirmationClient() {
  const id = useSearchParams().get("id") || "";
  const [data, setData] = useState<ConfirmationData | null | undefined>(undefined);
  const [live, setLive] = useState<Live>({ kind: "loading" });
  const [contact, setContact] = useState("");
  const [contactError, setContactError] = useState("");
  const [looking, setLooking] = useState(false);
  const [verifiedContact, setVerifiedContact] = useState("");

  const load = useCallback(
    async (d: ConfirmationData) => {
      setLive({ kind: "loading" });
      const r = await trackOrder(d.id, d.contact);
      setLive(r.ok ? { kind: "ok", order: r.order } : { kind: "error", message: r.error });
    },
    []
  );

  useEffect(() => {
    const d = readConfirmation(id);
    setData(d);
    if (d?.contact) {
      setVerifiedContact(d.contact);
      load(d);
    }
  }, [id, load]);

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

  if (data === undefined) {
    return (
      <div className="flex flex-col gap-4" aria-busy aria-label="Loading your order">
        <Skeleton height={180} />
        <Skeleton height={120} />
      </div>
    );
  }

  const lookup = async () => {
    const c = contact.trim();
    if (!(c.includes("@") ? isEmail(c) : isIndianMobile(c))) return setContactError("Enter the 10-digit mobile number or email used at checkout.");
    setContactError("");
    setLooking(true);
    const r = await trackOrder(id, c);
    setLooking(false);
    if (!r.ok) return setContactError(r.error);
    setVerifiedContact(c);
    setLive({ kind: "ok", order: r.order });
  };

  const confirmed = !!data || live.kind === "ok";

  /* ---- no hand-off and not verified yet: ask who they are, claim nothing */
  if (!data && live.kind !== "ok") {
    return (
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2 rounded-container border border-border bg-surface p-6">
          <Heading level={1} className="lk-display-3">{`Order ${id}`}</Heading>
          <Text color="secondary">To show this order, confirm the mobile number or email used at checkout.</Text>
        </header>
        <form
          className="flex flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            lookup();
          }}
        >
          <TextInput
            label="Mobile number or email"
            isRequired
            value={contact}
            onChange={setContact}
            inputMode="email"
            autoComplete="email"
            status={contactError ? { type: "error", message: contactError } : undefined}
            width="100%"
          />
          <Button type="submit" label="Show my order" variant="primary" icon={<Search size={16} />} isLoading={looking} />
        </form>
        <WhatsAppButton message={`Hi, I'd like to check on order ${id}.`} label="Ask us on WhatsApp" variant="ghost" isFullWidth />
      </div>
    );
  }

  const order = live.kind === "ok" ? live.order : null;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-center gap-3 rounded-container border border-border bg-surface p-6 text-center">
        <CheckCircle2 size={48} className="text-success animate-lk-fade-up motion-reduce:animate-none" aria-hidden />
        <Heading level={1} justify="center" className="lk-display-3">
          {data ? "Thank you! Your order is placed" : "Your order"}
        </Heading>
        <Text color="secondary" justify="center">{`Order number ${id}`}</Text>
        {data && (
          <Text justify="center">{`${data.paymentMethod === "Cash on Delivery" ? "Pay on delivery" : "Paid"}: ${formatINR(data.total)}`}</Text>
        )}
        <Text size="sm" color="secondary" justify="center">
          Keep your order number to track your order.
        </Text>
      </header>

      {live.kind === "loading" && confirmed ? (
        <Skeleton height={180} />
      ) : live.kind === "error" ? (
        <div className="flex flex-col gap-3" role="alert">
          <Banner status="warning" title="Could not load the live status" description={`${live.message} Your order is saved. You can check it any time with your order number.`} collapsible={false} />
          {data && <Button label="Try again" variant="secondary" icon={<RefreshCw size={14} />} onClick={() => load(data)} />}
        </div>
      ) : order ? (
        <OrderStatusCard order={order} actions={order.status === "Delivered" ? <ReorderButton orderId={order.id} contact={verifiedContact} /> : undefined} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Button label="Track order" variant="primary" href={`/track-order?order=${encodeURIComponent(id)}`} as={Link} />
        <Button label="Continue shopping" variant="secondary" href="/shop" as={Link} />
        <WhatsAppButton message={`Hi, I just placed order ${id}.`} label="WhatsApp us" variant="ghost" isFullWidth />
      </div>
    </div>
  );
}
