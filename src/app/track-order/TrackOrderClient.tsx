"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackageSearch } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { Skeleton } from "@/components/brand/Skeleton";
import { OrderStatusCard } from "@/components/shop/OrderStatusCard";
import { ReorderButton } from "@/components/shop/Reorder";
import { isEmail, isIndianMobile, trackOrder, type PublicOrder } from "@/components/shop/shop-api";

export function TrackOrderClient() {
  const sp = useSearchParams();
  const [orderId, setOrderId] = useState(sp.get("order") || "");
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<{ orderId?: string; contact?: string }>({});
  const [state, setState] = useState<{ kind: "idle" | "loading" } | { kind: "error"; message: string; title: string; notFound: boolean } | { kind: "found"; order: PublicOrder }>({ kind: "idle" });

  const submit = async () => {
    const e: typeof errors = {};
    const id = orderId.trim().toUpperCase();
    if (!id || id.length > 40) e.orderId = "Enter your order number, e.g. LK-261216-AB12CD.";
    const c = contact.trim();
    if (!(c.includes("@") ? isEmail(c) : isIndianMobile(c))) e.contact = "Enter the 10-digit mobile number or email used at checkout.";
    setErrors(e);
    if (Object.keys(e).length) return setState({ kind: "idle" }); // an old "not found" must not sit beside a field error
    setState({ kind: "loading" });
    const r = await trackOrder(id, c);
    if (r.ok) return setState({ kind: "found", order: r.order });
    const st = (r as { status?: number }).status ?? 0;
    const title = st === 404 || st === 400 ? "Order not found" : st === 0 ? "You seem to be offline" : st === 429 ? "Too many tries" : "We could not check this order";
    setState({ kind: "error", message: r.error, title, notFound: st === 404 || st === 400 });
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Heading level={1} className="lk-display-1">Track your order</Heading>
        <Text color="secondary">Enter your order number and the phone or email you used at checkout.</Text>
      </header>

      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          submit();
        }}
      >
        <TextInput
          label="Order number"
          isRequired
          placeholder="LK-261216-AB12CD"
          value={orderId}
          onChange={(v) => setOrderId(v)}
          autoCapitalize="characters"
          status={errors.orderId ? { type: "error", message: errors.orderId } : undefined}
          width="100%"
        />
        <TextInput
          label="Mobile number or email"
          isRequired
          value={contact}
          onChange={(v) => setContact(v)}
          inputMode="email"
          status={errors.contact ? { type: "error", message: errors.contact } : undefined}
          width="100%"
        />
        <Button type="submit" label="Track order" variant="primary" size="lg" className="min-h-12" isLoading={state.kind === "loading"} />
      </form>

      <div aria-live="polite">
        {state.kind === "loading" && (
          <div className="flex flex-col gap-3 rounded-container border border-border bg-surface p-6" aria-busy>
            <Skeleton height={24} width="50%" />
            <Skeleton height={40} />
            <Skeleton lines={3} />
          </div>
        )}
        {state.kind === "error" && (
          <div className="flex flex-col gap-3" role="alert" data-testid="track-error">
            <Banner status="error" title={state.title} description={state.message} icon={<PackageSearch size={18} />} collapsible={false} />
            {state.notFound ? (
              <WhatsAppButton message={`Hi, I need help tracking my order ${orderId.trim()}.`} label="Ask us on WhatsApp" variant="secondary" />
            ) : (
              <Button label="Try again" variant="secondary" onClick={submit} />
            )}
          </div>
        )}
        {state.kind === "found" && (
          <OrderStatusCard
            order={state.order}
            actions={state.order.status === "Delivered" ? <ReorderButton orderId={state.order.id} contact={contact.trim()} /> : undefined}
          />
        )}
      </div>
    </div>
  );
}
