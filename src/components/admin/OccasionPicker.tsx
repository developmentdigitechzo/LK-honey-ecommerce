"use client";

import React, { useEffect, useState } from "react";
import { CalendarHeart, Check } from "lucide-react";

interface OccasionOption {
  id: string;
  title: string;
  productIds?: string[];
}

/**
 * "Shop by Occasion" tick boxes on the admin product form.
 * Shows one box per occasion card; a ticked product appears on that card's /occasion/<id> page.
 * The parent saves the choice with saveProductOccasions() after the product itself is saved.
 */
export function OccasionPicker({
  productId,
  value,
  onChange,
}: {
  productId?: string;
  value: string[];
  /** `byUser` is true for a tick/untick, false when the saved choice is loaded. Save only after a tick. */
  onChange: (ids: string[], byUser: boolean) => void;
}) {
  const [options, setOptions] = useState<OccasionOption[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/everyday-needs?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive || !d?.success) return;
        const items: OccasionOption[] = d.data?.items || [];
        setOptions(items);
        if (productId) onChange(items.filter((i) => (i.productIds || []).includes(productId)).map((i) => i.id), false);
      })
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
    // Load once per product; onChange is the parent's state setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id], true);

  return (
    <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#7b2d8e] border border-purple-200 flex items-center justify-center shrink-0 mt-0.5">
          <CalendarHeart className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-stone-900">Shop by Occasion</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Tick the occasions this product belongs to. It will show on those cards on the Categories page.
          </p>
        </div>
      </div>

      {!loaded ? (
        <p className="text-xs text-stone-400">Loading occasions…</p>
      ) : options.length === 0 ? (
        <p className="text-xs text-stone-400">No occasion cards found. Add them in Admin → Everyday Needs.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {options.map((o) => {
            const on = value.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => toggle(o.id)}
                aria-pressed={on}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition ${
                  on ? "bg-[#7b2d8e]/10 border-[#7b2d8e] text-[#4a1a57]" : "bg-white border-stone-200 text-stone-600 hover:border-stone-400"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    on ? "bg-[#7b2d8e] border-[#7b2d8e] text-white" : "border-stone-300"
                  }`}
                >
                  {on && <Check className="w-3.5 h-3.5" />}
                </span>
                {o.title}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Saves which occasion cards show a product. Throws when the server refuses. */
export async function saveProductOccasions(productId: string, occasionIds: string[]): Promise<void> {
  const res = await fetch("/api/everyday-needs", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, occasionIds }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) throw new Error(data?.error || "Product saved, but its occasions could not be saved.");
}
