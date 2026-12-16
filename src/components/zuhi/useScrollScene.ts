"use client";

import { useEffect } from "react";

/**
 * Small scroll helper for section animations.
 * - Marks the element `data-anim="ready"` (CSS hides start states only then, so no-JS = normal page)
 * - Adds `data-inview="1"` the first time it enters the viewport
 * - While visible, writes `--p` (0 → 1 as the section passes through the viewport) on every animation frame
 * Does nothing for users who prefer reduced motion.
 */
export function useScrollScene(ref: React.RefObject<HTMLElement | null>, opts: { anchor?: number; threshold?: number } = {}) {
  const { anchor, threshold = 0.15 } = opts;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.anim = "ready";
    let active = false;
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // anchor: progress = how far a line at `anchor` × viewport height has travelled through the element
      const p = anchor !== undefined ? (vh * anchor - r.top) / r.height : (vh - r.top) / (vh + r.height);
      el.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(3));
    };
    const onScroll = () => {
      if (active && !ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        active = e.isIntersecting;
        if (e.isIntersecting) {
          el.dataset.inview = "1";
          update();
        }
      },
      { threshold }
    );
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref, anchor, threshold]);
}
