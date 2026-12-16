"use client";

import React, { useCallback, useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Megaphone, Send, Users } from "lucide-react";
import { Card, StatusDot, LoadingState, fmtDate, fromLocalInput, toLocalInput } from "@/components/admin/ui";
import { BRAND } from "@/config/brand";

type Seg = { type: string; minSpend?: number; days?: number; category?: string };
type DT = React.ComponentProps<typeof DateTimeInput>["value"];
type Variant = "success" | "warning" | "error" | "info" | "neutral";

const blank = () => ({
  name: "",
  channel: "whatsapp",
  templateKey: "",
  coupon: "",
  segment: { type: "all" } as Seg,
  push: { title: "", body: "", url: "/shop" },
  scheduledAt: new Date(Date.now() + 15 * 60_000).toISOString(),
});
const ST_TONE: Record<string, Variant> = { draft: "neutral", scheduled: "info", cancelled: "error" };
const digits = (v: string) => v.replace(/\D/g, "");

/* ---------------- Broadcasts ---------------- */
export function Broadcasts({ call, say, templates }: { call: any; say: any; templates: any[] }) {
  const [d, setD] = useState<any>(null);
  const [b, setB] = useState<any>(() => {
    const base = blank();
    if (typeof window === "undefined") return base;
    const q = new URLSearchParams(window.location.search);
    if (q.get("tab") !== "broadcasts") return base;
    return { ...base, name: q.get("name") || base.name, coupon: (q.get("coupon") || "").toUpperCase(), segment: { type: q.get("segment") || "all" } };
  });
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<any>(null);

  const load = useCallback(async () => {
    const r = await call("/api/admin/broadcasts");
    if (r) setD(r);
  }, [call]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await call("/api/admin/broadcasts", { body: { action: "estimate", segment: b.segment } });
      setCount(r ? r.count : null);
    }, 300);
    return () => clearTimeout(t);
  }, [b.segment, call]);

  const marketing = templates.filter((t: any) => t.category === "MARKETING");
  const approved = marketing.filter((t: any) => t.status === "APPROVED");
  const chosen = marketing.find((t: any) => t.key === b.templateKey);
  const wa = b.channel !== "push";
  const push = b.channel !== "whatsapp";
  const seg = (k: string, v: any) => setB({ ...b, segment: { ...b.segment, [k]: v } });

  const errors: Record<string, string> = {};
  if (!b.name.trim()) errors.name = "Give the broadcast a name";
  if (wa && !b.templateKey) errors.template = "Choose a template";
  if (wa && b.templateKey && chosen && chosen.status !== "APPROVED") errors.template = "Meta has not approved this template yet";
  if (push && !b.push.title.trim()) errors.pushTitle = "Add a title";
  if (push && !b.push.body.trim()) errors.pushBody = "Add a message";
  if (b.segment.type === "category" && !b.segment.category) errors.segment = "Choose a category";
  const st = (k: string) => (tried && errors[k] ? { type: "error" as const, message: errors[k] } : undefined);

  const review = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    setConfirm(true);
  };

  const send = async () => {
    setBusy("send");
    const saved = await call("/api/admin/broadcasts", { body: { action: "save", broadcast: b } });
    const r = saved && (await call("/api/admin/broadcasts", { body: { action: "schedule", id: saved.broadcast.id } }));
    setBusy("");
    setConfirm(false);
    if (r) {
      say("ok", `Scheduled for ${r.broadcast.audience} customers`);
      setB(blank());
      setTried(false);
      load();
    }
  };

  if (!d) return <LoadingState rows={3} />;
  const price = d.push.priceHint;
  const segLabel = d.segments.find((s: any) => s.key === b.segment.type)?.label || b.segment.type;
  const cost = wa && price && count ? Math.round(price * count) : null;

  return (
    <VStack gap={4}>
      <Card title="New broadcast" padding={4}>
        <TextInput label="Name (only you see this)" placeholder="e.g. Diwali gift box - repeat buyers" value={b.name} onChange={(v) => setB({ ...b, name: v })} status={st("name")} width="100%" />
        <SegmentedControl label="Send by" value={b.channel} onChange={(v) => setB({ ...b, channel: v })} layout="fill">
          <SegmentedControlItem value="whatsapp" label="WhatsApp" />
          <SegmentedControlItem value="push" label="Browser alert" />
          <SegmentedControlItem value="both" label="Both" />
        </SegmentedControl>
        <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
          <Selector label="Who gets it" description={d.segments.find((s: any) => s.key === b.segment.type)?.hint} value={b.segment.type} onChange={(v) => v && setB({ ...b, segment: { type: v } })} options={d.segments.map((s: any) => ({ value: s.key, label: s.label }))} />
          {b.segment.type === "vip" && <TextInput label="Spent at least (₹)" inputMode="numeric" value={String(b.segment.minSpend ?? 5000)} onChange={(v) => seg("minSpend", Number(digits(v)) || 0)} width="100%" />}
          {b.segment.type === "at_risk" && <TextInput label="No order for (days)" inputMode="numeric" value={String(b.segment.days ?? 60)} onChange={(v) => seg("days", Number(digits(v)) || 0)} width="100%" />}
          {b.segment.type === "category" && (
            <Selector label="Bought from" placeholder="Choose a category" value={b.segment.category || null} onChange={(v) => seg("category", v || "")} options={d.categories.map((c: any) => ({ value: c.slug, label: c.name }))} status={st("segment")} />
          )}
        </Grid>

        {wa && (
          <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
            <Selector
              label="WhatsApp template"
              description={approved.length ? "Only Meta-approved marketing templates can be sent" : "No approved marketing template yet. Submit one in Templates first."}
              placeholder="Choose a template"
              value={b.templateKey || null}
              onChange={(v) => setB({ ...b, templateKey: v || "" })}
              options={marketing.map((t: any) => ({ value: t.key, label: `${t.key}${t.status !== "APPROVED" ? ` (${t.status.toLowerCase()}, cannot send)` : ""}`, isDisabled: t.status !== "APPROVED" }))}
              status={st("template")}
            />
            <TextInput label="Coupon code" isOptional placeholder="e.g. HONEY10" value={b.coupon} onChange={(v) => setB({ ...b, coupon: v.toUpperCase().replace(/\s/g, "") })} width="100%" />
          </Grid>
        )}
        {push && (
          <VStack gap={3}>
            <TextInput label="Alert title" placeholder="Fresh harvest is here" value={b.push.title} onChange={(v) => setB({ ...b, push: { ...b.push, title: v } })} status={st("pushTitle")} width="100%" />
            <TextInput label="Alert message" placeholder="New batch of honey now in stock" value={b.push.body} onChange={(v) => setB({ ...b, push: { ...b.push, body: v } })} status={st("pushBody")} width="100%" />
            <TextInput label="Opens this page" value={b.push.url} onChange={(v) => setB({ ...b, push: { ...b.push, url: v } })} width="100%" />
            <Text type="supporting" color="secondary">Goes to every browser that allowed alerts ({d.push.subscribers}). The audience choice above applies to WhatsApp only.</Text>
          </VStack>
        )}
        <DateTimeInput label="Send at" value={(toLocalInput(b.scheduledAt) || undefined) as DT} onChange={(v) => setB({ ...b, scheduledAt: fromLocalInput(v || "") })} />
      </Card>

      <Card title="Before you send" padding={4}>
        <HStack gap={2} vAlign="center">
          <Icon icon={Users} color="accent" />
          <Text>
            <Text weight="bold" size="lg">{count ?? "…"}</Text> customers match
          </Text>
        </HStack>
        <VStack gap={1}>
          <Text type="supporting" color="secondary">Only customers who opted in and have not replied STOP.</Text>
          <Text type="supporting" color="secondary">Quiet hours (9 PM to 9 AM) and a limit of 2 offers a week per customer still apply, so some messages may go later.</Text>
          {wa && <Text type="supporting" color="secondary">Meta charges for each marketing message{cost ? `: about ₹${cost} for this send.` : ". A price estimate is not set up yet."}</Text>}
        </VStack>
        <Button label="Review and schedule" variant="primary" width="100%" icon={<Icon icon={Send} />} isLoading={busy === "send"} onClick={review} />
      </Card>

      <Card title="Browser alerts" padding={4}>
        <StatusDot
          state={d.push.configured ? "ok" : "off"}
          label={d.push.configured ? `On, ${d.push.subscribers} device(s)` : "Not set up"}
          hint={d.push.configured ? "Add a Browser notifications popup to get more sign-ups." : "Your developer needs to set this up on the server. It cannot be done from this page."}
        />
        {d.push.configured && (
          <Button
            label="Send a test alert"
            width="100%"
            onClick={async () => {
              const r = await call("/api/admin/broadcasts", { body: { action: "test_push", title: BRAND.name, body: "Test notification", url: "/" } });
              if (r) say("ok", `Sent to ${r.sent} device(s)`);
            }}
          />
        )}
      </Card>

      <Card title={`Past broadcasts (${d.broadcasts.length})`} padding={0}>
        {d.broadcasts.length === 0 ? (
          <EmptyState icon={<Icon icon={Megaphone} size="lg" color="secondary" />} title="No broadcasts yet" description="Scheduled and sent broadcasts are listed here." />
        ) : (
          <AxCard padding={0}>
            <List hasDividers>
              {d.broadcasts.map((x: any) => {
                const s = d.stats[x.id] || {};
                return (
                  <ListItem
                    key={x.id}
                    align="start"
                    label={<Text weight="bold" className="break-words">{x.name}</Text>}
                    description={
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary">{x.channel} · {x.audience ?? "—"} people · {fmtDate(x.scheduledAt)}</Text>
                        <HStack gap={1} wrap="wrap">
                          <Badge variant={ST_TONE[x.status] || "neutral"} label={x.status} />
                          <Badge label={`${s.sent || 0} sent`} />
                          <Badge label={`${s.pending || 0} waiting`} />
                          <Badge label={`${(s.skipped || 0) + (s.failed || 0)} skipped`} />
                        </HStack>
                        {x.status === "scheduled" && (s.pending || 0) > 0 && (
                          <HStack>
                            <Button variant="ghost" label="Cancel" onClick={() => setCancelTarget(x)} />
                          </HStack>
                        )}
                      </VStack>
                    }
                  />
                );
              })}
            </List>
          </AxCard>
        )}
      </Card>

      <AlertDialog
        isOpen={confirm}
        onOpenChange={(o) => !o && busy !== "send" && setConfirm(false)}
        title={`Send to ${count ?? "?"} customer${count === 1 ? "" : "s"}?`}
        description={
          [
              b.name.trim(),
              `Who: ${segLabel}${count != null ? ` (${count} people)` : ""}`,
              wa ? `Template: ${b.templateKey} (${chosen?.status?.toLowerCase() || "unknown"})` : "",
              push ? `Browser alert: ${b.push.title.trim()}` : "",
              `When: ${fmtDate(b.scheduledAt)}`,
              cost ? `Estimated Meta charge: about ₹${cost}` : "",
              count === 0 ? "No one matches right now, so nobody will get a WhatsApp message." : "",
              "You can cancel messages that have not gone out yet.",
          ]
            .filter(Boolean)
            .join(". ")
        }
        actionVariant="primary"
        actionLabel="Schedule it"
        onAction={send}
        isActionLoading={busy === "send"}
      />
      <AlertDialog
        isOpen={!!cancelTarget}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        title={`Cancel ${cancelTarget?.name || "this broadcast"}?`}
        description="Messages that have not gone out yet are stopped. Ones already sent stay sent."
        actionLabel="Cancel broadcast"
        onAction={async () => {
          if (!cancelTarget) return;
          const r = await call("/api/admin/broadcasts", { body: { action: "cancel", id: cancelTarget.id } });
          setCancelTarget(null);
          if (r) {
            say("ok", "Cancelled. Unsent messages stopped.");
            load();
          }
        }}
      />
    </VStack>
  );
}
