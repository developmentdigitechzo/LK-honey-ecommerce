"use client";

import React, { useEffect, useState } from "react";
import { Tag, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Text } from "@astryxdesign/core/Text";
import type { CartItem } from "@/types";
import { useCartState } from "@/context/CartContext";
import { formatINR } from "@/components/brand/PriceTag";
import { fetchSiteCoupons, toLinePayload, validateCoupon, type SiteCoupon } from "./shop-api";

const couponOffer = (c: SiteCoupon) =>
  c.discountType === "percentage"
    ? `${c.discountValue}% off${c.maxDiscount ? `, up to ${formatINR(c.maxDiscount)}` : ""}`
    : `${formatINR(c.discountValue)} off`;

/**
 * Coupons the shop chose to show on the site (showOnSite). One tap applies a code that fits this cart;
 * a code with a minimum order says exactly how much more is needed. Nothing is shown when there are none.
 */
function SiteCoupons({ cart, contact, onApply }: { cart: CartItem[]; contact?: { phone?: string; email?: string }; onApply: (code: string) => void }) {
  const { subtotal } = useCartState();
  const [list, setList] = useState<SiteCoupon[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetchSiteCoupons().then((c) => alive && setList(c));
    return () => {
      alive = false;
    };
  }, []);
  if (!list.length) return null;

  const use = async (code: string) => {
    setBusy(code);
    setError("");
    const r = await validateCoupon(code, toLinePayload(cart), contact);
    setBusy("");
    if (!r.ok) return setError(r.error);
    onApply(r.coupon?.code || code);
  };

  return (
    <div className="flex flex-col gap-2" data-testid="site-coupons">
      <Text size="sm" weight="semibold" color="secondary">
        Offers for you
      </Text>
      <ul className="flex flex-col gap-2">
        {list.map((c) => {
          const short = c.minOrderValue && subtotal < c.minOrderValue ? c.minOrderValue - subtotal : 0;
          return (
            <li key={c.code} className="flex items-center justify-between gap-3 rounded-element border border-dashed border-champagne bg-honey-tint px-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-bold tracking-wide text-ink">{c.code}</span>
                <span className="text-sm text-secondary">
                  {short > 0 ? `${couponOffer(c)}. Add ${formatINR(short)} more to use it.` : c.description || couponOffer(c)}
                </span>
              </span>
              <Button
                size="sm"
                variant="secondary"
                label={`Apply ${c.code}`}
                isDisabled={short > 0}
                isLoading={busy === c.code}
                onClick={() => use(c.code)}
              >
                Apply
              </Button>
            </li>
          );
        })}
      </ul>
      {error && (
        <Text size="sm" color="primary" role="alert">
          {error}
        </Text>
      )}
    </div>
  );
}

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
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
          <Tag size={16} aria-hidden className="shrink-0 text-success-text" />
          <span className="min-w-0 [overflow-wrap:anywhere]"><Text size="sm" weight="semibold">{`${applied} applied`}</Text></span>
          {discount ? <span className="shrink-0"><Text size="sm" color="secondary">{`(−₹${discount.toLocaleString("en-IN")})`}</Text></span> : null}
        </span>
        <span className="shrink-0"><Button size="sm" variant="ghost" label="Remove" icon={<X size={14} />} onClick={() => onChange("")} /></span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 [overflow-wrap:anywhere]">
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <TextInput
          label="Coupon code"
          isLabelHidden
          placeholder="Coupon code"
          value={code}
          onChange={(v) => {
            setCode(v.slice(0, 40));
            if (error) setError("");
          }}
          onEnter={apply}
          autoCapitalize="characters"
          startIcon={<Tag size={16} />}
          status={error ? { type: "error", message: error.length > 120 ? `${error.slice(0, 120)}…` : error } : undefined}
          width="100%"
        />
      </div>
      <Button label="Apply" variant="secondary" isLoading={busy} onClick={apply} />
    </div>
    <SiteCoupons cart={cart} contact={contact} onApply={onChange} />
    </div>
  );
}
