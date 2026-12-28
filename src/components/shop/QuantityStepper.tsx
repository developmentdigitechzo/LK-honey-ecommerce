"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";

export interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max: number;
  /** Shown in accessible labels, e.g. "Eucalyptus Honey 500 g". */
  itemLabel: string;
  size?: "sm" | "md";
  /** At the minimum, the minus button becomes "Remove" and calls this. */
  onRemove?: () => void;
  isDisabled?: boolean;
}

/** −  n  + stepper with stock/limit aware bounds and a polite live value. */
export function QuantityStepper({ value, onChange, min = 1, max, itemLabel, size = "md", onRemove, isDisabled }: QuantityStepperProps) {
  const atMin = value <= min;
  const atMax = value >= max;
  const showRemove = atMin && !!onRemove;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-0.5" role="group" aria-label={`Quantity for ${itemLabel}`}>
      <IconButton
        size={size}
        className="min-h-12 min-w-12"
        variant="ghost"
        label={showRemove ? `Remove ${itemLabel}` : `Decrease quantity of ${itemLabel}`}
        icon={showRemove ? <Trash2 size={16} /> : <Minus size={16} />}
        isDisabled={isDisabled || (atMin && !onRemove)}
        onClick={() => (showRemove ? onRemove!() : onChange(Math.max(min, value - 1)))}
      />
      <span className="min-w-8 text-center" aria-live="polite" data-testid="qty-value">
        <Text weight="semibold" hasTabularNumbers>
          {value}
        </Text>
      </span>
      <IconButton
        size={size}
        className="min-h-12 min-w-12"
        variant="ghost"
        label={`Increase quantity of ${itemLabel}`}
        icon={<Plus size={16} />}
        isDisabled={isDisabled || atMax}
        tooltip={atMax ? "Maximum for this order" : undefined}
        onClick={() => onChange(Math.min(max, value + 1))}
      />
    </span>
  );
}
