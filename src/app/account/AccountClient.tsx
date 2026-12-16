"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Home, LogIn, LogOut, MapPin, Package, RefreshCw, Search, User } from "lucide-react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { TabList, Tab } from "@astryxdesign/core/TabList";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Banner } from "@astryxdesign/core/Banner";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Badge } from "@astryxdesign/core/Badge";
import type { Order } from "@/types";
import { getCourierTrackingUrl } from "@/lib/shipping";
import { Skeleton } from "@/components/brand/Skeleton";
import { OrderStatusCard } from "@/components/shop/OrderStatusCard";
import { ReorderButton } from "@/components/shop/Reorder";
import { formatINR } from "@/components/brand/PriceTag";
import { STORAGE_KEYS, isIndianMobile, phoneDigits, type PublicOrder } from "@/components/shop/shop-api";

interface Me {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
}

type Session = { kind: "loading" } | { kind: "guest" } | { kind: "error" } | { kind: "ok"; me: Me };

const toPublic = (o: Order & { codFee?: number }): PublicOrder => ({
  id: o.id,
  date: o.date,
  status: o.status,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  items: (o.items || []).map((i) => ({ name: i.name, weight: i.weight, quantity: i.quantity, price: i.price })),
  subtotal: o.subtotal,
  deliveryCharge: o.deliveryCharge,
  codFee: o.codFee,
  discount: o.discount,
  totalAmount: o.totalAmount,
  trackingId: o.trackingId,
  trackingCourier: o.trackingCourier,
  trackingUrl: getCourierTrackingUrl(o.trackingCourier) || undefined,
  city: o.customer?.city,
});

export function AccountClient() {
  const router = useRouter();
  const [session, setSession] = useState<Session>({ kind: "loading" });

  const loadMe = () => {
    setSession({ kind: "loading" });
    fetch("/api/customers/me")
      .then(async (r) => {
        if (r.status === 401 || r.status === 404) return setSession({ kind: "guest" });
        const d = await r.json().catch(() => null);
        setSession(d?.success ? { kind: "ok", me: d.customer } : { kind: "error" });
      })
      .catch(() => setSession({ kind: "error" }));
  };
  useEffect(loadMe, []);

  const logout = async () => {
    await fetch("/api/customers/logout", { method: "POST" }).catch(() => {});
    try {
      localStorage.removeItem(STORAGE_KEYS.user);
    } catch {}
    setSession({ kind: "guest" });
    router.refresh();
  };

  if (session.kind === "loading") {
    return (
      <div className="flex justify-center py-24" aria-busy>
        <Spinner size="lg" label="Loading your account" />
      </div>
    );
  }
  if (session.kind === "error") {
    return <EmptyState headingLevel={1} title="Could not load your account" description="Check your connection and try again." actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={loadMe} />} />;
  }
  if (session.kind === "guest") {
    return (
      <div className="mx-auto max-w-xl rounded-container border border-border bg-surface py-12" data-testid="account-guest">
        <EmptyState
          headingLevel={1}
          icon={<User size={40} />}
          title="Sign in to your account"
          description="See your orders and save your address for faster checkout. You can also check out as a guest."
          actions={
            <>
              <Button label="Sign in" variant="primary" href="/login" as={Link} icon={<LogIn size={16} />} />
              <Button label="Track an order" variant="secondary" href="/track-order" as={Link} icon={<Search size={16} />} />
            </>
          }
        />
      </div>
    );
  }

  const me = session.me;
  return <SignedIn me={me} onLogout={logout} onSaved={(m) => setSession({ kind: "ok", me: m })} />;
}

type OrdersState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ok"; orders: Order[] };

function SignedIn({ me, onLogout, onSaved }: { me: Me; onLogout: () => void; onSaved: (m: Me) => void }) {
  const [tab, setTab] = useState("home");
  const [orders, setOrders] = useState<OrdersState>({ kind: "loading" });
  const load = () => {
    setOrders({ kind: "loading" });
    fetch("/api/orders?mine=1")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.success) return setOrders({ kind: "error", message: d?.error || "Could not load your orders." });
        setOrders({ kind: "ok", orders: (d.orders as Order[]).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) });
      })
      .catch(() => setOrders({ kind: "error", message: "You seem to be offline." }));
  };
  useEffect(load, []);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 max-w-full flex-col gap-1">
          <div className="min-w-0 max-w-full break-all [&_h1]:break-all [&_h1]:[overflow-wrap:anywhere]"><Heading level={1}>{`Hello, ${(me.name?.split(" ")[0] || "there").slice(0, 40)}`}</Heading></div>
          <span className="[overflow-wrap:anywhere]"><Text color="secondary">{me.email}</Text></span>
        </div>
        <Button label="Sign out" variant="ghost" icon={<LogOut size={16} />} onClick={onLogout} />
      </header>
      <TabList value={tab} onChange={setTab} hasDivider>
        <Tab value="home" label="Home" icon={<Home size={16} />} />
        <Tab value="orders" label="Orders" icon={<Package size={16} />} />
        <Tab value="profile" label="Profile & address" icon={<MapPin size={16} />} />
      </TabList>
      {tab === "home" ? (
        <AccountHome me={me} orders={orders} onRetry={load} goTo={setTab} />
      ) : tab === "orders" ? (
        <Orders state={orders} onRetry={load} />
      ) : (
        <Profile me={me} onSaved={onSaved} />
      )}
    </div>
  );
}

const itemsSummary = (o: Order) =>
  (o.items || [])
    .map((i) => `${i.name}${i.weight ? ` ${i.weight}` : ""}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`)
    .join(", ");

/** Signed-in home: the last order with a one-tap "Buy again", and the saved delivery address. */
function AccountHome({ me, orders, onRetry, goTo }: { me: Me; orders: OrdersState; onRetry: () => void; goTo: (tab: string) => void }) {
  const last = orders.kind === "ok" ? orders.orders[0] : undefined;
  return (
    <div className="grid gap-4 md:grid-cols-2" data-testid="account-home">
      <section aria-labelledby="acc-last" className="flex flex-col gap-3 rounded-container border border-border bg-surface p-4 sm:p-6">
        <Heading level={2} id="acc-last">
          Your last order
        </Heading>
        {orders.kind === "loading" ? (
          <div aria-busy aria-label="Loading your last order" className="flex flex-col gap-3">
            <Skeleton height={20} width="60%" />
            <Skeleton height={44} />
          </div>
        ) : orders.kind === "error" ? (
          <div className="flex flex-col items-start gap-3">
            <Text color="secondary">{orders.message}</Text>
            <Button label="Retry" variant="secondary" icon={<RefreshCw size={14} />} onClick={onRetry} />
          </div>
        ) : !last ? (
          <div className="flex flex-col items-start gap-3">
            <Text color="secondary">No orders yet. Orders you place while signed in show up here. For an order placed as a guest, use Track order with the order number.</Text>
            <Button label="Shop honey" variant="honey" href="/shop" as={Link} />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Text weight="semibold">{`Order ${last.id}`}</Text>
              <Badge variant={last.status === "Cancelled" ? "error" : last.status === "Delivered" ? "success" : "info"} label={last.status} />
            </div>
            <Text size="sm" color="secondary">
              {[last.date, formatINR(last.totalAmount)].filter(Boolean).join(" · ")}
            </Text>
            <Text size="sm">{itemsSummary(last)}</Text>
            <div className="flex flex-wrap gap-2 pt-1">
              {last.status === "Delivered" && <ReorderButton orderId={last.id} />}
              <Button label="View details" variant="secondary" onClick={() => goTo("orders")} />
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="acc-addr" className="flex flex-col gap-3 rounded-container border border-border bg-surface p-4 sm:p-6">
        <Heading level={2} id="acc-addr">
          Saved address
        </Heading>
        {me.address ? (
          <>
            <Text as="p" className="whitespace-pre-line">
              {me.address}
            </Text>
            {me.phone && <Text size="sm" color="secondary">{me.phone}</Text>}
          </>
        ) : (
          <Text color="secondary">No address saved yet. Save one and checkout fills itself in.</Text>
        )}
        <div>
          <Button label={me.address ? "Edit address" : "Add address"} variant="secondary" icon={<MapPin size={16} />} onClick={() => goTo("profile")} />
        </div>
      </section>
    </div>
  );
}

function Orders({ state, onRetry }: { state: OrdersState; onRetry: () => void }) {
  if (state.kind === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy aria-label="Loading orders">
        <Skeleton height={160} />
        <Skeleton height={160} index={2} />
      </div>
    );
  }
  if (state.kind === "error") {
    return <EmptyState title="Could not load orders" description={state.message} actions={<Button label="Retry" icon={<RefreshCw size={14} />} onClick={onRetry} />} />;
  }
  if (!state.orders.length) {
    return (
      <div className="rounded-container border border-border bg-surface py-10">
        <EmptyState icon={<Package size={40} />} title="No orders yet" description="Orders you place while signed in show up here. For an order placed as a guest, use Track order with the order number and your phone or email." actions={<Button label="Shop now" variant="honey" href="/shop" as={Link} />} />
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {state.orders.map((o) => (
        <li key={o.id}>
          <OrderStatusCard order={toPublic(o)} actions={o.status === "Delivered" ? <ReorderButton orderId={o.id} /> : undefined} />
        </li>
      ))}
    </ul>
  );
}

function Profile({ me, onSaved }: { me: Me; onSaved: (m: Me) => void }) {
  const [form, setForm] = useState({ name: me.name || "", phone: me.phone || "", address: me.address || "" });
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string }>({ kind: "idle" });
  const phoneErr = form.phone && !isIndianMobile(form.phone) ? "Enter a valid 10-digit mobile number." : "";

  const save = async () => {
    if (!form.name.trim() || phoneErr) {
      setState({ kind: "error", message: !form.name.trim() ? "Enter your name." : phoneErr });
      return;
    }
    setState({ kind: "saving" });
    try {
      const r = await fetch("/api/customers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: me.id, name: form.name.trim(), phone: form.phone ? phoneDigits(form.phone) : "", address: form.address.trim() }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.success) throw new Error(d?.error || "Could not save. Please try again.");
      onSaved({ ...me, ...d.customer });
      setState({ kind: "saved" });
    } catch (e: any) {
      setState({ kind: "error", message: e?.message || "Could not save. Please try again." });
    }
  };

  return (
    <form
      className="flex max-w-xl flex-col gap-4 rounded-container border border-border bg-surface p-4 sm:p-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <TextInput label="Name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} width="100%" />
      <TextInput label="Email" value={me.email} isReadOnly width="100%" />
      <TextInput
        type="tel"
        label="Mobile number"
        value={form.phone}
        onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
        inputMode="tel"
        status={phoneErr ? { type: "error", message: phoneErr } : undefined}
        width="100%"
      />
      <TextArea label="Delivery address" description="Used to fill checkout faster" rows={3} value={form.address} onChange={(v) => setForm((f) => ({ ...f, address: v }))} width="100%" />
      <div aria-live="polite">
        {state.kind === "saved" && <Banner status="success" title="Saved" collapsible={false} />}
        {state.kind === "error" && <Banner status="error" title={state.message} collapsible={false} />}
      </div>
      <Button type="submit" label="Save changes" variant="primary" isLoading={state.kind === "saving"} />
    </form>
  );
}

export default AccountClient;
