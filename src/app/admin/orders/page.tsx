"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Divider } from "@astryxdesign/core/Divider";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Download, MessageCircle, PackageCheck, Printer, RefreshCw, ShoppingBag, Trash2, Truck, XCircle } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, Tabs, LoadingState, ErrorState, money, fmtDate, useApi, waLink } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentBadge, STATUS_LABEL } from "@/components/admin/widgets";
import { downloadText, orderTime, ordersCsv, startOfDay } from "@/components/admin/analytics";
import { printOrder } from "@/components/admin/printOrder";
import { NotesPanel } from "@/components/admin/NotesPanel";
import { BRAND } from "@/config/brand";
import { PAYMENT_STATUSES, type Order, type OrderStatus, type PaymentStatus } from "@/types";

type TabKey = "new" | "packed" | "shipped" | "delivered" | "cancelled" | "review" | "all";

const TAB_MATCH: Record<TabKey, (o: Order) => boolean> = {
  new: (o) => o.status === "Placed" || o.status === "Processing",
  packed: (o) => o.status === "Packed",
  shipped: (o) => o.status === "Shipped",
  delivered: (o) => o.status === "Delivered",
  cancelled: (o) => o.status === "Cancelled",
  review: (o) => !!o.needsReview,
  all: () => true,
};

type PayFilter = "all" | "cod" | "online" | "unpaid";
type Period = "all" | "today" | "7d" | "30d";
const PAY_MATCH: Record<PayFilter, (o: Order) => boolean> = {
  all: () => true,
  cod: (o) => /cash/i.test(o.paymentMethod || ""),
  online: (o) => !/cash/i.test(o.paymentMethod || ""),
  unpaid: (o) => o.paymentStatus === "Pending" || o.paymentStatus === "Failed",
};

/** Same rules as PUT /api/orders (the server re-checks every move). */
// Mirrors PUT /api/orders: forward only (steps may be skipped), Cancelled any time before Delivered.
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  Placed: ["Processing", "Packed", "Shipped", "Delivered", "Cancelled"],
  Processing: ["Packed", "Shipped", "Delivered", "Cancelled"],
  Packed: ["Shipped", "Delivered", "Cancelled"],
  Shipped: ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};
const FLOW: OrderStatus[] = ["Placed", "Processing", "Packed", "Shipped", "Delivered"];
const NEXT_STEP: Partial<Record<OrderStatus, OrderStatus>> = { Placed: "Processing", Processing: "Packed", Packed: "Shipped", Shipped: "Delivered" };
const STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  Processing: "Start processing",
  Packed: "Mark packed",
  Shipped: "Mark shipped",
  Delivered: "Mark delivered",
};

export default function OrdersPage() {
  const params = useSearchParams();
  const { user } = useAdminAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabKey>(() => {
    const t = params?.get("tab") || "";
    return Object.hasOwn(TAB_MATCH, t) ? (t as TabKey) : "new";
  });
  const [q, setQ] = useState("");
  const [pay, setPay] = useState<PayFilter>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [openId, setOpenId] = useState<string | null>(params?.get("id") || null);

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

  const counts = useMemo(() => {
    const c = {} as Record<TabKey, number>;
    (Object.keys(TAB_MATCH) as TabKey[]).forEach((k) => (c[k] = (orders || []).filter(TAB_MATCH[k]).length));
    return c;
  }, [orders]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const digits = term.replace(/\D/g, "");
    return (orders || [])
      .filter((o) => (term ? true : TAB_MATCH[tab](o)))
      .filter(PAY_MATCH[pay])
      .filter((o) => period === "all" || orderTime(o) >= startOfDay() - (period === "today" ? 0 : period === "7d" ? 6 : 29) * 86_400_000)
      .filter((o) => {
        if (!term) return true;
        const phone = String(o.customer?.phone || "").replace(/\D/g, "");
        return (
          o.id.toLowerCase().includes(term) ||
          String(o.customer?.fullName || "").toLowerCase().includes(term) ||
          String(o.customer?.email || "").toLowerCase().includes(term) ||
          (digits.length >= 4 && phone.includes(digits))
        );
      })
      .sort((a, b) => orderTime(b) - orderTime(a));
  }, [orders, tab, q, pay, period]);

  const open = orders?.find((o) => o.id === openId) || null;
  const closeDrawer = () => {
    setOpenId(null);
    if (params?.get("id")) router.replace("/admin/orders");
  };
  const replaceOrder = (o: Order) => setOrders((list) => (list || []).map((x) => (x.id === o.id ? o : x)));
  const removeOrder = (id: string) => {
    setOrders((list) => (list || []).filter((x) => x.id !== id));
    closeDrawer();
  };
  const canDelete = user?.role === "super_admin"; // DELETE /api/orders is Super Admin only

  return (
    <AdminShell title="Orders">
      <PageHead
        title="Orders"
        sub={orders ? `${counts.new} to process · ${counts.packed} packed · ${counts.shipped} on the way` : undefined}
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />
            {orders && orders.length > 0 && (
              <Button label="Export CSV" variant="ghost" icon={<Icon icon={Download} />} onClick={() => downloadText(`lk-orders-${new Date().toISOString().slice(0, 10)}.csv`, ordersCsv(shown))} />
            )}
          </>
        }
      />

      {orders?.some((o) => o.id.startsWith("DEMO-")) && (
        <Banner status="info" title="Demo data" description="Orders with an ID starting DEMO- are sample data for this preview. They never appear on the storefront and can be removed with npm run db:purge-demo." />
      )}
      <TextInput label="Search orders" isLabelHidden placeholder="Order ID, phone or name" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      <Grid columns={{ minWidth: 160, repeat: "fill" }} gap={2}>
        <Selector
          label="Payment"
          isLabelHidden
          value={pay}
          onChange={(v) => setPay((v || "all") as PayFilter)}
          options={[
            { value: "all", label: "All payments" },
            { value: "cod", label: "Cash on delivery" },
            { value: "online", label: "Online (Razorpay)" },
            { value: "unpaid", label: "Unpaid / failed" },
          ]}
        />
        <Selector
          label="Date"
          isLabelHidden
          value={period}
          onChange={(v) => setPeriod((v || "all") as Period)}
          options={[
            { value: "all", label: "Any date" },
            { value: "today", label: "Today" },
            { value: "7d", label: "Last 7 days" },
            { value: "30d", label: "Last 30 days" },
          ]}
        />
      </Grid>
      {!q && (
        <Tabs
          value={tab}
          onChange={(k) => setTab(k as TabKey)}
          tabs={[
            { key: "new", label: "New", count: counts.new },
            { key: "packed", label: "Packed", count: counts.packed },
            { key: "shipped", label: "Shipped", count: counts.shipped },
            { key: "delivered", label: "Delivered", count: counts.delivered },
            { key: "cancelled", label: "Cancelled", count: counts.cancelled },
            ...(counts.review ? [{ key: "review", label: "Needs review", count: counts.review }] : []),
            { key: "all", label: "All", count: counts.all },
          ]}
        />
      )}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !orders ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={orders.length === 0 ? ShoppingBag : PackageCheck} size="lg" color="secondary" />}
            title={orders.length === 0 ? "No orders yet" : q ? "No orders match" : tab === "new" ? "Nothing to process" : "No orders here"}
            description={orders.length === 0 ? "When a customer checks out, the order appears here to pack and ship." : q ? "Check the order ID or phone number." : "Orders move here as you update them."}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((o) => (
              <ListItem
                key={o.id}
                align="start"
                onClick={() => setOpenId(o.id)}
                label={`${o.customer?.fullName || "Customer"} · ${money(o.totalAmount)}`}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">
                      {o.id} · {fmtDate(orderTime(o))} · {(o.items || []).reduce((n, i) => n + (i.quantity || 0), 0)} item(s)
                    </Text>
                    <HStack gap={1} wrap="wrap">
                      <OrderStatusBadge status={o.status} />
                      <PaymentBadge status={o.paymentStatus} method={o.paymentMethod} />
                      {o.needsReview && <Badge variant="error" label="Needs review" />}
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {open && <OrderDrawer key={open.id} order={open} onClose={closeDrawer} onSaved={replaceOrder} onConflict={load} onDeleted={canDelete ? removeOrder : undefined} />}
    </AdminShell>
  );
}

/* ------------------------------------------------------------------ detail drawer */

function OrderDrawer({
  order,
  onClose,
  onSaved,
  onConflict,
  onDeleted,
}: {
  order: Order;
  onClose: () => void;
  onSaved: (o: Order) => void;
  onConflict: () => void;
  /** Only passed for Super Admins (the API refuses everyone else). */
  onDeleted?: (id: string) => void;
}) {
  const { say } = useApi();
  const [courier, setCourier] = useState(order.trackingCourier || "");
  const [tracking, setTracking] = useState(order.trackingId || "");
  const [busy, setBusy] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  /** Bumped after the cancel reason is saved so the notes panel reloads. */
  const [notesTick, setNotesTick] = useState(0);

  const put = async (body: Record<string, any>, tag: string, okText: string) => {
    setBusy(tag);
    setErr("");
    try {
      const res = await fetch("/api/orders", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: order.id, ...body }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.success) {
        setErr(d.error || "Could not update the order.");
        if (res.status === 409) onConflict();
        return;
      }
      onSaved(d.order);
      say("ok", okText);
    } catch {
      setErr("No connection. Try again.");
    } finally {
      setBusy("");
    }
  };

  const allowed = NEXT[order.status] || [];
  const next = NEXT_STEP[order.status];
  const skipSteps = allowed.filter((s) => s !== "Cancelled" && s !== next && FLOW.indexOf(s) > FLOW.indexOf(order.status));
  const c = order.customer || ({} as Order["customer"]);
  const address = [c.address, c.city, c.state, c.pincode].filter(Boolean).join(", ");
  const firstName = (c.fullName || "").split(" ")[0] || "there";
  const waText =
    order.status === "Shipped" && order.trackingId
      ? `Hi ${firstName}, your ${BRAND.name} order ${order.id} is on the way${order.trackingCourier ? ` with ${order.trackingCourier}` : ""}. Tracking ID: ${order.trackingId}.`
      : `Hi ${firstName}, this is ${BRAND.contact.person} from ${BRAND.name} about your order ${order.id}.`;
  const trackingDirty = courier !== (order.trackingCourier || "") || tracking !== (order.trackingId || "");

  return (
    <Drawer title={`Order ${order.id}`} subtitle={fmtDate(orderTime(order))} onClose={onClose} width={520}>
      <HStack gap={1} wrap="wrap">
        <OrderStatusBadge status={order.status} />
        <PaymentBadge status={order.paymentStatus} method={order.paymentMethod} />
      </HStack>

      {order.status !== "Cancelled" && (
        <ol aria-label="Order progress" className="m-0 flex list-none flex-wrap gap-x-1 gap-y-1 p-0">
          {FLOW.map((st, i) => {
            const reached = FLOW.indexOf(order.status) >= i;
            return (
              <li key={st} className="flex items-center gap-1">
                <Badge variant={reached ? (st === order.status ? "yellow" : "success") : "neutral"} label={STATUS_LABEL[st]} />
                {i < FLOW.length - 1 && <span aria-hidden className="text-secondary">›</span>}
              </li>
            );
          })}
        </ol>
      )}

      {err && <Banner status="error" title={err} collapsible={false} />}
      {order.needsReview && (
        <Banner
          status="warning"
          title="Needs review"
          description={order.reviewReason || "Check stock and payment before packing (refund or restock if needed)."}
          collapsible={false}
          endContent={<Button size="sm" label="Mark reviewed" isLoading={busy === "review"} onClick={() => put({ needsReview: false }, "review", "Marked as reviewed")} />}
        />
      )}

      {/* status actions */}
      {allowed.length > 0 && (
        <VStack gap={2}>
          {next && (
            <Button
              label={STEP_LABEL[next] || `Move to ${STATUS_LABEL[next]}`}
              variant="primary"
              width="100%"
              icon={<Icon icon={next === "Shipped" ? Truck : PackageCheck} />}
              isLoading={busy === next}
              onClick={() => put({ status: next, ...(trackingDirty ? { trackingCourier: courier.trim(), trackingId: tracking.trim() } : {}) }, next, `Order is now ${STATUS_LABEL[next]}`)}
            />
          )}
          <HStack gap={2} wrap="wrap">
            {skipSteps.map((s) => (
              <Button key={s} size="sm" label={`Mark ${STATUS_LABEL[s].toLowerCase()}`} isLoading={busy === s} onClick={() => put({ status: s, ...(trackingDirty ? { trackingCourier: courier.trim(), trackingId: tracking.trim() } : {}) }, s, `Order is now ${STATUS_LABEL[s]}`)} />
            ))}
            {allowed.includes("Cancelled") && (
              <Button size="sm" variant="destructive" label="Cancel order" icon={<Icon icon={XCircle} />} onClick={() => setConfirmCancel(true)} />
            )}
          </HStack>
        </VStack>
      )}

      {confirmCancel && (
        <Card title="Cancel this order?" padding={3}>
          <Text color="secondary">Stock goes back to the shelf. Refund any online payment from your Razorpay dashboard, then add a refund note below.</Text>
          <TextArea label="Reason (optional, only your team sees it)" value={cancelReason} onChange={(v) => setCancelReason(v.slice(0, 300))} rows={2} width="100%" />
          <HStack gap={2} wrap="wrap">
            <Button
              variant="destructive"
              label="Yes, cancel order"
              isLoading={busy === "Cancelled"}
              onClick={async () => {
                await put({ status: "Cancelled" }, "Cancelled", "Order cancelled");
                if (cancelReason.trim()) {
                  await fetch("/api/admin/notes", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ scope: "order", key: order.id, action: "add_note", kind: "cancel", text: cancelReason }),
                  }).catch(() => {});
                  setCancelReason("");
                  setNotesTick((n) => n + 1);
                }
                setConfirmCancel(false);
              }}
            />
            <Button label="Keep order" variant="ghost" isDisabled={busy === "Cancelled"} onClick={() => setConfirmCancel(false)} />
          </HStack>
        </Card>
      )}

      <HStack gap={2} wrap="wrap">
        <Button label="WhatsApp customer" icon={<Icon icon={MessageCircle} />} href={waLink(c.phone, waText)} target="_blank" rel="noopener noreferrer" isDisabled={!c.phone} />
        <Button label="Packing slip" variant="ghost" icon={<Icon icon={Printer} />} onClick={() => printOrder(order, "slip")} />
        <Button label="Invoice / receipt" variant="ghost" icon={<Icon icon={Printer} />} onClick={() => printOrder(order, "invoice")} />
      </HStack>

      <Card title="Items" padding={3}>
        <List edge="flush" density="compact" hasDividers>
          {(order.items || []).map((it, i) => (
            <ListItem
              key={`${it.id}-${it.weight}-${i}`}
              label={`${it.name}${it.weight ? ` · ${it.weight}` : ""}`}
              description={`${it.quantity} × ${money(it.price)}${it.sku ? ` · ${it.sku}` : ""}`}
              endContent={<Text weight="semibold" hasTabularNumbers>{money(it.price * it.quantity)}</Text>}
            />
          ))}
        </List>
        <Divider />
        <MetadataList>
          <MetadataListItem label="Subtotal">{money(order.subtotal)}</MetadataListItem>
          <MetadataListItem label="Delivery">{order.deliveryCharge ? money(order.deliveryCharge) : "Free / not charged"}</MetadataListItem>
          {order.discount > 0 && <MetadataListItem label={`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`}>− {money(order.discount)}</MetadataListItem>}
          <MetadataListItem label="Total"><Text weight="bold">{money(order.totalAmount)}</Text></MetadataListItem>
        </MetadataList>
      </Card>

      <Card title="Customer" padding={3}>
        <MetadataList>
          <MetadataListItem label="Name">{c.fullName || "—"}</MetadataListItem>
          <MetadataListItem label="Phone">{c.phone ? <a className="text-accent" href={`tel:${c.phone}`}>{c.phone}</a> : "—"}</MetadataListItem>
          <MetadataListItem label="Email">{c.email || "—"}</MetadataListItem>
          <MetadataListItem label="Address">{address || "—"}</MetadataListItem>
        </MetadataList>
      </Card>

      <Card title="Payment" padding={3}>
        <MetadataList>
          <MetadataListItem label="Method">{order.paymentMethod || "—"}</MetadataListItem>
          <MetadataListItem label="Status">{order.paymentStatus}</MetadataListItem>
          {order.razorpayOrderId && <MetadataListItem label="Razorpay order">{order.razorpayOrderId}</MetadataListItem>}
          {order.razorpayPaymentId && <MetadataListItem label="Razorpay payment">{order.razorpayPaymentId}</MetadataListItem>}
        </MetadataList>
        <Selector
          label="Update payment status"
          options={PAYMENT_STATUSES.map((s) => ({ value: s, label: s }))}
          value={order.paymentStatus}
          isDisabled={busy === "pay"}
          onChange={(v) => v && v !== order.paymentStatus && put({ paymentStatus: v as PaymentStatus }, "pay", `Payment marked ${v}`)}
        />
      </Card>

      <Card title="Shipping" padding={3}>
        <Grid columns={{ minWidth: 180, repeat: "fill" }} gap={3}>
          <TextInput label="Courier" placeholder="e.g. India Post" value={courier} onChange={(v) => setCourier(v.slice(0, 80))} width="100%" />
          <TextInput label="Tracking ID" value={tracking} onChange={(v) => setTracking(v.slice(0, 120))} width="100%" />
        </Grid>
        <HStack>
          <Button
            label="Save tracking"
            size="sm"
            isDisabled={!trackingDirty}
            isLoading={busy === "track"}
            onClick={() => put({ trackingCourier: courier.trim(), trackingId: tracking.trim() }, "track", "Tracking saved")}
          />
        </HStack>
      </Card>

      {order.notes && (
        <Card title="Notes" padding={3}>
          <Text>{order.notes}</Text>
        </Card>
      )}

      <NotesPanel scope="order" keyId={order.id} title="Internal notes & refunds" kinds={["note", "refund"]} refreshToken={notesTick} />

      {onDeleted && (
        <HStack>
          <Button size="sm" variant="ghost" label="Delete order" icon={<Icon icon={Trash2} />} onClick={() => setConfirmDelete(true)} />
        </HStack>
      )}
      {onDeleted && (
        <AlertDialog
          isOpen={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this order for good?"
          description="Use this only for test or duplicate orders. Stock goes back and the order disappears from reports. To stop a real order, cancel it instead."
          actionLabel="Delete order"
          cancelLabel="Keep order"
          isActionLoading={busy === "delete"}
          onAction={async () => {
            setBusy("delete");
            setErr("");
            try {
              const res = await fetch(`/api/orders?id=${encodeURIComponent(order.id)}`, { method: "DELETE" });
              const d = await res.json().catch(() => ({}));
              if (!res.ok || !d.success) setErr(d.error || "Could not delete the order.");
              else {
                say("ok", `Order ${order.id} deleted`);
                onDeleted(order.id);
              }
            } catch {
              setErr("No connection. Try again.");
            } finally {
              setBusy("");
              setConfirmDelete(false);
            }
          }}
        />
      )}

    </Drawer>
  );
}
