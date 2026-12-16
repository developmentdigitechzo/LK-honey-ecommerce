"use client";

import React, { useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Text } from "@astryxdesign/core/Text";
import { BRAND } from "@/config/brand";
import { isEmail, isIndianMobile, phoneDigits } from "./shop-api";

export interface NotifyMeProps {
  slug: string;
  name: string;
  productId?: string;
  /** Pack size the shopper is waiting for, e.g. "350 g". */
  variantSize?: string;
}

/** "Notify me" restock / launch alert via WhatsApp or email (POST /api/notify-me). Consent is unticked by default. */
export const NotifyMe: React.FC<NotifyMeProps> = ({ slug, name, productId, variantSize }) => {
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    const value = contact.trim();
    const email = value.includes("@");
    if (email ? !isEmail(value) : !isIndianMobile(value)) {
      setError("Enter a 10-digit mobile number or an email address.");
      return;
    }
    if (!consent) {
      setError("Please tick the box so we can message you.");
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/notify-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId || slug,
          productSlug: slug,
          productName: name,
          variantSize,
          ...(email ? { email: value.toLowerCase(), method: "email" } : { phone: phoneDigits(value), method: "whatsapp" }),
          consent: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "Could not save your request. Please try again.");
      setState("done");
    } catch (e: any) {
      setError(e?.message || "Could not save your request. Please try again.");
      setState("idle");
    }
  };

  if (state === "done") {
    return (
      <section id="notify" className="flex items-start gap-3 rounded-container border border-border bg-surface p-4" aria-live="polite">
        <CheckCircle2 className="mt-0.5 shrink-0 text-success" size={20} aria-hidden />
        <Text>{`Done. We'll let you know when ${name}${variantSize ? ` (${variantSize})` : ""} is available.`}</Text>
      </section>
    );
  }

  return (
    <section id="notify" className="flex flex-col gap-3 rounded-container border border-border bg-surface p-4" aria-label={`Notify me about ${name}`}>
      <span className="flex items-center gap-2">
        <BellRing size={18} className="text-honey-deep" aria-hidden />
        <Text weight="semibold">Notify me</Text>
      </span>
      <TextInput
        label="Mobile number or email"
        value={contact}
        onChange={(v) => setContact(v)}
        placeholder="98765 43210 or you@example.com"
        inputMode="email"
        onEnter={submit}
        status={error ? { type: "error", message: error } : undefined}
        width="100%"
      />
      <CheckboxInput
        label={`Message me about this product from ${BRAND.name}`}
        value={consent}
        onChange={(c) => setConsent(c)}
      />
      <Button label="Notify me" variant="secondary" icon={<BellRing size={16} />} isLoading={state === "sending"} onClick={submit} />
    </section>
  );
};

export default NotifyMe;
