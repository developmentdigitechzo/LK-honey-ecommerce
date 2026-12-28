"use client";

import React, { useCallback, useEffect, useState } from "react";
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
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { Switch } from "@astryxdesign/core/Switch";
import { Banner } from "@astryxdesign/core/Banner";
import { Plus, Save, Send, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHead, LoadingState, ErrorState, StatusDot, useApi } from "@/components/admin/ui";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useUnsavedGuard } from "@/components/admin/useUnsavedGuard";
import { INDIAN_STATES, DEFAULT_PENDING_NOTE, type ShippingMode } from "@/lib/shipping";

/** Text-field form of the settings (numbers stay strings while typing). */
interface S {
  storeName: string;
  storeEmail: string;
  storePhone: string;
  storeAddress: string;
  shopTimings: string;
  shippingMode: ShippingMode;
  flatFee: string;
  homeState: string;
  otherStatesFee: string;
  shippingTiers: { minSubtotal: string; fee: string }[];
  freeShippingAbove: string;
  serviceableStates: string[];
  courierName: string;
  deliveryEstimate: string;
  pendingNote: string;
  codEnabled: boolean;
  codFee: string;
  codMaxOrderValue: string;
  pricesIncludeGst: "unset" | "yes" | "no";
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
  senderName: string;
  smtpPassSet: boolean;
}

const t = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const n0 = (v: unknown) => (v === null || v === undefined || Number(v) === 0 ? "" : String(v));

function fromApi(s: Record<string, any>): S {
  return {
    storeName: t(s.storeName),
    storeEmail: t(s.storeEmail),
    storePhone: t(s.storePhone),
    storeAddress: t(s.storeAddress),
    shopTimings: t(s.shopTimings),
    shippingMode: (["pending", "free", "flat", "tiers"].includes(s.shippingMode) ? s.shippingMode : "pending") as ShippingMode,
    flatFee: n0(s.flatFee),
    homeState: t(s.homeState) || "Tamil Nadu",
    otherStatesFee: s.otherStatesFee === null || s.otherStatesFee === undefined ? "" : String(s.otherStatesFee),
    shippingTiers: Array.isArray(s.shippingTiers) ? s.shippingTiers.map((x: any) => ({ minSubtotal: t(x.minSubtotal), fee: t(x.fee) })) : [],
    freeShippingAbove: n0(s.freeShippingAbove),
    serviceableStates: Array.isArray(s.serviceableStates) ? s.serviceableStates : [],
    courierName: t(s.courierName),
    deliveryEstimate: t(s.deliveryEstimate),
    pendingNote: t(s.pendingNote) || DEFAULT_PENDING_NOTE,
    codEnabled: !!s.codEnabled,
    codFee: n0(s.codFee),
    codMaxOrderValue: n0(s.codMaxOrderValue),
    pricesIncludeGst: s.pricesIncludeGst === true ? "yes" : s.pricesIncludeGst === false ? "no" : "unset",
    smtpHost: t(s.smtpHost),
    smtpPort: t(s.smtpPort),
    smtpUser: t(s.smtpUser),
    smtpPass: "",
    senderName: t(s.senderName),
    smtpPassSet: !!s.smtpPassSet,
  };
}

const num = (v: string) => (v.trim() === "" ? 0 : Number(v));
const digits = (v: string) => v.replace(/[^\d.]/g, "");
const MAX_MONEY = 1_000_000;
/** Empty is fine (means 0 / off); otherwise a plain amount like 60 or 60.50 up to the limit. */
const goodMoney = (v: string) => v.trim() === "" || (/^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) <= MAX_MONEY);

/** Field-level problems of the form, so nothing unreadable is ever saved as 0. Keys are the S field names. */
function problemsOf(s: S): Partial<Record<keyof S | "tiers", string>> {
  const out: Partial<Record<keyof S | "tiers", string>> = {};
  const amount = "Enter an amount like 60 or 60.50 (up to 10,00,000).";
  if (!s.storeName.trim()) out.storeName = "Enter the store name.";
  if (!goodMoney(s.flatFee)) out.flatFee = amount;
  if (!goodMoney(s.otherStatesFee)) out.otherStatesFee = amount;
  if (!goodMoney(s.freeShippingAbove)) out.freeShippingAbove = amount;
  if (!goodMoney(s.codFee)) out.codFee = amount;
  if (!goodMoney(s.codMaxOrderValue)) out.codMaxOrderValue = amount;
  if (s.shippingTiers.some((x) => !goodMoney(x.minSubtotal) || !goodMoney(x.fee))) out.tiers = amount;
  if (s.smtpPort && !(Number(s.smtpPort) >= 1 && Number(s.smtpPort) <= 65535)) out.smtpPort = "Port must be 1 to 65535.";
  return out;
}

function toApi(s: S) {
  return {
    storeName: s.storeName,
    storeEmail: s.storeEmail,
    storePhone: s.storePhone,
    storeAddress: s.storeAddress,
    shopTimings: s.shopTimings,
    shippingMode: s.shippingMode,
    flatFee: num(s.flatFee),
    homeState: s.homeState,
    otherStatesFee: s.otherStatesFee.trim() === "" ? null : Number(s.otherStatesFee),
    shippingTiers: s.shippingTiers.filter((x) => x.minSubtotal !== "" || x.fee !== "").map((x) => ({ minSubtotal: num(x.minSubtotal), fee: num(x.fee) })),
    freeShippingAbove: num(s.freeShippingAbove),
    serviceableStates: s.serviceableStates,
    courierName: s.courierName,
    deliveryEstimate: s.deliveryEstimate,
    pendingNote: s.pendingNote,
    codEnabled: s.codEnabled,
    codFee: num(s.codFee),
    codMaxOrderValue: num(s.codMaxOrderValue),
    pricesIncludeGst: s.pricesIncludeGst === "unset" ? null : s.pricesIncludeGst === "yes",
    smtpHost: s.smtpHost,
    smtpPort: s.smtpPort ? Number(s.smtpPort) : "",
    smtpUser: s.smtpUser,
    smtpPass: s.smtpPass,
    senderName: s.senderName,
  };
}

export default function SettingsPage() {
  const { call, say } = useApi();
  const [s, setS] = useState<S | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  /** Razorpay mode reported by the server ("test", "live", "unset"); null while loading or unavailable. */
  const [rzp, setRzp] = useState<"test" | "live" | "unset" | null>(null);
  useEffect(() => {
    fetch("/api/admin/payments-status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => d?.success && setRzp(d.razorpay))
      .catch(() => {});
  }, []);
  /** The settings as last loaded/saved: only fields the person changed are sent (so a stale tab cannot overwrite another admin's change). */
  const baseRef = React.useRef<S | null>(null);
  useUnsavedGuard(dirty);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/settings", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load settings.");
      const fresh = fromApi(r.settings || {});
      baseRef.current = fresh;
      setS(fresh);
      setDirty(false);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof S>(k: K, v: S[K]) => {
    setDirty(true);
    setS((x) => (x ? { ...x, [k]: v } : x));
  };

  const problems = s ? problemsOf(s) : {};

  const save = async () => {
    if (!s) return;
    setShowErrors(true);
    if (Object.keys(problems).length) {
      say("err", "Fix the highlighted fields first. Nothing was saved.");
      return;
    }
    // send only what changed since the last load/save
    const now = toApi(s) as Record<string, unknown>;
    const was = baseRef.current ? (toApi(baseRef.current) as Record<string, unknown>) : {};
    const body: Record<string, unknown> = {};
    for (const k of Object.keys(now)) if (JSON.stringify(now[k]) !== JSON.stringify(was[k])) body[k] = now[k];
    if (!Object.keys(body).length) {
      setDirty(false);
      return;
    }
    setSaving(true);
    const r = await call("/api/settings", { body });
    setSaving(false);
    // the success message only after the server really saved (call() already shows the error otherwise)
    if (r?.success && r.settings) {
      const fresh = fromApi(r.settings);
      baseRef.current = fresh;
      setS(fresh);
      setDirty(false);
      setShowErrors(false);
      say("ok", "Settings saved");
    }
  };

  const err = (k: keyof S | "tiers") => (showErrors && problems[k] ? { type: "error" as const, message: problems[k]! } : undefined);

  return (
    <AdminShell title="Settings">
      <PageHead title="Settings" sub="Store details, delivery, payments and email" />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !s ? (
        <LoadingState rows={5} />
      ) : (
        <VStack gap={4} className="pb-20">
          <Card title="Store details">
            <Grid columns={{ minWidth: 220, repeat: "fill" }} gap={3}>
              <TextInput label="Store name" value={s.storeName} onChange={(v) => set("storeName", v)} status={err("storeName")} width="100%" />
              <TextInput label="Phone" type="tel" value={s.storePhone} onChange={(v) => set("storePhone", v)} width="100%" />
              <TextInput label="Email" type="email" value={s.storeEmail} onChange={(v) => set("storeEmail", v)} width="100%" />
              <TextInput label="Shop timings" isOptional placeholder="Mon–Sat, 9 am – 7 pm" value={s.shopTimings} onChange={(v) => set("shopTimings", v)} width="100%" />
            </Grid>
            <TextArea label="Address" value={s.storeAddress} onChange={(v) => set("storeAddress", v)} rows={2} width="100%" />
          </Card>

          <Card title="Delivery charges">
            <Selector
              label="How delivery is charged"
              value={s.shippingMode}
              onChange={(v) => set("shippingMode", (v || "pending") as ShippingMode)}
              options={[
                { value: "pending", label: "Not decided yet (confirm on WhatsApp)" },
                { value: "free", label: "Free delivery" },
                { value: "flat", label: "Flat fee" },
                { value: "tiers", label: "By order value" },
              ]}
            />
            {s.shippingMode === "pending" && (
              <TextArea label="Message shown at checkout" value={s.pendingNote} onChange={(v) => set("pendingNote", v)} rows={2} width="100%" />
            )}
            {s.shippingMode === "flat" && (
              <Grid columns={{ minWidth: 180, repeat: "fill" }} gap={3}>
                <TextInput label="Flat fee (₹)" inputMode="decimal" value={s.flatFee} onChange={(v) => set("flatFee", digits(v))} status={err("flatFee")} width="100%" />
                <Selector label="Home state" options={INDIAN_STATES} value={s.homeState} onChange={(v) => set("homeState", v || "Tamil Nadu")} hasSearch />
                <TextInput label="Fee outside home state (₹)" isOptional description="Empty = same fee" inputMode="decimal" value={s.otherStatesFee} onChange={(v) => set("otherStatesFee", digits(v))} status={err("otherStatesFee")} width="100%" />
              </Grid>
            )}
            {s.shippingMode === "tiers" && (
              <VStack gap={2}>
                {showErrors && problems.tiers && <Banner status="error" title={`Delivery rules: ${problems.tiers}`} collapsible={false} />}
                {s.shippingTiers.length === 0 && <Text color="secondary">Add a rule, e.g. orders from ₹0 pay ₹60.</Text>}
                {s.shippingTiers.map((tier, i) => (
                  <HStack key={i} gap={2} vAlign="end">
                    <TextInput
                      label="Order from (₹)"
                      inputMode="decimal"
                      value={tier.minSubtotal}
                      onChange={(v) => set("shippingTiers", s.shippingTiers.map((x, j) => (j === i ? { ...x, minSubtotal: digits(v) } : x)))}
                      width="100%"
                    />
                    <TextInput
                      label="Delivery fee (₹)"
                      inputMode="decimal"
                      value={tier.fee}
                      onChange={(v) => set("shippingTiers", s.shippingTiers.map((x, j) => (j === i ? { ...x, fee: digits(v) } : x)))}
                      width="100%"
                    />
                    <IconButton label="Remove rule" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => set("shippingTiers", s.shippingTiers.filter((_, j) => j !== i))} />
                  </HStack>
                ))}
                <HStack>
                  <Button label="Add rule" size="sm" icon={<Icon icon={Plus} />} onClick={() => set("shippingTiers", [...s.shippingTiers, { minSubtotal: "", fee: "" }])} />
                </HStack>
              </VStack>
            )}
            {(s.shippingMode === "flat" || s.shippingMode === "tiers") && (
              <TextInput label="Free delivery above (₹)" isOptional description="Empty = off" inputMode="decimal" value={s.freeShippingAbove} onChange={(v) => set("freeShippingAbove", digits(v))} status={err("freeShippingAbove")} width={240} />
            )}
            <MultiSelector
              label="States you deliver to"
              description="Leave empty to deliver across India"
              options={INDIAN_STATES}
              value={s.serviceableStates}
              onChange={(v) => set("serviceableStates", v)}
              placeholder="All of India"
            />
            <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
              <TextInput label="Courier" isOptional value={s.courierName} onChange={(v) => set("courierName", v)} width="100%" />
              <TextInput label="Delivery time" isOptional placeholder="3–5 working days" value={s.deliveryEstimate} onChange={(v) => set("deliveryEstimate", v)} width="100%" />
            </Grid>
          </Card>

          <Card title="Payments">
            <StatusDot
              state={rzp === "live" ? "ok" : rzp === "test" ? "warn" : "off"}
              label="Online payment (Razorpay)"
              hint={
                rzp === "live"
                  ? "Live mode: customers are charged for real."
                  : rzp === "test"
                  ? "Test mode: payments are simulated, no real money moves. Live keys are added when Razorpay approves the account."
                  : rzp === "unset"
                  ? "Not set up yet. Only cash on delivery works until the Razorpay keys are added on the server."
                  : "Checking..."
              }
            />
            <Switch
              label="Cash on delivery"
              description={s.codEnabled ? "Customers can choose COD at checkout" : "Off: online payment only"}
              value={s.codEnabled}
              onChange={(v) => set("codEnabled", v)}
            />
            {s.codEnabled && (
              <Grid columns={{ minWidth: 180, repeat: "fill" }} gap={3}>
                <TextInput label="COD fee (₹)" isOptional inputMode="decimal" value={s.codFee} onChange={(v) => set("codFee", digits(v))} status={err("codFee")} width="100%" />
                <TextInput label="COD up to order value (₹)" isOptional description="Empty = no limit" inputMode="decimal" value={s.codMaxOrderValue} onChange={(v) => set("codMaxOrderValue", digits(v))} status={err("codMaxOrderValue")} width="100%" />
              </Grid>
            )}
            <Selector
              label="Do your prices include GST?"
              value={s.pricesIncludeGst}
              onChange={(v) => set("pricesIncludeGst", (v || "unset") as S["pricesIncludeGst"])}
              options={[
                { value: "unset", label: "Not confirmed (no GST line shown)" },
                { value: "yes", label: "Yes, prices include GST" },
                { value: "no", label: "No" },
              ]}
            />
          </Card>

          <EmailCard s={s} set={set} portStatus={err("smtpPort")} />

          <PasswordCard />

          <div className="fixed inset-x-0 bottom-16 z-20 border-t border-border bg-surface px-4 py-3 shadow-med md:sticky md:bottom-0 md:rounded-container md:border">
            <HStack gap={2} hAlign="between" vAlign="center" className="mx-auto max-w-6xl">
              <Text type="supporting" color="secondary">{dirty ? "Unsaved changes" : "All changes saved"}</Text>
              <Button label="Save settings" variant="primary" icon={<Icon icon={Save} />} isLoading={saving} isDisabled={!dirty} onClick={save} />
            </HStack>
          </div>
        </VStack>
      )}
    </AdminShell>
  );
}

function EmailCard({ s, set, portStatus }: { s: S; set: <K extends keyof S>(k: K, v: S[K]) => void; portStatus?: { type: "error"; message: string } }) {
  const { call, say } = useApi();
  const [to, setTo] = useState(s.storeEmail);
  const [busy, setBusy] = useState(false);
  const test = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      say("err", "Enter an email address to send the test to.");
      return;
    }
    setBusy(true);
    const r = await call("/api/settings/test-email", { body: { email: to } });
    setBusy(false);
    if (r) say("ok", r.message || "Test email sent");
  };
  return (
    <Card title="Order emails (SMTP)">
      <Text type="supporting" color="secondary">Used for order confirmations. Save first, then send a test.</Text>
      <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
        <TextInput label="SMTP server" placeholder="smtp.gmail.com" value={s.smtpHost} onChange={(v) => set("smtpHost", v)} width="100%" />
        <TextInput label="Port" inputMode="numeric" value={s.smtpPort} onChange={(v) => set("smtpPort", v.replace(/\D/g, ""))} status={portStatus} width="100%" />
        <TextInput label="Username" value={s.smtpUser} onChange={(v) => set("smtpUser", v)} autoComplete="off" width="100%" />
        <TextInput
          label="Password / app password"
          type="password"
          placeholder={s.smtpPassSet ? "Saved (leave empty to keep)" : ""}
          value={s.smtpPass}
          onChange={(v) => set("smtpPass", v)}
          autoComplete="new-password"
          width="100%"
        />
        <TextInput label="Sender name" value={s.senderName} onChange={(v) => set("senderName", v)} width="100%" />
      </Grid>
      <HStack gap={2} vAlign="end" wrap="wrap">
        <TextInput label="Send test to" type="email" value={to} onChange={setTo} width={260} />
        <Button label="Send test" icon={<Icon icon={Send} />} isLoading={busy} onClick={test} />
      </HStack>
    </Card>
  );
}

function PasswordCard() {
  const { user, refresh } = useAdminAuth();
  const { call, say } = useApi();
  const [email, setEmail] = useState(user?.email || "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // only the store owner can change the owner login (a Super Admin team member would get a 403)
  const isOwner = !!user?.isOwner;

  const submit = async () => {
    setErr("");
    if (!current) return setErr("Enter your current password.");
    if (next && next.length < 10) return setErr("New password must be at least 10 characters.");
    if (next && next.length > 200) return setErr("New password must be at most 200 characters.");
    if (next && !next.trim()) return setErr("The new password cannot be only spaces.");
    if (next !== confirm) return setErr("The new passwords do not match.");
    setBusy(true);
    const r = await call("/api/admin/auth", { body: { email, currentPassword: current, newPassword: next || undefined, confirmPassword: confirm || undefined } });
    setBusy(false);
    if (r) {
      say("ok", r.message || "Login updated");
      setCurrent("");
      setNext("");
      setConfirm("");
      refresh();
    }
  };

  return (
    <Card title="Your login">
      {!isOwner ? (
        <Text color="secondary">Only the store owner can change the owner login. Team members ask the owner to reset their password in Team &amp; audit.</Text>
      ) : (
        <>
          {err && <Banner status="error" title={err} collapsible={false} />}
          <Grid columns={{ minWidth: 220, repeat: "fill" }} gap={3}>
            <TextInput label="Login email" type="email" value={email} onChange={setEmail} autoComplete="username" width="100%" />
            <TextInput label="Current password" type="password" value={current} onChange={setCurrent} autoComplete="current-password" width="100%" />
            <TextInput label="New password" isOptional description="At least 10 characters" type="password" value={next} onChange={setNext} autoComplete="new-password" width="100%" />
            <TextInput label="Repeat new password" isOptional type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" width="100%" />
          </Grid>
          <HStack>
            <Button label="Update login" isLoading={busy} onClick={submit} />
          </HStack>
        </>
      )}
    </Card>
  );
}
