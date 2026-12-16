"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Badge } from "@astryxdesign/core/Badge";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { BellRing, MessageCircle, RefreshCw, Trash2, UserPlus, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, StatusDot, Tabs, LoadingState, ErrorState, fmtDate, money, useApi } from "@/components/admin/ui";
import { KpiTile } from "@/components/admin/widgets";
import { Broadcasts } from "@/components/admin/WhatsAppPhase2";
import { BRAND } from "@/config/brand";

type Contact = { id: string; phone: string; name?: string; email?: string; optIn: boolean; optInSource?: string; optInAt?: string; optedOut?: boolean; orderCount?: number; totalSpent?: number; lastOrderAt?: string };


const digits = (v: string) => v.replace(/\D/g, "");


export default function WhatsAppAdmin() {
  const { call, say } = useApi();
  const [tab, setTab] = useState("overview");
  // deep links: /admin/whatsapp?tab=broadcasts&segment=at_risk&name=…&coupon=…
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t) setTab(t);
  }, []);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [notifyList, setNotifyList] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const d = await fetch("/api/admin/whatsapp?view=overview", { cache: "no-store" }).then((x) => x.json());
      if (!d?.success) throw new Error(d?.error || "Could not load WhatsApp.");
      setData(d);
    } catch (e: any) {
      setError(e.message || "Could not load WhatsApp.");
    }
  }, []);
  const loadContacts = useCallback(async () => {
    const d = await call("/api/admin/whatsapp?view=contacts");
    if (d) setContacts(d.contacts);
  }, [call]);
  const loadNotifyList = useCallback(async () => {
    try {
      const d = await fetch("/api/notify-me", { cache: "no-store" }).then((x) => x.json());
      if (d.success) setNotifyList(d.requests || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    loadNotifyList();
  }, [load, loadNotifyList]);

  useEffect(() => {
    if (tab === "contacts") loadContacts();
    if (tab === "notify") loadNotifyList();
  }, [tab, loadContacts, loadNotifyList]);

  const act = async (body: any, okMsg?: string) => {
    setBusy(body.action + (body.id || ""));
    const r = await call("/api/admin/whatsapp", { body });
    setBusy("");
    if (r) {
      if (okMsg) say("ok", okMsg);
      await load();
    }
    return r;
  };

  return (
    <AdminShell title="WhatsApp">
      <PageHead
        title="WhatsApp"
        sub="Connection, restock alerts, broadcasts and your WhatsApp audience"
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "notify", label: "Restock alerts", count: notifyList?.length },
          { key: "broadcasts", label: "Broadcasts" },
          { key: "contacts", label: "Audience", count: data?.audience?.total },
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <LoadingState rows={4} />
      ) : tab === "overview" ? (
        <Overview s={data.status} data={data} onTab={setTab} />
      ) : tab === "notify" ? (
        <RestockAlertsView list={notifyList} reload={loadNotifyList} say={say} />
      ) : tab === "broadcasts" ? (
        <Broadcasts call={call} say={say} templates={data.templates} />
      ) : (
        <Audience
          contacts={contacts}
          reload={loadContacts}
          act={async (b: any, m: string) => {
            const r = await act(b, m);
            if (r) loadContacts();
            return r;
          }}
        />
      )}
    </AdminShell>
  );
}

/* ---------------- Overview ---------------- */
function Overview({ s, data, onTab }: { s: any; data: any; onTab: (t: string) => void }) {
  const tiles = [
    { k: "WhatsApp sign-ups", v: data.audience.optedIn, h: `${data.audience.optedOut} opted out`, tab: "contacts" },
    { k: "Repeat buyers", v: data.audience.repeatBuyers, h: "Customers with 2+ orders", tab: "contacts" },
  ];
  return (
    <VStack gap={4}>
      <Card title="Automatic messages" padding={4}>
        <Text color="secondary">Order updates, review requests, cart reminders and win-back messages, plus their templates and the message log, now live on their own page.</Text>
        <HStack>
          <Button label="Open automations" variant="primary" href="/admin/automations" />
        </HStack>
      </Card>
      <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
        {tiles.map((x) => (
          <button key={x.k} type="button" onClick={() => onTab(x.tab)} className="min-w-0 cursor-pointer border-0 bg-transparent p-0 text-left" aria-label={`${x.k}: ${x.v}. Open`}>
            <KpiTile label={x.k} value={x.v} hint={x.h} />
          </button>
        ))}
      </Grid>
      <Card title="Connection status" padding={4}>
        <StatusDot state={s.whatsapp ? "ok" : s.dryRun ? "warn" : "off"} label={s.whatsapp ? "WhatsApp is connected" : s.dryRun ? "Test mode: nothing is really sent" : "WhatsApp is not connected"} hint={s.whatsapp ? "Messages go out from your business number." : "Your developer needs to connect the WhatsApp Cloud API. Until then nothing is sent."} />
        <StatusDot state={s.templateApi ? "ok" : "off"} label="Template approval" hint={s.templateApi ? "Templates can be sent to Meta for approval." : "Not connected yet, so templates cannot be submitted."} />
        <StatusDot state={s.webhook ? "ok" : "off"} label="STOP replies and read ticks" hint={s.webhook ? "Opt-outs and delivery ticks update by themselves." : "Not connected yet. Ask your developer to set up the Meta webhook."} />
        <StatusDot
          state={s.worker?.lastRunAt && Date.now() - new Date(s.worker.lastRunAt).getTime() < 15 * 60_000 ? "ok" : "warn"}
          label="Automatic sender"
          hint={s.worker?.lastRunAt ? `Last ran ${fmtDate(s.worker.lastRunAt)}. It runs every 5 minutes.` : "Starts by itself shortly after the server starts."}
        />
      </Card>
    </VStack>
  );
}

/* ---------------- Audience ---------------- */
function Audience({ contacts, reload, act }: { contacts: Contact[] | null; reload: () => void; act: (b: any, m: string) => Promise<any> }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [add, setAdd] = useState({ phone: "", name: "", consent: false });
  const [resub, setResub] = useState<Contact | null>(null);
  if (!contacts) return <LoadingState />;
  const list = contacts.filter((c) => !q || `${c.phone} ${c.name || ""} ${c.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <VStack gap={3}>
      <HStack gap={2} hAlign="end" wrap="wrap">
        <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={reload} />
        <Button label="Add a customer" variant="primary" icon={<Icon icon={UserPlus} />} onClick={() => setAdding(true)} />
      </HStack>
      <TextInput label="Search audience" isLabelHidden placeholder="Name, phone or email" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      {list.length === 0 ? (
        <AxCard>
          <EmptyState icon={<Icon icon={Users} size="lg" color="secondary" />} title={contacts.length === 0 ? "No customers yet" : "No one matches"} description={contacts.length === 0 ? "They appear after checkout, popups or chat." : "Try another name or number."} />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {list.slice(0, 300).map((c) => (
              <ListItem
                key={c.id}
                align="start"
                label={<Text weight="bold">{c.name || `+${c.phone}`}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" className="break-all">+{c.phone}{c.email ? ` · ${c.email}` : ""}</Text>
                    <HStack gap={1} wrap="wrap">
                      {c.optedOut ? <Badge variant="error" label="Opted out" /> : c.optIn ? <Badge variant="success" label="Subscribed" /> : <Badge label="No consent" />}
                      {c.optInSource ? <Badge label={`via ${c.optInSource}`} /> : null}
                      <Badge label={`${c.orderCount || 0} order${c.orderCount === 1 ? "" : "s"}`} />
                      {c.totalSpent ? <Badge label={money(Math.round(c.totalSpent))} /> : null}
                    </HStack>
                  </VStack>
                }
                endContent={
                  c.optedOut ? (
                    <Button size="sm" label="Re-subscribe" onClick={() => setResub(c)} />
                  ) : (
                    <Button size="sm" variant="ghost" label="Opt out" onClick={() => act({ action: "set_optout", phone: c.phone, optedOut: true }, "Opted out. No more messages.")} />
                  )
                }
              />
            ))}
          </List>
        </AxCard>
      )}
      {adding && (
        <Drawer title="Add a customer who agreed" subtitle="Someone who said yes to WhatsApp messages in the shop" onClose={() => setAdding(false)}>
          <TextInput label="Mobile number" description="10 digits" inputMode="numeric" value={add.phone} onChange={(v) => setAdd({ ...add, phone: digits(v).slice(0, 10) })} width="100%" />
          <TextInput label="Name" isOptional value={add.name} onChange={(v) => setAdd({ ...add, name: v })} width="100%" />
          <CheckboxInput label={`They agreed to get WhatsApp messages from ${BRAND.name}`} value={add.consent} onChange={(v) => setAdd({ ...add, consent: v })} />
          <Button
            label="Add customer"
            variant="primary"
            width="100%"
            isDisabled={add.phone.length !== 10 || !add.consent}
            onClick={async () => {
              const r = await act({ action: "add_contact", phone: add.phone, name: add.name, consentConfirmed: add.consent }, "Customer added");
              if (r) {
                setAdd({ phone: "", name: "", consent: false });
                setAdding(false);
              }
            }}
          />
        </Drawer>
      )}
      <AlertDialog
        isOpen={!!resub}
        onOpenChange={(o) => !o && setResub(null)}
        title="Re-subscribe this customer?"
        description="Only do this if the customer asked you to start messages again."
        actionLabel="Re-subscribe"
        onAction={async () => {
          if (!resub) return;
          const c = resub;
          setResub(null);
          await act({ action: "set_optout", phone: c.phone, optedOut: false }, "Re-subscribed");
        }}
      />
    </VStack>
  );
}

/* ---------------- Restock alerts ---------------- */
function RestockAlertsView({ list, reload, say }: { list: any[] | null; reload: () => void; say: (t: "ok" | "err", m: string) => void }) {
  const [q, setQ] = useState("");
  const [firing, setFiring] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s || !list) return list || [];
    return list.filter((r) => [r.name, r.phone, r.email, r.productName, r.variantSize].some((v) => String(v || "").toLowerCase().includes(s)));
  }, [list, q]);

  const fire = async () => {
    if (!firing) return;
    setBusy(true);
    try {
      const d = await fetch("/api/notify-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "fire", productId: firing.productId, variantSize: firing.variantSize }),
      }).then((x) => x.json());
      if (d.success) {
        say("ok", `Alert sent (WhatsApp ${d.whatsappsSent || 0}, email ${d.emailsSent || 0})`);
        reload();
      } else say("err", d.error || "Could not send the alert.");
    } catch {
      say("err", "Could not send the alert.");
    }
    setBusy(false);
    setFiring(null);
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      const d = await fetch(`/api/notify-me?id=${encodeURIComponent(removing.id)}`, { method: "DELETE" }).then((x) => x.json());
      if (d.success) {
        say("ok", "Request removed");
        reload();
      } else say("err", d.error || "Could not remove it.");
    } catch {
      say("err", "Could not remove it.");
    }
    setBusy(false);
    setRemoving(null);
  };

  if (!list) return <LoadingState />;
  return (
    <VStack gap={3}>
      <Text color="secondary">Customers who asked to be told when an out-of-stock product or pack is back. Alerts also go out by themselves when you update stock in Products. You can send one by hand here too.</Text>
      {list.length > 0 && <TextInput label="Search requests" isLabelHidden placeholder="Customer, product or pack" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />}
      {filtered.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={BellRing} size="lg" color="secondary" />}
            title={list.length === 0 ? "No one is waiting" : "No requests match"}
            description={list.length === 0 ? "When a customer taps Notify me on an out-of-stock product, they appear here." : "Try another name or product."}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {filtered.map((r) => (
              <ListItem
                key={r.id}
                align="start"
                label={<Text weight="bold">{r.name || "Customer"}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{r.productName}{r.variantSize ? ` · ${r.variantSize}` : " · any pack"}</Text>
                    <Text type="supporting" color="secondary" className="break-all">{[r.phone ? `+${r.phone}` : "", r.email].filter(Boolean).join(" · ")} · {fmtDate(r.createdAt)}</Text>
                    <HStack gap={2} wrap="wrap">
                      <Button size="sm" label="Send alert" icon={<Icon icon={BellRing} />} onClick={() => setFiring(r)} />
                      {r.productSlug ? <Button size="sm" variant="ghost" label="View product" href={`/product/${r.productSlug}`} target="_blank" rel="noopener noreferrer" /> : null}
                      <Button size="sm" variant="ghost" label="Remove" icon={<Icon icon={Trash2} />} onClick={() => setRemoving(r)} />
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}
      <AlertDialog
        isOpen={!!firing}
        onOpenChange={(o) => !o && !busy && setFiring(null)}
        title="Send the back-in-stock alert?"
        description={firing ? `Everyone waiting for ${firing.productName || "this product"}${firing.variantSize ? ` (${firing.variantSize})` : ""} gets a message now.` : ""}
        actionLabel="Send alert"
        onAction={fire}
        isActionLoading={busy}
      />
      <AlertDialog isOpen={!!removing} onOpenChange={(o) => !o && !busy && setRemoving(null)} title="Remove this request?" description="The customer will not be told when it is back." actionLabel="Remove" onAction={remove} isActionLoading={busy} />
    </VStack>
  );
}
