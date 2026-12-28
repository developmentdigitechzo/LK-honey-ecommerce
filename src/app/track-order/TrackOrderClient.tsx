"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, PackageSearch, Search, Truck } from "lucide-react";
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
    if (Object.keys(e).length) return setState({ kind: "idle" });
    setState({ kind: "loading" });
    const r = await trackOrder(id, c);
    if (r.ok) return setState({ kind: "found", order: r.order });
    const st = (r as { status?: number }).status ?? 0;
    const title = st === 404 || st === 400 ? "Order not found" : st === 0 ? "You seem to be offline" : st === 429 ? "Too many tries" : "We could not check this order";
    setState({ kind: "error", message: r.error, title, notFound: st === 404 || st === 400 });
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-5">
      <header className="flex flex-col items-start gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-champagne-500/70 bg-cream/90 px-4 py-2 text-sm font-semibold text-ink shadow-low">
          <Truck aria-hidden="true" className="size-5 text-honey-deep" />
          Track your order
        </span>
        <h1 className="m-0 lk-display-2 text-ink">
          Track your <em className="italic text-honey-deep">order.</em>
        </h1>
        <p className="m-0 max-w-xl text-base leading-relaxed text-ink sm:text-lg">
          Enter your order number and the phone or email you used at checkout to see the latest status.
        </p>
      </header>

      <form
        className="flex flex-col gap-5 rounded-3xl border border-champagne-500/70 bg-cream/95 p-4 shadow-med backdrop-blur-sm sm:p-6"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          submit();
        }}
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-honey-tint text-sm font-bold text-honey-deep">
            01
          </span>
          <div>
            <h2 className="m-0 text-lg font-semibold text-ink">Order details</h2>
            <p className="m-0 mt-1 text-sm text-secondary">Use both details from your checkout.</p>
          </div>
        </div>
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
        <Button
          type="submit"
          label="Track my order"
          variant="primary"
          size="lg"
          width="100%"
          icon={<Search size={18} />}
          endContent={<ArrowRight aria-hidden="true" className="size-4" />}
          isLoading={state.kind === "loading"}
        />
      </form>

      <div aria-live="polite">
        {state.kind === "loading" && (
          <div className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-6" aria-busy>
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
