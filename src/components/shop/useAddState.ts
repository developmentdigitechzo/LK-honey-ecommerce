"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AddPhase = "idle" | "adding" | "added";

/**
 * Button feedback for "Add to cart": adding (while the bee carries the jar), then added, then back.
 * Presentation only: the cart itself is updated at the moment of the tap.
 */
export function useAddState() {
  const [phase, setPhase] = useState<AddPhase>("idle");
  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);
  const trigger = useCallback(() => {
    clear();
    setPhase("adding");
    timers.current = [window.setTimeout(() => setPhase("added"), 400), window.setTimeout(() => setPhase("idle"), 2000)];
  }, []);
  return [phase, trigger] as const;
}
