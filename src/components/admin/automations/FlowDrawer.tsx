"use client";

import React, { useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer, useApi } from "@/components/admin/ui";
import { normPack, refillDaysFor } from "@/lib/retention-refill";
import { API, delayMinutes, humanKey, splitDelay, type DelayUnit, type Flow, type Overview } from "./shared";

const digits = (v: string) => v.replace(/\D/g, "");

/** The edit drawer for one flow. Everything is plain words: when, where, which message, limits. */
export function FlowDrawer({
  flow,
  data,
  onClose,
  onSaved,
  onEditTemplate,
}: {
  flow: Flow;
  data: Overview;
  onClose: () => void;
  onSaved: () => void;
  onEditTemplate: (key: string, channel: "whatsapp" | "email") => void;
}) {
  const { call, say } = useApi();
  const initialDelay = splitDelay(flow.delayMinutes);
  const [name, setName] = useState(flow.name);
  const [enabled, setEnabled] = useState(flow.enabled);
  const [wa, setWa] = useState((flow.channels || ["whatsapp"]).includes("whatsapp"));
  const [mail, setMail] = useState((flow.channels || []).includes("email"));
  const [delayValue, setDelayValue] = useState(initialDelay.value);
  const [delayUnit, setDelayUnit] = useState<DelayUnit>(initialDelay.unit);
  const [templateKey, setTemplateKey] = useState(flow.templateKey);
  const [coupon, setCoupon] = useState(flow.coupon || "");
  const [stopIfOrdered, setStopIfOrdered] = useState(flow.stopIfOrderedSince);
  const [quiet, setQuiet] = useState(flow.quietHours ?? flow.kind !== "transactional");
  const [capMax, setCapMax] = useState(String(flow.capMax ?? 0));
  const [capDays, setCapDays] = useState(String(flow.capDays ?? 1));
  const [refillDefault, setRefillDefault] = useState(String(flow.refill?.defaultDays ?? data.refillDefaults.defaultDays));
  const [packDays, setPackDays] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(flow.refill?.packDays || {}).map(([k, v]) => [k, String(v)])));
  const [productDays, setProductDays] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(flow.refill?.productDays || {}).map(([k, v]) => [k, String(v)])));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const trigger = data.triggers.find((t) => t.key === flow.trigger);
  const waTemplates = data.templates.filter((t) => t.channel === "whatsapp" && t.language === "en");
  const tpl = waTemplates.find((t) => t.key === templateKey);
  const hasEmailTemplate = data.templates.some((t) => t.channel === "email" && t.key === templateKey && t.language === "en" && t.body.trim());
  const usesCoupon = !!tpl && /\{\{\s*(coupon_code|coupon)\s*\}\}/.test(tpl.body);
  const couponTwin = waTemplates.find((t) => t.key === `${templateKey}_coupon`);
  const plainTwin = templateKey.endsWith("_coupon") ? waTemplates.find((t) => t.key === templateKey.replace(/_coupon$/, "")) : undefined;

  const packSizes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of data.packs) if (!seen.has(normPack(p.size))) seen.set(normPack(p.size), p.size);
    for (const k of Object.keys(flow.refill?.packDays || {})) if (!seen.has(k)) seen.set(k, k);
    return Array.from(seen.entries());
  }, [data.packs, flow.refill]);

  const cfgForPlaceholder = useMemo(() => ({
    defaultDays: Number(refillDefault) || data.refillDefaults.defaultDays,
    packDays: Object.fromEntries(Object.entries(packDays).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)])),
    productDays: {},
  }), [refillDefault, packDays, data.refillDefaults]);

  const save = async () => {
    const days = Number(delayValue);
    if (!name.trim()) return setFormError("Give the flow a name.");
    if (!wa && !mail) return setFormError("Choose WhatsApp, email or both.");
    if (!flow.refill && (delayValue === "" || !(days >= 0))) return setFormError("Enter how long to wait.");
    if (mail && !hasEmailTemplate) return setFormError("There is no email version of this message yet. Write it in Messages, or turn email off.");
    setFormError("");
    const flowPayload: Record<string, unknown> = {
      id: flow.id,
      name: name.trim(),
      enabled,
      channels: [wa ? "whatsapp" : null, mail ? "email" : null].filter(Boolean),
      templateKey,
      coupon: coupon || "",
      stopIfOrderedSince: stopIfOrdered,
      quietHours: quiet,
      capMax: flow.kind === "transactional" ? Number(capMax) || 0 : Math.max(1, Number(capMax) || 1),
      capDays: Math.max(1, Number(capDays) || 1),
    };
    if (!flow.refill) flowPayload.delayMinutes = delayMinutes(delayValue, delayUnit);
    else {
      const num = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
      flowPayload.refill = { defaultDays: Number(refillDefault) || data.refillDefaults.defaultDays, packDays: num(packDays), productDays: num(productDays) };
    }
    setSaving(true);
    const r = await call(API, { body: { action: "save_flow", flow: flowPayload } });
    setSaving(false);
    if (!r?.flow) return;
    say("ok", `${r.flow.name} saved`);
    onSaved();
  };

  const channelOptions = (
    <VStack gap={2}>
      <Text type="label">Send it by</Text>
      <HStack gap={4} wrap="wrap">
        <CheckboxInput label="WhatsApp" value={wa} onChange={setWa} />
        <CheckboxInput label="Email" value={mail} onChange={setMail} />
      </HStack>
      {mail && !hasEmailTemplate ? <Banner status="warning" title="No email version of this message yet" collapsible={false} /> : null}
    </VStack>
  );

  return (
    <Drawer title={`Edit: ${flow.name}`} subtitle={trigger ? `Starts when: ${trigger.label}` : undefined} onClose={onClose}>
      {formError && <Banner status="error" title={formError} collapsible={false} />}
      <Switch label={enabled ? "This flow is on" : "This flow is off"} description="Off flows never send. Messages already waiting are cancelled when they come due." value={enabled} onChange={setEnabled} />
      <TextInput label="Name" value={name} onChange={setName} width="100%" />

      <Divider />
      <Heading level={3} className="text-sm">When</Heading>
      {flow.refill ? (
        <Text type="supporting" color="secondary">Sent this many days after delivery, set per pack below.</Text>
      ) : (
        <Grid columns={{ minWidth: 140, repeat: "fill" }} gap={3}>
          <TextInput label="Wait" inputMode="numeric" value={delayValue} onChange={(v) => setDelayValue(digits(v))} description={delayValue === "0" ? "0 = right away" : undefined} width="100%" />
          <Selector
            label="Unit"
            value={delayUnit}
            onChange={(v) => setDelayUnit((v || "hours") as DelayUnit)}
            options={[{ value: "minutes", label: "Minutes" }, { value: "hours", label: "Hours" }, { value: "days", label: "Days" }]}
            width="100%"
          />
        </Grid>
      )}
      <Switch label="Stop if they ordered since" description="Cancels the message when the customer places a new order before it is due." value={stopIfOrdered} onChange={setStopIfOrdered} />

      <Divider />
      <Heading level={3} className="text-sm">Message</Heading>
      {channelOptions}
      <Selector
        label="Message"
        value={templateKey}
        onChange={(v) => v && setTemplateKey(v)}
        options={waTemplates.map((t) => ({ value: t.key, label: humanKey(t.key) }))}
        hasSearch
        width="100%"
      />
      <HStack gap={2} wrap="wrap">
        <Button label="Edit the WhatsApp text" size="sm" onClick={() => onEditTemplate(templateKey, "whatsapp")} />
        {mail ? <Button label="Edit the email text" size="sm" onClick={() => onEditTemplate(templateKey, "email")} /> : null}
      </HStack>

      {flow.kind !== "transactional" && (
        <>
          <Selector
            label="Coupon"
            isOptional
            description="Only your own active coupons are listed. Make new ones in Coupons; nothing is created here."
            value={coupon || "none"}
            onChange={(v) => setCoupon(!v || v === "none" ? "" : v)}
            options={[{ value: "none", label: "No coupon" }, ...data.coupons.map((c) => ({ value: c.code, label: `${c.code} · ${c.label}` }))]}
            width="100%"
          />
          {coupon && !usesCoupon && couponTwin ? (
            <Banner status="info" title="This message does not mention the code" collapsible={false} endContent={<Button label="Use the coupon message" size="sm" onClick={() => setTemplateKey(couponTwin.key)} />} />
          ) : null}
          {coupon && !usesCoupon && !couponTwin ? <Banner status="info" title="Add {{coupon_code}} to the message so customers see the code" collapsible={false} /> : null}
          {!coupon && usesCoupon ? (
            <Banner status="warning" title="This message needs a coupon" description="Without one it will not be sent." collapsible={false} endContent={plainTwin ? <Button label="Use the plain message" size="sm" onClick={() => setTemplateKey(plainTwin.key)} /> : undefined} />
          ) : null}
        </>
      )}

      <Divider />
      <Heading level={3} className="text-sm">Limits</Heading>
      {flow.kind === "transactional" ? (
        <Switch label="Quiet hours" description="Hold messages from 9 pm to 9 am (India time) and send them at 9:30 am." value={quiet} onChange={setQuiet} />
      ) : (
        <Text type="supporting" color="secondary">Promotional messages are always held from 9 pm to 9 am (India time), and each customer gets at most 2 a week across all flows. These protections cannot be turned off.</Text>
      )}
      <Grid columns={{ minWidth: 140, repeat: "fill" }} gap={3}>
        <TextInput label="Max messages per customer" description={flow.kind === "transactional" ? "0 = no limit" : "At least 1"} inputMode="numeric" value={capMax} onChange={(v) => setCapMax(digits(v))} width="100%" />
        <TextInput label="In how many days" inputMode="numeric" value={capDays} onChange={(v) => setCapDays(digits(v))} width="100%" />
      </Grid>

      {flow.refill ? (
        <>
          <Divider />
          <Heading level={3} className="text-sm">How long does a pack typically last?</Heading>
          <Text type="supporting" color="secondary">Only used to time the reminder. It is not shown to customers as advice.</Text>
          <TextInput label="Any other pack (days)" inputMode="numeric" value={refillDefault} onChange={(v) => setRefillDefault(digits(v))} width="100%" />
          <Grid columns={{ minWidth: 140, repeat: "fill" }} gap={3}>
            {packSizes.map(([key, label]) => (
              <TextInput key={key} label={`${label} (days)`} inputMode="numeric" value={packDays[key] ?? ""} placeholder={String(refillDaysFor(cfgForPlaceholder, { weight: label }))} onChange={(v) => setPackDays((m) => ({ ...m, [key]: digits(v) }))} width="100%" />
            ))}
          </Grid>
          {data.packs.length > 0 && (
            <VStack gap={2}>
              <Text type="label">Different for one product (optional)</Text>
              <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
                {data.packs.map((p) => {
                  const key = `${p.productId}|${normPack(p.size)}`;
                  return (
                    <TextInput key={key} label={`${p.product} · ${p.size} (days)`} inputMode="numeric" value={productDays[key] ?? ""} placeholder={String(refillDaysFor(cfgForPlaceholder, { id: p.productId, weight: p.size }))} onChange={(v) => setProductDays((m) => ({ ...m, [key]: digits(v) }))} width="100%" />
                  );
                })}
              </Grid>
            </VStack>
          )}
        </>
      ) : null}

      <Button label="Save flow" variant="primary" width="100%" isLoading={saving} onClick={save} />
    </Drawer>
  );
}
