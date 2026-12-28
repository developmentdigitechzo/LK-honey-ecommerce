"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Spinner } from "@astryxdesign/core/Spinner";
import type { Product } from "@/types";
import { useCartActions, type AddManyResult } from "@/context/CartContext";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { fetchReorderLines, isEmail, isIndianMobile, loadCatalogOnce, saveReorderContext, takeReorderContext, type ReorderLine } from "./shop-api";

/** "Buy again": sends the shopper to /cart?reorder=<id>, where the lines are re-priced and added. */
export function ReorderButton({
  orderId,
  contact,
  variant = "honey",
  size = "md",
  label = "Buy again",
}: {
  orderId: string;
  /** Phone or email already known on this page (typed to track the order). Kept out of the URL. */
  contact?: string;
  variant?: "honey" | "secondary" | "primary" | "ghost";
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const router = useRouter();
  return (
    <Button
      label={label}
      variant={variant}
      size={size}
      icon={<RotateCcw size={16} />}
      onClick={() => {
        if (contact) saveReorderContext(orderId, contact);
        router.push(`/cart?reorder=${encodeURIComponent(orderId)}`);
      }}
    />
  );
}

type State =
  | { kind: "idle" }
  | { kind: "loading"; orderId: string }
  | { kind: "verify"; orderId: string; error?: string; busy?: boolean }
  | { kind: "error"; orderId: string; message: string }
  | { kind: "done"; orderId: string; result: AddManyResult };

/**
 * Handles /cart?reorder=<orderId> (the link in "buy again" messages and the Buy again buttons):
 * loads the earlier order's pack lines (owner session, or order id + phone/email), then adds every line that can still
 * be bought at TODAY's price and says plainly what could not be added and why. The order id is removed from the URL
 * first, so a refresh never adds the lines twice.
 */
export function ReorderPanel() {
  const sp = useSearchParams();
  const router = useRouter();
  const { addMany } = useCartActions();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [contact, setContact] = useState("");
  const started = useRef<string>("");

  const run = async (orderId: string, contactValue?: string) => {
    setState({ kind: "loading", orderId });
    const [r, catalogue] = await Promise.all([fetchReorderLines(orderId, contactValue), loadCatalogOnce().catch(() => [])]);
    if (!r.ok) {
      if (r.status === 404) return setState({ kind: "verify", orderId, error: contactValue ? r.error : undefined });
      if (r.status === 429) return setState({ kind: "error", orderId, message: r.error });
      return setState({ kind: "error", orderId, message: r.error });
    }
    if (!catalogue.length) return setState({ kind: "error", orderId, message: "Could not load our products. Check your connection and try again." });
    const byId = new Map<string, Product>(catalogue.map((p) => [p.id, p]));
    const lines: { product: Product; size: string; quantity: number }[] = [];
    const missing: AddManyResult["skipped"] = [];
    for (const l of r.lines as ReorderLine[]) {
      const product = byId.get(l.id);
      if (!product) missing.push({ name: l.name, size: l.weight || "", reason: "no longer sold" });
      else lines.push({ product, size: l.weight || product.weight || "", quantity: l.quantity });
    }
    const result = addMany(lines);
    result.skipped.unshift(...missing);
    setState({ kind: "done", orderId, result });
  };

  useEffect(() => {
    const id = (sp.get("reorder") || "").trim().toUpperCase();
    if (!id || started.current === id) return;
    started.current = id;
    router.replace("/cart", { scroll: false }); // a refresh must not add the lines again
    run(id, takeReorderContext(id) || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]);

  if (state.kind === "idle") return null;

  if (state.kind === "loading") {
    return (
      <div role="status" className="mb-5 flex items-center gap-3 rounded-container border border-border bg-honey-tint p-4" data-testid="reorder-loading">
        <Spinner size="sm" />
        <Text>Adding your earlier order…</Text>
      </div>
    );
  }

  if (state.kind === "verify") {
    const c = contact.trim();
    const valid = c.includes("@") ? isEmail(c) : isIndianMobile(c);
    return (
      <form
        className="mb-5 flex flex-col gap-3 rounded-container border border-border bg-surface p-4"
        noValidate
        data-testid="reorder-verify"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return setState({ kind: "verify", orderId: state.orderId, error: "Enter the 10-digit mobile number or email used on the order." });
          run(state.orderId, c);
        }}
      >
        <Text weight="semibold">{`Buy again from order ${state.orderId}`}</Text>
        <Text size="sm" color="secondary">
          To keep orders private, confirm the mobile number or email used at checkout. If you placed it while signed in, sign in and this works automatically.
        </Text>
        <TextInput
          label="Mobile number or email"
          value={contact}
          onChange={setContact}
          inputMode="text"
          autoComplete="username"
          status={state.error ? { type: "error", message: state.error } : undefined}
          width="100%"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" label="Add to cart" variant="honey" icon={<RotateCcw size={16} />} />
          <Button label="Cancel" variant="ghost" onClick={() => setState({ kind: "idle" })} />
        </div>
      </form>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="mb-5 flex flex-col gap-3" role="alert">
        <Banner status="error" title="Could not add your earlier order" description={state.message} collapsible={false} />
        <div className="flex flex-wrap gap-2">
          <Button label="Try again" variant="secondary" onClick={() => run(state.orderId)} />
          <Button label="Dismiss" variant="ghost" onClick={() => setState({ kind: "idle" })} />
        </div>
      </div>
    );
  }

  const { added, skipped } = state.result;
  return (
    <section aria-label="Buy again result" className="mb-5 flex flex-col gap-3 rounded-container border border-border bg-honey-tint p-4" data-testid="reorder-done">
      <div className="flex items-start gap-3">
        <CheckCircle2 size={22} aria-hidden className="mt-0.5 shrink-0 text-honey-deep" />
        <div className="flex min-w-0 flex-col gap-1">
          <Text weight="semibold">
            {added.length
              ? `${added.length} item${added.length === 1 ? "" : "s"} from order ${state.orderId} added`
              : `Nothing from order ${state.orderId} could be added`}
          </Text>
          <Text size="sm" color="secondary">
            Prices are today&apos;s prices, which may differ from your earlier order.
          </Text>
        </div>
      </div>
      {added.some((a) => a.quantity < a.wanted) && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {added
            .filter((a) => a.quantity < a.wanted)
            .map((a) => (
              <li key={`${a.name}-${a.size}`}>
                <Text size="sm">{`${a.name} ${a.size}: you had ${a.wanted}, we could add ${a.quantity}.`}</Text>
              </li>
            ))}
        </ul>
      )}
      {skipped.length > 0 && (
        <div className="flex flex-col gap-1" data-testid="reorder-skipped">
          <Text size="sm" weight="semibold">
            Could not add
          </Text>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {skipped.map((s, i) => (
              <li key={`${s.name}-${s.size}-${i}`}>
                <Text size="sm">{`${s.name}${s.size ? ` ${s.size}` : ""}: ${s.reason}.`}</Text>
              </li>
            ))}
          </ul>
          <WhatsAppButton
            message={`Hi, I tried to buy again from order ${state.orderId} but some items could not be added. Could you help?`}
            label="Ask us on WhatsApp"
            variant="ghost"
            size="sm"
          />
        </div>
      )}
      <div>
        <Button label="Dismiss" variant="ghost" size="sm" onClick={() => setState({ kind: "idle" })} />
      </div>
    </section>
  );
}
