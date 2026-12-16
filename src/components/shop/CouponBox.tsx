"use client";

import React, { useState } from "react";
import { Tag, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Text } from "@astryxdesign/core/Text";
import type { CartItem } from "@/types";
import { toLinePayload, validateCoupon } from "./shop-api";

export interface CouponBoxProps {
  cart: CartItem[];
  applied: string;
  onChange: (code: string) => void;
  /** Discount from the server quote (₹) for the applied code. */
  discount?: number;
  contact?: { phone?: string; email?: string };
}

/** Coupon entry: validates against POST /api/coupons; the discount itself always comes from the server quote. */
export function CouponBox({ cart, applied, onChange, discount, contact }: CouponBoxProps) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async () => {
    const c = code.trim().toUpperCase();
    if (!c) {
      setError("Enter a coupon code.");
      return;
    }
    setBusy(true);
    setError("");
    const r = await validateCoupon(c, toLinePayload(cart), contact);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onChange(r.coupon?.code || c);
    setCode("");
  };

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-element border border-success/40 bg-success-muted px-3 py-2" role="status">
        <span className="flex min-w-0 items-center gap-2">
          <Tag size={16} aria-hidden className="shrink-0 text-success-text" />
          <Text size="sm" weight="semibold">{`${applied} applied`}</Text>
          {discount ? <Text size="sm" color="secondary">{`(−₹${discount.toLocaleString("en-IN")})`}</Text> : null}
        </span>
        <Button size="sm" variant="ghost" label="Remove" icon={<X size={14} />} onClick={() => onChange("")} />
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <TextInput
          label="Coupon code"
          isLabelHidden
          placeholder="Coupon code"
          value={code}
          onChange={(v) => {
            setCode(v);
            if (error) setError("");
          }}
          onEnter={apply}
          autoCapitalize="characters"
          startIcon={<Tag size={16} />}
          status={error ? { type: "error", message: error } : undefined}
          width="100%"
        />
      </div>
      <Button label="Apply" variant="secondary" isLoading={busy} onClick={apply} />
    </div>
  );
}
