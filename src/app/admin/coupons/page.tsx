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
import { DateInput } from "@astryxdesign/core/DateInput";
import { Switch } from "@astryxdesign/core/Switch";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Drawer, PageHead, LoadingState, ErrorState, money, fmtDay, useApi } from "@/components/admin/ui";
import type { Coupon } from "@/lib/coupons-store";

interface Draft {
  id?: string;
  code: string;
  description: string;
  discountType: "fixed" | "percentage";
  discountValue: string;
  minOrderValue: string;
  maxDiscount: string;
  startsOn: string; // YYYY-MM-DD (India time; server reads a date-only value as the start of that day IST)
  expiresOn: string; // YYYY-MM-DD (India time; server reads it as the end of that day IST)
  showOnSite: boolean;
  usageLimit: string;
  perCustomerLimit: string;
  active: boolean;
}

const blank = (): Draft => ({
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  minOrderValue: "",
  maxDiscount: "",
  startsOn: "",
  expiresOn: "",
  showOnSite: false,
  usageLimit: "",
  perCustomerLimit: "1",
  active: true,
});

const s = (n?: number | null) => (n === undefined || n === null || n === 0 ? "" : String(n));
const toDraft = (c: Coupon): Draft => ({
  id: c.id,
  code: c.code,
  description: c.description || "",
  discountType: c.discountType,
  discountValue: s(c.discountValue),
  minOrderValue: s(c.minOrderValue),
  maxDiscount: s(c.maxDiscount),
  startsOn: c.startsAt ? toYmd(new Date(c.startsAt)) : "",
  expiresOn: c.expiresAt ? toYmd(new Date(c.expiresAt)) : "",
  showOnSite: c.showOnSite === true,
  usageLimit: s(c.usageLimit),
  perCustomerLimit: s(c.perCustomerLimit),
  active: c.status === "Active",
});
/** Calendar date in India time (coupon dates are IST days). */
function toYmd(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const notStarted = (c: Coupon) => !!c.startsAt && new Date(c.startsAt).getTime() > Date.now();
const isExpired = (c: Coupon) => !!c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();
const usedUp = (c: Coupon) => !!c.usageLimit && (c.usedCount || 0) >= c.usageLimit;

function describe(c: Coupon) {
  const off = c.discountType === "percentage" ? `${c.discountValue}% off` : `${money(c.discountValue)} off`;
  const parts = [off];
  if (c.minOrderValue) parts.push(`min ${money(c.minOrderValue)}`);
  if (c.discountType === "percentage" && c.maxDiscount) parts.push(`up to ${money(c.maxDiscount)}`);
  if (c.expiresAt) parts.push(`until ${fmtDay(c.expiresAt)}`);
  return parts.join(" · ");
}

export default function CouponsPage() {
  const { call, say } = useApi();
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toDelete, setToDelete] = useState<Coupon | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/coupons", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load coupons.");
      setCoupons(r.coupons || []);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const errors = useMemo(() => {
    if (!draft) return {} as Record<string, string>;
    const e: Record<string, string> = {};
    if (!/^[A-Z0-9_-]{3,30}$/.test(draft.code.trim().toUpperCase())) e.code = "3–30 letters or numbers, no spaces";
    const v = Number(draft.discountValue);
    if (!draft.discountValue || !(v > 0)) e.discountValue = "Enter the discount";
    else if (draft.discountType === "percentage" && v > 90) e.discountValue = "Max 90%";
    else if (v > 1_000_000) e.discountValue = "Too large (max 10,00,000)";
    for (const k of ["minOrderValue", "maxDiscount", "usageLimit", "perCustomerLimit"] as const) {
      if (draft[k] && !(Number(draft[k]) >= 0)) e[k] = "Enter a number";
      else if (draft[k] && Number(draft[k]) > 1_000_000) e[k] = "Too large (max 10,00,000)";
      else if ((k === "usageLimit" || k === "perCustomerLimit") && draft[k] && !Number.isInteger(Number(draft[k]))) e[k] = "Enter a whole number";
    }
    if (draft.startsOn && draft.expiresOn && draft.startsOn > draft.expiresOn) e.expiresOn = "Ends before it starts";
    return e;
  }, [draft]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const err = (k: string) => (formError && errors[k] ? { type: "error" as const, message: errors[k] } : undefined);

  const save = async () => {
    if (!draft) return;
    if (Object.keys(errors).length) {
      setFormError("Fix the highlighted fields.");
      return;
    }
    setFormError("");
    const body = {
      id: draft.id,
      code: draft.code.trim().toUpperCase(),
      description: draft.description.trim(),
      discountType: draft.discountType,
      discountValue: Number(draft.discountValue),
      minOrderValue: Number(draft.minOrderValue) || 0,
      maxDiscount: draft.discountType === "percentage" ? Number(draft.maxDiscount) || 0 : 0,
      // date-only strings: the API reads them as the start / end of that day in India time
      startsAt: draft.startsOn || "",
      expiresAt: draft.expiresOn || "",
      showOnSite: draft.showOnSite,
      usageLimit: draft.usageLimit ? Number(draft.usageLimit) : null,
      perCustomerLimit: draft.perCustomerLimit ? Number(draft.perCustomerLimit) : null,
      status: draft.active ? "Active" : "Inactive",
    };
    setSaving(true);
    const r = await call("/api/coupons", { method: draft.id ? "PUT" : "POST", body });
    setSaving(false);
    if (!r?.coupon) return;
    say("ok", draft.id ? `${body.code} saved` : `${body.code} created`);
    setDraft(null);
    load();
  };

  const toggle = async (c: Coupon, active: boolean) => {
    setBusyId(c.id);
    const r = await call("/api/coupons", { method: "PUT", body: { id: c.id, status: active ? "Active" : "Inactive" } });
    setBusyId("");
    if (r?.coupon) setCoupons((list) => (list || []).map((x) => (x.id === c.id ? r.coupon : x)));
  };

  const remove = async () => {
    if (!toDelete) return;
    const c = toDelete;
    setBusyId(c.id);
    const r = await call(`/api/coupons?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (r) {
      setCoupons((list) => (list || []).filter((x) => x.id !== c.id));
      say("ok", `${c.code} deleted`);
    }
  };

  return (
    <AdminShell title="Coupons">
      <PageHead
        title="Coupons"
        sub="Discount codes customers type at checkout"
        action={<Button label="New coupon" variant="primary" icon={<Icon icon={Plus} />} onClick={() => { setFormError(""); setDraft(blank()); }} />}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !coupons ? (
        <LoadingState rows={3} />
      ) : coupons.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={TicketPercent} size="lg" color="accent" />}
            title="No coupons yet"
            description="Create a code like WELCOME10 to share on WhatsApp or Instagram."
            actions={<Button label="New coupon" variant="primary" onClick={() => setDraft(blank())} />}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {coupons.map((c) => (
              <ListItem
                key={c.id}
                align="start"
                label={<Text weight="bold" hasTabularNumbers>{c.code}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{describe(c)}</Text>
                    <HStack gap={1} wrap="wrap">
                      {isExpired(c) ? <Badge variant="neutral" label="Expired" /> : notStarted(c) ? <Badge variant="info" label={`Starts ${fmtDay(c.startsAt!)}`} /> : usedUp(c) ? <Badge variant="neutral" label="Used up" /> : c.status === "Active" ? <Badge variant="success" label="Active" /> : <Badge label="Off" />}
                      <Badge label={`Used ${c.usedCount || 0}${c.usageLimit ? ` / ${c.usageLimit}` : ""}`} />
                      {c.perCustomerLimit ? <Badge label={`${c.perCustomerLimit} per customer`} /> : null}
                      {c.showOnSite ? <Badge variant="info" label="Shown on site" /> : null}
                    </HStack>
                  </VStack>
                }
                endContent={
                  <HStack gap={1} vAlign="center">
                    <Switch label={`${c.code} active`} isLabelHidden value={c.status === "Active"} isLoading={busyId === c.id} onChange={(v) => toggle(c, v)} />
                    <IconButton label={`Edit ${c.code}`} variant="ghost" icon={<Icon icon={Pencil} />} onClick={() => { setFormError(""); setDraft(toDraft(c)); }} />
                    <IconButton label={`Delete ${c.code}`} variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setToDelete(c)} />
                  </HStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {draft && (
        <Drawer title={draft.id ? `Edit ${draft.code}` : "New coupon"} onClose={() => setDraft(null)}>
          {formError && <Banner status="error" title={formError} collapsible={false} />}
          <TextInput label="Code" value={draft.code} onChange={(v) => set("code", v.toUpperCase().replace(/\s/g, ""))} status={err("code")} autoCapitalize="characters" width="100%" />
          <TextInput label="Note" isOptional description="For you; not shown to customers" value={draft.description} onChange={(v) => set("description", v)} width="100%" />
          <SegmentedControl label="Discount type" value={draft.discountType} onChange={(v) => set("discountType", v as Draft["discountType"])} layout="fill">
            <SegmentedControlItem value="percentage" label="Percent %" />
            <SegmentedControlItem value="fixed" label="Fixed ₹" />
          </SegmentedControl>
          <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
            <TextInput
              label={draft.discountType === "percentage" ? "Discount (%)" : "Discount (₹)"}
              inputMode="decimal"
              value={draft.discountValue}
              onChange={(v) => set("discountValue", v.replace(/[^\d.]/g, ""))}
              status={err("discountValue")}
              width="100%"
            />
            <TextInput label="Minimum order (₹)" isOptional inputMode="decimal" value={draft.minOrderValue} onChange={(v) => set("minOrderValue", v.replace(/[^\d.]/g, ""))} status={err("minOrderValue")} width="100%" />
            {draft.discountType === "percentage" && (
              <TextInput label="Max discount (₹)" isOptional inputMode="decimal" value={draft.maxDiscount} onChange={(v) => set("maxDiscount", v.replace(/[^\d.]/g, ""))} status={err("maxDiscount")} width="100%" />
            )}
            <TextInput label="Total uses" isOptional description="Empty = unlimited" inputMode="numeric" value={draft.usageLimit} onChange={(v) => set("usageLimit", v.replace(/\D/g, ""))} status={err("usageLimit")} width="100%" />
            <TextInput label="Uses per customer" isOptional description="Empty = unlimited" inputMode="numeric" value={draft.perCustomerLimit} onChange={(v) => set("perCustomerLimit", v.replace(/\D/g, ""))} status={err("perCustomerLimit")} width="100%" />
          </Grid>
          <DateInput label="Starts on" isOptional description="Empty = usable straight away" value={(draft.startsOn || undefined) as React.ComponentProps<typeof DateInput>["value"]} onChange={(v) => set("startsOn", v || "")} />
          <DateInput label="Valid until" isOptional description="Last day it works (India time). Empty = no end date" value={(draft.expiresOn || undefined) as React.ComponentProps<typeof DateInput>["value"]} onChange={(v) => set("expiresOn", v || "")} status={err("expiresOn")} />
          <Switch label="Show on the website" description="Off = only people you give the code to can use it" value={draft.showOnSite} onChange={(v) => set("showOnSite", v)} />
          <Switch label="Active" description="Customers can use it now" value={draft.active} onChange={(v) => set("active", v)} />
          <Button label={draft.id ? "Save coupon" : "Create coupon"} variant="primary" width="100%" isLoading={saving} onClick={save} />
        </Drawer>
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.code || "coupon"}?`}
        description="Customers can no longer use this code. Past orders keep their discount."
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}
