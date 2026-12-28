"use client";

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

export interface RevealProps {
  children: ReactNode;
  /** Entrance direction. Default "up" (24px rise + fade). */
  variant?: "up" | "fade" | "left" | "right" | "zoom";
  /** Delay in ms (use multiples of 80 to stagger siblings). */
  delay?: number;
  /** Element to render. Default "div". */
  as?: ElementType;
  className?: string;
}

/**
 * Scroll reveal: fades/rises content in the first time it scrolls into view.
 *
 * - No layout shift: only opacity/transform change; space is always reserved.
 * - Progressive: server HTML is fully visible. The hidden state is applied only
 *   after hydration and only to elements still below the fold, so nothing that
 *   is already on screen ever blinks.
 * - prefers-reduced-motion: content is shown immediately (also enforced in CSS).
 *
 * @example <Reveal delay={80}><ProductCard … /></Reveal>
 */
export function Reveal({ children, variant = "up", delay = 0, as: Tag = "div", className = "" }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver === "undefined") return;

    // Already on screen at hydration: leave it alone (no flash).
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;

    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.reveal = "shown";
            io.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`lk-reveal ${className}`}
      data-reveal-variant={variant === "up" ? undefined : variant}
      style={delay ? ({ "--lk-reveal-delay": `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
