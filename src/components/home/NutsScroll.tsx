"use client";

import "./nuts-scroll.css";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const IMG = "/images/nuts";

/** Falling pieces: image, horizontal centre (% of art box), width (%), start (0..1 of scroll), spin. */
const PIECES: { img: string; x: number; w: number; t0: number; r0: number; dr: number }[] = [
  { img: "almond-a", x: 44, w: 17, t0: 0.2, r0: -30, dr: 80 },
  { img: "cashew-a", x: 58, w: 17, t0: 0.24, r0: 40, dr: -70 },
  { img: "raisin-a", x: 50, w: 11, t0: 0.28, r0: 0, dr: 140 },
  { img: "walnut-a", x: 40, w: 18, t0: 0.31, r0: 20, dr: 60 },
  { img: "pistachio-a", x: 56, w: 11, t0: 0.35, r0: -50, dr: 110 },
  { img: "amla-a", x: 47, w: 12, t0: 0.38, r0: 10, dr: -90 },
  { img: "almond-b", x: 60, w: 16, t0: 0.42, r0: 60, dr: -60 },
  { img: "cashew-b", x: 42, w: 17, t0: 0.46, r0: -20, dr: 75 },
  { img: "walnut-b", x: 54, w: 16, t0: 0.5, r0: 35, dr: -50 },
  { img: "raisin-b", x: 46, w: 11, t0: 0.54, r0: 0, dr: 120 },
  { img: "pistachio-b", x: 59, w: 11, t0: 0.57, r0: 70, dr: -100 },
  { img: "amla-b", x: 51, w: 12, t0: 0.6, r0: -10, dr: 90 },
];

const PIECE_H: Record<string, number> = {"almond-a": 419, "almond-b": 145, "cashew-a": 220, "cashew-b": 185, "walnut-a": 281, "walnut-b": 182, "pistachio-a": 405, "pistachio-b": 156, "raisin-a": 393, "raisin-b": 160, "amla-a": 376, "amla-b": 165};

/**
 * Pinned scroll story for Honey Mixed Nuts: nuts and dry fruits drop into the jar, then the
 * lid slides in, settles and twists shut. Only one number (--p, 0 to 1) is written from JS;
 * every layer animates through transform / opacity / clip-path in nuts-scroll.css.
 * Reduced motion and no-JS show the closed jar. The artwork is illustrative.
 */
export function NutsScroll({ children, alt }: { children: ReactNode; alt: string }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    // reduced motion: CSS shows the finished frame; the observer below never attaches the scroll listener

    let raf = 0;
    let listening = false;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const run = r.height - window.innerHeight;
      const p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 1;
      el.style.setProperty("--p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const attach = () => {
      if (listening) return;
      listening = true;
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      update();
    };
    const detach = () => {
      if (!listening) return;
      listening = false;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    let near = false;
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        if (reduce.matches) return;
        if (near) attach();
        else detach();
      },
      { rootMargin: "100px 0px" },
    );
    io.observe(el);
    const onPref = () => {
      if (reduce.matches) {
        detach();
        el.style.removeProperty("--p");
      } else if (near) {
        attach(); // motion allowed again: resume without a reload
      }
    };
    reduce.addEventListener("change", onPref);
    return () => {
      io.disconnect();
      detach();
      reduce.removeEventListener("change", onPref);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={root} aria-labelledby="nuts-story-title" className="lk-ns" data-lk-nuts="scroll">
      <noscript>
        <style>{`.lk-ns{--p:1!important;height:auto!important}.lk-ns-stage{position:relative!important}`}</style>
      </noscript>
      <div className="lk-ns-stage">
        {/* eslint-disable @next/next/no-img-element */}
        <picture>
          <source media="(min-width: 768px)" srcSet={`${IMG}/bg-desktop.webp?v=20261224-1307`} />
          <img src={`${IMG}/bg-mobile.webp?v=20261224-1307`} alt="" className="lk-ns-bg" width={900} height={1599} loading="lazy" decoding="async" />
        </picture>
        <div className="lk-ns-veil" aria-hidden="true" />

        <div className="lk-ns-art" role="img" aria-label={alt}>
          <div className="lk-ns-jar">
            <img className="lk-ns-jar-open" src={`${IMG}/jar-open.webp`} alt="" width={720} height={897} loading="lazy" decoding="async" />
            <img className="lk-ns-jar-half" src={`${IMG}/jar-half.webp`} alt="" width={720} height={897} loading="lazy" decoding="async" />
            <img className="lk-ns-jar-full" src={`${IMG}/jar-full.webp`} alt="" width={720} height={897} loading="lazy" decoding="async" />
          </div>

          <div className="lk-ns-stream">
            <img src={`${IMG}/honey-stream.webp`} alt="" width={200} height={667} loading="lazy" decoding="async" />
          </div>
          <div className="lk-ns-splash">
            <img src={`${IMG}/honey-splash.webp`} alt="" width={700} height={287} loading="lazy" decoding="async" />
          </div>

          <div className="lk-ns-pieces">
            {PIECES.map((p) => (
              <div
                key={p.img}
                className="lk-ns-piece"
                style={{ "--x": `${p.x}%`, "--w": `${p.w}%`, "--t0": p.t0, "--r0": p.r0, "--dr": p.dr } as CSSProperties}
              >
                <img src={`${IMG}/${p.img}.webp`} alt="" width={260} height={PIECE_H[p.img]} loading="lazy" decoding="async" />
              </div>
            ))}
          </div>

          <div className="lk-ns-lid">
            <div className="lk-ns-lid-spin">
              <img src={`${IMG}/lid.webp`} alt="" width={820} height={332} loading="lazy" decoding="async" />
              <i className="lk-ns-shine" />
            </div>
          </div>
        </div>
        {/* eslint-enable @next/next/no-img-element */}

        <div className="lk-ns-copy">{children}</div>
        <p className="lk-ns-note">Illustrative artwork</p>
      </div>
    </section>
  );
}
