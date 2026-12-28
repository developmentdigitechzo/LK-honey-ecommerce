"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Mail, Plus, RefreshCw, Send, Trash2, Users } from "lucide-react";
import { BRAND } from "@/config/brand";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, Tabs, LoadingState, ErrorState, fmtDate, fmtDay, useApi } from "@/components/admin/ui";
import { KpiTile } from "@/components/admin/widgets";
import type { Subscriber, EmailCampaign } from "@/lib/subscribers-store";
import type { Coupon } from "@/lib/coupons-store";

type TabKey = "subscribers" | "campaign" | "history";
type CType = EmailCampaign["type"];

const SOURCE_LABEL: Record<string, string> = {
  footer: "Website footer",
  community_banner: "Website banner",
  checkout: "Checkout",
  admin: "Added by you",
  home: "Home page",
  popup: "Pop-up",
};
const TYPE_LABEL: Record<CType, string> = { coupon: "Coupon code", offer: "Special offer", new_product: "New product", announcement: "General update" };

const TEMPLATES: Record<CType, { subject: string; headline: string; message: string }> = {
  coupon: {
    subject: `Your ${BRAND.shortName} coupon code is inside`,
    headline: "A coupon for your next order",
    message: "Here is a little gift from us. Apply the coupon code below at checkout on your next order.",
  },
  offer: {
    subject: `An offer from ${BRAND.shortName}`,
    headline: "A special offer for you",
    message: "We have an offer on our honey. Take a look at the store to see what is on.",
  },
  new_product: {
    subject: `New at ${BRAND.name}`,
    headline: "Something new, just in",
    message: "We have added something new to the store. Take a look below.",
  },
  announcement: {
    subject: `News from ${BRAND.name}`,
    headline: `A note from ${BRAND.shortName}`,
    message: "Thank you for being a customer. Here are our latest updates.",
  },
};

/** A coupon the owner can safely mail out: switched on, already started, not expired, not used up. */
function isMailable(c: Coupon) {
  const now = Date.now();
  if (c.status !== "Active") return false;
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return false;
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now) return false;
  if (c.usageLimit && (c.usedCount || 0) >= c.usageLimit) return false;
  return true;
}
const couponText = (c: Coupon) => {
  const off = c.discountType === "percentage" ? `${c.discountValue}% off your order` : `Flat ₹${c.discountValue} off`;
  const extra = [c.minOrderValue ? `on orders above ₹${c.minOrderValue}` : "", c.expiresAt ? `valid until ${fmtDay(c.expiresAt)}` : ""].filter(Boolean).join(", ");
  return extra ? `${off} ${extra}` : off;
};

export default function AdminSubscribersPage() {
  const { call, say } = useApi();
  const [tab, setTab] = useState<TabKey>("subscribers");

  const [subs, setSubs] = useState<Subscriber[] | null>(null);
  const [subsError, setSubsError] = useState("");
  const [stats, setStats] = useState({ total: 0, active: 0, unsubscribed: 0, fromFooter: 0, fromBanner: 0 });
  const [smtp, setSmtp] = useState<boolean | null>(null);
  const [q, setQ] = useState("");

  const [campaigns, setCampaigns] = useState<EmailCampaign[] | null>(null);
  const [campError, setCampError] = useState("");
  const [openCampaign, setOpenCampaign] = useState<EmailCampaign | null>(null);

  const [adding, setAdding] = useState(false);
  const [toRemove, setToRemove] = useState<Subscriber | null>(null);
  const [campToDelete, setCampToDelete] = useState<EmailCampaign | null>(null);
  const [busyId, setBusyId] = useState("");

  const loadSubs = useCallback(async () => {
    setSubsError("");
    try {
      const r = await fetch("/api/subscribers", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load subscribers.");
      setSubs(r.subscribers || []);
      if (r.stats) setStats(r.stats);
      if (r.smtpConfigured !== undefined) setSmtp(!!r.smtpConfigured);
    } catch (e: any) {
      setSubsError(e.message || "Could not load subscribers.");
    }
  }, []);
  const loadCampaigns = useCallback(async () => {
    setCampError("");
    try {
      const r = await fetch("/api/subscribers/broadcast", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load sent campaigns.");
      setCampaigns(r.campaigns || []);
    } catch (e: any) {
      setCampError(e.message || "Could not load sent campaigns.");
    }
  }, []);
  useEffect(() => {
    loadSubs();
    loadCampaigns();
  }, [loadSubs, loadCampaigns]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (subs || []).filter((s) => !term || s.email.toLowerCase().includes(term));
  }, [subs, q]);

  const removeSub = async () => {
    if (!toRemove) return;
    const s = toRemove;
    setBusyId(s.id);
    const r = await call(`/api/subscribers?id=${encodeURIComponent(s.id)}`, { method: "DELETE" });
    setBusyId("");
    setToRemove(null);
    if (r) {
      say("ok", `${s.email} removed`);
      loadSubs();
    }
  };

  const removeCampaign = async () => {
    if (!campToDelete) return;
    const c = campToDelete;
    setBusyId(c.id);
    const r = await call(`/api/subscribers/broadcast?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
    setBusyId("");
    setCampToDelete(null);
    if (r) {
      setCampaigns((list) => (list || []).filter((x) => x.id !== c.id));
      setOpenCampaign(null);
      say("ok", "Record deleted");
    }
  };

  const refresh = () => {
    loadSubs();
    loadCampaigns();
  };

  return (
    <AdminShell title="Subscribers">
      <PageHead
        title="Subscribers"
        sub="People who signed up for emails, and the emails you send them"
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={refresh} />
            <Button label="Add subscriber" variant="primary" icon={<Icon icon={Plus} />} onClick={() => setAdding(true)} />
          </>
        }
      />

      {smtp === false && (
        <VStack gap={2}>
          <Banner
            status="warning"
            title="Email sending is not set up yet"
            description="Campaigns are only saved as a record, no email leaves the store. Add the email (SMTP) details in Settings to send for real."
            collapsible={false}
          />
          <HStack>
            <Button label="Open settings" href="/admin/settings" />
          </HStack>
        </VStack>
      )}

      <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
        <KpiTile label="Active subscribers" value={subs ? stats.active : "—"} icon={Users} hint={subs ? `${stats.total} in total` : undefined} />
        <KpiTile label="Emails sent" value={campaigns ? campaigns.length : "—"} icon={Mail} />
      </Grid>

      <Tabs
        value={tab}
        onChange={(k) => setTab(k as TabKey)}
        tabs={[
          { key: "subscribers", label: "Subscribers", count: subs?.length },
          { key: "campaign", label: "Send an email" },
          { key: "history", label: "Sent", count: campaigns?.length },
        ]}
      />

      {tab === "subscribers" &&
        (subsError ? (
          <ErrorState message={subsError} onRetry={loadSubs} />
        ) : !subs ? (
          <LoadingState />
        ) : (
          <>
            {subs.length > 0 && <TextInput label="Search subscribers" isLabelHidden placeholder="Search by email" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />}
            {shown.length === 0 ? (
              <AxCard>
                <EmptyState
                  icon={<Icon icon={Users} size="lg" color="secondary" />}
                  title={subs.length === 0 ? "No subscribers yet" : "No one matches"}
                  description={subs.length === 0 ? "Emails from the website sign-up forms appear here. You can also add one yourself." : "Check the spelling of the email."}
                />
              </AxCard>
            ) : (
              <AxCard padding={0}>
                <List hasDividers>
                  {shown.map((s) => (
                    <ListItem
                      key={s.id}
                      align="start"
                      label={<Text weight="bold" className="break-all">{s.email}</Text>}
                      description={
                        <HStack gap={1} wrap="wrap">
                          {s.status === "Active" ? <Badge variant="success" label="Active" /> : <Badge label="Unsubscribed" />}
                          <Badge label={SOURCE_LABEL[s.source] || s.source} />
                          <Text type="supporting" color="secondary">{fmtDate(s.subscribedAt)}</Text>
                        </HStack>
                      }
                      endContent={<IconButton label={`Remove ${s.email}`} variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setToRemove(s)} />}
                    />
                  ))}
                </List>
              </AxCard>
            )}
          </>
        ))}

      {tab === "campaign" && <Compose activeCount={stats.active} smtp={smtp} onSent={() => { loadCampaigns(); loadSubs(); setTab("history"); }} />}

      {tab === "history" &&
        (campError ? (
          <ErrorState message={campError} onRetry={loadCampaigns} />
        ) : !campaigns ? (
          <LoadingState />
        ) : campaigns.length === 0 ? (
          <AxCard>
            <EmptyState
              icon={<Icon icon={Send} size="lg" color="secondary" />}
              title="Nothing sent yet"
              description="Emails you send to your subscribers are listed here."
              actions={<Button label="Send an email" variant="primary" onClick={() => setTab("campaign")} />}
            />
          </AxCard>
        ) : (
          <AxCard padding={0}>
            <List hasDividers>
              {campaigns.map((c) => (
                <ListItem
                  key={c.id}
                  align="start"
                  onClick={() => setOpenCampaign(c)}
                  label={<Text weight="bold" maxLines={2}>{c.subject}</Text>}
                  description={
                    <HStack gap={1} wrap="wrap">
                      <Badge label={TYPE_LABEL[c.type] || c.type} />
                      {c.status === "Failed" ? <Badge variant="error" label="Failed" /> : <Badge variant="success" label={`Sent to ${c.recipientCount}`} />}
                      <Text type="supporting" color="secondary">{fmtDate(c.sentAt)}</Text>
                    </HStack>
                  }
                />
              ))}
            </List>
          </AxCard>
        ))}

      {adding && (
        <AddSubscriber
          onClose={() => setAdding(false)}
          onAdded={(email) => {
            setAdding(false);
            say("ok", `${email} added`);
            loadSubs();
          }}
        />
      )}

      {openCampaign && (
        <Drawer title={openCampaign.subject} subtitle={fmtDate(openCampaign.sentAt)} onClose={() => setOpenCampaign(null)}>
          <HStack gap={1} wrap="wrap">
            <Badge label={TYPE_LABEL[openCampaign.type] || openCampaign.type} />
            {openCampaign.status === "Failed" ? <Badge variant="error" label="Failed" /> : <Badge variant="success" label={`Sent to ${openCampaign.recipientCount}`} />}
          </HStack>
          {openCampaign.couponCode && (
            <MetadataList>
              <MetadataListItem label="Coupon">{openCampaign.couponCode}</MetadataListItem>
              {openCampaign.discountValue ? <MetadataListItem label="Offer">{openCampaign.discountValue}</MetadataListItem> : null}
            </MetadataList>
          )}
          <Text className="whitespace-pre-wrap break-words">{openCampaign.message}</Text>
          <VStack gap={1}>
            <Text type="label">Sent to</Text>
            <Text type="supporting" color="secondary" className="break-all">
              {openCampaign.recipients.slice(0, 50).join(", ")}
              {openCampaign.recipients.length > 50 ? ` and ${openCampaign.recipients.length - 50} more` : ""}
            </Text>
          </VStack>
          <Button label="Delete this record" variant="ghost" icon={<Icon icon={Trash2} />} width="100%" onClick={() => setCampToDelete(openCampaign)} />
        </Drawer>
      )}

      <AlertDialog
        isOpen={!!toRemove}
        onOpenChange={(o) => !o && setToRemove(null)}
        title="Remove this subscriber?"
        description={toRemove ? `${toRemove.email} will no longer get your emails.` : ""}
        actionLabel="Remove"
        onAction={removeSub}
        isActionLoading={!!toRemove && busyId === toRemove.id}
      />
      <AlertDialog
        isOpen={!!campToDelete}
        onOpenChange={(o) => !o && setCampToDelete(null)}
        title="Delete this record?"
        description="Only the record in this list is deleted. The email that was already sent stays in people's inboxes."
        actionLabel="Delete"
        onAction={removeCampaign}
        isActionLoading={!!campToDelete && busyId === campToDelete.id}
      />
    </AdminShell>
  );
}

function AddSubscriber({ onClose, onAdded }: { onClose: () => void; onAdded: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr("Enter a valid email address.");
    setErr("");
    setSaving(true);
    try {
      const res = await fetch("/api/subscribers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), source: "admin" }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.success) throw new Error(d.error || "Could not add this email.");
      onAdded(email.trim());
    } catch (e: any) {
      setErr(e.message || "Could not add this email.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Drawer title="Add a subscriber" subtitle="Only add people who agreed to get your emails" onClose={onClose}>
      {err && <Banner status="error" title={err} collapsible={false} />}
      <TextInput label="Email" value={email} onChange={setEmail} inputMode="email" autoCapitalize="none" width="100%" />
      <Button label="Add subscriber" variant="primary" width="100%" isLoading={saving} onClick={submit} />
    </Drawer>
  );
}

function Compose({ activeCount, smtp, onSent }: { activeCount: number; smtp: boolean | null; onSent: () => void }) {
  const { call, say } = useApi();
  const [type, setType] = useState<CType>("coupon");
  const [subject, setSubject] = useState(TEMPLATES.coupon.subject);
  const [headline, setHeadline] = useState(TEMPLATES.coupon.headline);
  const [message, setMessage] = useState(TEMPLATES.coupon.message);
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [couponCode, setCouponCode] = useState(""); // never pre-selected: the owner must choose
  const [products, setProducts] = useState<{ id: string; name: string; slug?: string }[]>([]);
  const [productId, setProductId] = useState("");
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    fetch("/api/coupons", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCoupons(d.success && Array.isArray(d.coupons) ? d.coupons : []))
      .catch(() => setCoupons([]));
    fetch("/api/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setProducts(Array.isArray(d) ? d : Array.isArray(d.products) ? d.products : []))
      .catch(() => {});
  }, []);

  const mailable = useMemo(() => (coupons || []).filter(isMailable), [coupons]);
  const coupon = mailable.find((c) => c.code === couponCode);
  const product = products.find((p) => p.id === productId);

  const pick = (t: CType) => {
    setType(t);
    setSubject(TEMPLATES[t].subject);
    setHeadline(TEMPLATES[t].headline);
    setMessage(TEMPLATES[t].message);
    setSendError("");
  };

  const errors: Record<string, string> = {};
  if (!subject.trim()) errors.subject = "Enter a subject";
  if (!message.trim()) errors.message = "Write the message";
  if (type === "coupon" && !coupon) errors.coupon = "Choose a coupon to send";
  if (type === "new_product" && !product) errors.product = "Choose the product";
  const st = (k: string) => (tried && errors[k] ? { type: "error" as const, message: errors[k] } : undefined);

  const review = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    setConfirm(true);
  };

  const send = async () => {
    setSending(true);
    setSendError("");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const r = await call("/api/subscribers/broadcast", {
      method: "POST",
      body: {
        subject: subject.trim(),
        type,
        headline: headline.trim(),
        couponCode: type === "coupon" ? coupon?.code : undefined,
        discountValue: type === "coupon" && coupon ? couponText(coupon) : undefined,
        productName: type === "new_product" ? product?.name : undefined,
        productUrl: type === "new_product" && product ? `${origin}/product/${product.slug || product.id}` : undefined,
        message: message.trim(),
      },
    });
    setSending(false);
    setConfirm(false);
    if (r) {
      say("ok", `Email sent to ${r.deliveredCount ?? activeCount} subscriber(s)`);
      onSent();
    } else {
      setSendError("The email could not be sent. Nothing was sent to anyone, check the message above and try again.");
    }
  };

  return (
    <Card title="Write an email" padding={4}>
      {sendError && <Banner status="error" title={sendError} collapsible={false} />}
      <Text color="secondary">It goes to all {activeCount} active subscriber{activeCount === 1 ? "" : "s"}. You see a summary before it is sent.</Text>
      <Selector
        label="What are you sending?"
        value={type}
        onChange={(v) => v && pick(v as CType)}
        options={(Object.keys(TYPE_LABEL) as CType[]).map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
      />
      {type === "coupon" && (
        <VStack gap={2}>
          <Selector
            label="Coupon"
            isRequired
            placeholder={coupons ? "Choose a coupon" : "Loading coupons"}
            value={couponCode || null}
            onChange={(v) => setCouponCode(v || "")}
            hasClear
            options={mailable.map((c) => ({ value: c.code, label: `${c.code} · ${couponText(c)}` }))}
            emptyText="No active coupons"
            status={st("coupon")}
          />
          {coupons && mailable.length === 0 && <Text type="supporting" color="secondary">There are no active, in-date coupons. Create one in Coupons first.</Text>}
          {coupon && <Text type="supporting" color="secondary">The email will say: {couponText(coupon)}</Text>}
        </VStack>
      )}
      {type === "new_product" && (
        <Selector
          label="Product"
          isRequired
          placeholder="Choose a product"
          value={productId || null}
          onChange={(v) => setProductId(v || "")}
          hasClear
          hasSearch
          options={products.map((p) => ({ value: p.id, label: p.name }))}
          emptyText="No products"
          status={st("product")}
        />
      )}
      <TextInput label="Subject" isRequired value={subject} onChange={setSubject} status={st("subject")} width="100%" />
      <TextInput label="Heading inside the email" isOptional value={headline} onChange={setHeadline} width="100%" />
      <TextArea label="Message" isRequired value={message} onChange={setMessage} rows={5} status={st("message")} width="100%" />
      <Button label={`Review and send to ${activeCount}`} variant="primary" width="100%" icon={<Icon icon={Send} />} isDisabled={activeCount === 0} onClick={review} />
      {activeCount === 0 && <Text type="supporting" color="secondary">There are no active subscribers to send to yet.</Text>}

      <AlertDialog
        isOpen={confirm}
        onOpenChange={(o) => !o && !sending && setConfirm(false)}
        title={`Send to ${activeCount} subscriber${activeCount === 1 ? "" : "s"}?`}
        description={
          [
              `Subject: ${subject.trim()}`,
              type === "coupon" && coupon ? `Coupon: ${coupon.code} (${couponText(coupon)})` : "",
              type === "new_product" && product ? `Product: ${product.name}` : "",
              `${message.trim().slice(0, 240)}${message.trim().length > 240 ? "…" : ""}`,
              smtp === false ? "Email is not set up, so this is saved as a record and nothing is delivered." : "",
              "An email cannot be taken back once it is sent.",
          ]
            .filter(Boolean)
            .join(". ")
        }
        actionVariant="primary"
        actionLabel="Send now"
        onAction={send}
        isActionLoading={sending}
      />
    </Card>
  );
}
