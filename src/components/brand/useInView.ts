"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Tracks whether an element intersects the viewport. Used to pause decorative
 * motion off-screen. Returns `true` before the observer reports (SSR-safe).
 */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = "100px"): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}
