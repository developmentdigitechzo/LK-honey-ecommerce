"use client";

import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { TextArea } from "@astryxdesign/core/TextArea";

const REASONS = [
  "Found a better deal elsewhere",
  "Technical issues with the website",
  "I changed my mind",
  "Have issues with coupons",
  "Delivery charges or time",
  "I need to add or change items in my cart",
  "Others",
];

interface ExitIntentModalProps {
  open: boolean;
  /** User chose to stay and finish the order. */
  onStay: () => void;
  /** User is leaving; reasons may be empty when they skip. */
  onExit: (reasons: string[], other: string) => void;
}

/** Checkout exit confirmation + optional "why are you leaving" feedback (props unchanged). */
export function ExitIntentModal({ open, onStay, onExit }: ExitIntentModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [other, setOther] = useState("");

  useEffect(() => {
    if (open) {
      setStep(1);
      setSelected([]);
      setOther("");
    }
  }, [open]);

  const toggle = (reason: string, checked: boolean) =>
    setSelected((prev) => (checked ? [...prev.filter((r) => r !== reason), reason] : prev.filter((r) => r !== reason)));
  const hasAnswer = selected.length > 0 || other.trim().length > 0;

  return (
    <Dialog isOpen={open} onOpenChange={(o) => !o && onStay()} width={440} padding={6}>
      {step === 1 ? (
        <>
          <DialogHeader
            title="Leave checkout?"
            subtitle="Your cart is saved. You're one step away from your honey."
            onOpenChange={(o) => !o && onStay()}
            startContent={
              <span aria-hidden="true" className="inline-flex size-10 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
                <ShoppingBag className="size-5" />
              </span>
            }
          />
          <div className="mt-5 flex flex-col gap-3">
            <Button label="Continue checkout" variant="primary" size="lg" width="100%" onClick={onStay} />
            <Button label="Yes, leave checkout" variant="secondary" size="lg" width="100%" onClick={() => setStep(2)} />
          </div>
        </>
      ) : (
        <>
          <DialogHeader title="Sorry to see you go" subtitle="What stopped you from completing your order?" onOpenChange={(o) => !o && onStay()} />
          <div className="mt-4 flex flex-col gap-3">
            {REASONS.map((reason) => (
              <CheckboxInput key={reason} label={reason} value={selected.includes(reason)} onChange={(c: boolean) => toggle(reason, c)} />
            ))}
            {selected.includes("Others") && (
              <TextArea label="Tell us more" isLabelHidden placeholder="Tell us more (optional)" value={other} onChange={(v) => setOther(v.slice(0, 300))} rows={3} width="100%" />
            )}
            <Button label={hasAnswer ? "Submit and leave" : "Skip and leave"} variant="primary" size="lg" width="100%" onClick={() => onExit(selected, other.trim())} />
          </div>
        </>
      )}
    </Dialog>
  );
}
