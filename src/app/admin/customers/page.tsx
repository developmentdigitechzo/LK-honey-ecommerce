"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Badge } from "@astryxdesign/core/Badge";
import { Avatar } from "@astryxdesign/core/Avatar";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Download, MessageCircle, Phone, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, Tabs, LoadingState, ErrorState, money, fmtDate, fmtDay, waLink } from "@/components/admin/ui";
import { OrderStatusBadge } from "@/components/admin/widgets";
import { csvCell, downloadText, isSale, orderTime } from "@/components/admin/analytics";
import { NotesPanel } from "@/components/admin/NotesPanel";
import { BRAND } from "@/config/brand";
import type { Customer, Order } from "@/types";

interface Row {
  key: string;
  name: string;
  email: string;
  phone: string;
  account: boolean;
  joined?: number;
  orders: Order[];
  spent: number;
  lastOrder?: number;
}

const phoneKey = (p?: string) => String(p || "").replace(/\D/g, "").slice(-10);

/** Key under which a customer's staff notes and tags are stored: the 10-digit phone, else the email, else the row key. */
const noteKeyOf = (r: { phone: string; email: string; key: string }) =>
  (phoneKey(r.phone).length === 10 ? phoneKey(r.phone) : r.email || r.key).toLowerCase().replace(/[^a-z0-9:@._+-]/g, "").slice(0, 100);

/** WhatsApp / email consent as the customer record shows it (from the WhatsApp contacts list). */
interface Consent {
  optIn: boolean;
  optedOut?: boolean;
  optInStatus?: "confirmed" | "unconfirmed";
  emailOptIn?: boolean;
  emailOptedOut?: boolean;
}
function whatsappLabel(c?: Consent): { label: string; variant: "success" | "warning" | "error" | "neutral" } {
  if (!c) return { label: "No WhatsApp consent", variant: "neutral" };
  if (c.optedOut) return { label: "Opted out (STOP)", variant: "error" };
  if (!c.optIn) return { label: "No WhatsApp consent", variant: "neutral" };
  return c.optInStatus === "unconfirmed" ? { label: "Opted in, not confirmed", variant: "warning" } : { label: "Opted in", variant: "success" };
}

/** One row per person: registered accounts plus guest buyers found in orders (matched by phone, then email). */
function buildRows(customers: Customer[], orders: Order[]): Row[] {
  const rows: Row[] = [];
  const byPhone = new Map<string, Row>();
  const byEmail = new Map<string, Row>();
  const index = (r: Row) => {
    if (phoneKey(r.phone).length === 10) byPhone.set(phoneKey(r.phone), r);
    if (r.email) byEmail.set(r.email.toLowerCase(), r);
  };
  for (const c of customers) {
    const r: Row = { key: `c:${c.id}`, name: c.name, email: c.email || "", phone: c.phone || "", account: true, joined: c.createdAt, orders: [], spent: 0 };
    rows.push(r);
    index(r);
  }
  for (const o of orders) {
    const pk = phoneKey(o.customer?.phone);
    const ek = String(o.customer?.email || "").toLowerCase();
    let r = (pk.length === 10 && byPhone.get(pk)) || (ek && byEmail.get(ek)) || null;
    if (!r) {
      r = { key: `g:${pk || ek || o.id}`, name: o.customer?.fullName || "Guest", email: o.customer?.email || "", phone: o.customer?.phone || "", account: false, orders: [], spent: 0 };
      rows.push(r);
      index(r);
    }
    r.orders.push(o);
    if (isSale(o)) r.spent += Number(o.totalAmount) || 0;
    r.lastOrder = Math.max(r.lastOrder || 0, orderTime(o));
    if (!r.phone && o.customer?.phone) r.phone = o.customer.phone;
  }
  return rows.sort((a, b) => (b.lastOrder || b.joined || 0) - (a.lastOrder || a.joined || 0));
}

type TabKey = "all" | "buyers" | "repeat" | "accounts";

export default function CustomersPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const [open, setOpen] = useState<Row | null>(null);
  /** Staff tags per customer note key, and consent per 10-digit phone (both optional: a failed call just hides them). */
  const [tagMap, setTagMap] = useState<Record<string, { tags: string[]; notes: number }>>({});
  const [consent, setConsent] = useState<Record<string, Consent>>({});

  const load = useCallback(async () => {
    setError("");
    try {
      const [c, o] = await Promise.all([
        fetch("/api/customers", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/orders", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (c?.success === false) throw new Error(c.error);
      if (o?.success === false) throw new Error(o.error);
      setRows(buildRows(c.customers || [], o.orders || []));
      fetch("/api/admin/notes?scope=customer", { cache: "no-store" }).then((r) => r.json()).then((d) => d?.success && setTagMap(d.summary || {})).catch(() => {});
      fetch("/api/admin/whatsapp?view=contacts", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (!d?.success) return;
          const m: Record<string, Consent> = {};
          for (const ct of d.contacts || []) m[phoneKey(ct.phone)] = ct;
          setConsent(m);
        })
        .catch(() => {});
    } catch (e: any) {
      setError(e?.message || "Could not load customers.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const match: Record<TabKey, (r: Row) => boolean> = {
    all: () => true,
    buyers: (r) => r.orders.length > 0,
    repeat: (r) => r.orders.filter(isSale).length >= 2,
    accounts: (r) => r.account,
  };
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const d = term.replace(/\D/g, "");
    return (rows || []).filter(match[tab]).filter((r) => !term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term) || (tagMap[noteKeyOf(r)]?.tags || []).some((t) => t.includes(term)) || (d.length >= 4 && r.phone.replace(/\D/g, "").includes(d)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, tab, tagMap]);

  const exportCsv = () => {
    const head = ["Name", "Phone", "Email", "Account", "Orders", "Spent", "Last order", "WhatsApp consent", "Tags"];
    const lines = shown.map((r) => [r.name, r.phone, r.email, r.account ? "yes" : "guest", r.orders.length, r.spent, r.lastOrder ? new Date(r.lastOrder).toISOString() : "", whatsappLabel(consent[phoneKey(r.phone)]).label, (tagMap[noteKeyOf(r)]?.tags || []).join("; ")]);
    downloadText(`lk-customers-${new Date().toISOString().slice(0, 10)}.csv`, [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\n"));
  };

  return (
    <AdminShell title="Customers">
      <PageHead
        title="Customers"
        sub={rows ? `${rows.length} people · ${rows.filter((r) => r.orders.length).length} have ordered` : undefined}
        action={rows && rows.length > 0 ? <Button label="Export CSV" variant="ghost" icon={<Icon icon={Download} />} onClick={exportCsv} /> : undefined}
      />
      <TextInput label="Search customers" isLabelHidden placeholder="Name, phone, email or tag" startIcon="search" value={q} onChange={setQ} hasClear width="100%" />
      <Tabs
        value={tab}
        onChange={(k) => setTab(k as TabKey)}
        tabs={[
          { key: "all", label: "All", count: rows?.length },
          { key: "buyers", label: "Buyers", count: rows?.filter(match.buyers).length },
          { key: "repeat", label: "Repeat", count: rows?.filter(match.repeat).length },
          { key: "accounts", label: "With account", count: rows?.filter(match.accounts).length },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !rows ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={Users} size="lg" color="secondary" />}
            title={rows.length === 0 ? "No customers yet" : "No one matches"}
            description={rows.length === 0 ? "Buyers and sign-ups appear here automatically." : "Try another name or number."}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((r) => (
              <ListItem
                key={r.key}
                onClick={() => setOpen(r)}
                startContent={<Avatar name={r.name} size="md" tooltip={false} />}
                label={r.name}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{[r.phone, r.email].filter(Boolean).join(" · ") || "No contact details"}</Text>
                    {(tagMap[noteKeyOf(r)]?.tags || []).length > 0 && (
                      <HStack gap={1} wrap="wrap">
                        {tagMap[noteKeyOf(r)].tags.map((t) => <Badge key={t} variant="yellow" label={t} />)}
                      </HStack>
                    )}
                  </VStack>
                }
                endContent={
                  <VStack gap={0} hAlign="end">
                    <Text weight="semibold" hasTabularNumbers>{money(r.spent)}</Text>
                    <Text type="supporting" color="secondary">{r.orders.length} order{r.orders.length === 1 ? "" : "s"}</Text>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {open && (
        <Drawer title={open.name} subtitle={open.account ? "Has an account" : "Guest buyer"} onClose={() => setOpen(null)}>
          <HStack gap={2} wrap="wrap">
            <Button
              label="WhatsApp"
              icon={<Icon icon={MessageCircle} />}
              href={waLink(open.phone, `Hi ${open.name.split(" ")[0]}, this is ${BRAND.contact.person} from ${BRAND.name}.`)}
              target="_blank"
              rel="noopener noreferrer"
              isDisabled={!open.phone}
            />
            {open.phone && <Button label="Call" variant="ghost" icon={<Icon icon={Phone} />} href={`tel:${open.phone}`} />}
          </HStack>
          <Card padding={3} title="Details">
            <MetadataList>
              <MetadataListItem label="Phone">{open.phone || "—"}</MetadataListItem>
              <MetadataListItem label="Email">{open.email || "—"}</MetadataListItem>
              {open.joined ? <MetadataListItem label="Joined">{fmtDay(open.joined)}</MetadataListItem> : null}
              <MetadataListItem label="Total spent">{money(open.spent)}</MetadataListItem>
              <MetadataListItem label="WhatsApp">
                <Badge variant={whatsappLabel(consent[phoneKey(open.phone)]).variant} label={whatsappLabel(consent[phoneKey(open.phone)]).label} />
              </MetadataListItem>
              <MetadataListItem label="Email offers">
                {consent[phoneKey(open.phone)]?.emailOptedOut ? "Opted out" : consent[phoneKey(open.phone)]?.emailOptIn ? "Opted in" : "No consent on file"}
              </MetadataListItem>
            </MetadataList>
          </Card>
          <NotesPanel scope="customer" keyId={noteKeyOf(open)} title="Notes & tags" withTags />
          <Card padding={3} title={`Orders (${open.orders.length})`}>
            {open.orders.length === 0 ? (
              <Text color="secondary">No orders yet.</Text>
            ) : (
              <List edge="flush" hasDividers density="compact">
                {[...open.orders].sort((a, b) => orderTime(b) - orderTime(a)).map((o) => (
                  <ListItem
                    key={o.id}
                    href={`/admin/orders?id=${encodeURIComponent(o.id)}`}
                    label={`${o.id} · ${money(o.totalAmount)}`}
                    description={fmtDate(orderTime(o))}
                    endContent={<OrderStatusBadge status={o.status} />}
                  />
                ))}
              </List>
            )}
          </Card>
          {!open.account && <Badge label="Guest checkout" />}
        </Drawer>
      )}
    </AdminShell>
  );
}
