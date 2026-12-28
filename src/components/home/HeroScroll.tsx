"use client";

import "./hero-scroll.css";
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";

const IMG = "/images/hero";

/**
 * Pinned, scroll-driven hero. All motion is CSS: this component only writes one
 * number (--p, 0 to 1) onto the section as it scrolls. Reduced motion and no-JS
 * get the finished frame (see hero-scroll.css). The jar is an illustration (see PackNote).
 */
export function HeroScroll({ children, alt }: { children: ReactNode; alt: string }) {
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
    <section ref={root} aria-labelledby="home-hero-title" className="lk-hs" data-lk-hero="scroll">
      {/* no-JS: show the finished frame */}
      <noscript>
        <style>{`.lk-hs{--p:1!important;height:auto!important}.lk-hs-stage{position:relative!important}`}</style>
      </noscript>
      <div className="lk-hs-stage">
        <picture>
          <source media="(min-width: 768px), (orientation: landscape) and (max-height: 520px)" srcSet={`${IMG}/bg-desktop.webp?v=20261224-1520`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${IMG}/bg-mobile.webp?v=20261224-1520`} alt="" className="lk-hs-bg" width={900} height={1597} fetchPriority="high" decoding="async" />
        </picture>
        <div className="lk-hs-veil" aria-hidden="true" />

        {/* eslint-disable @next/next/no-img-element */}
        <div className="lk-hs-pollen" aria-hidden="true">
          <img src={`${IMG}/pollen.webp`} alt="" width={1000} height={1000} loading="lazy" decoding="async" />
        </div>
        {/* Everything below sits on the photo's own coordinates, so the comb, the drip and the jar line up on every screen.
            Order matters: the pour sits between the empty glass and the honey level, and its mask hides it behind the label. */}
        <div className="lk-hs-art" role="group" aria-label={alt}>
          <div className="lk-hs-jar">
            <img className="lk-hs-jar-body" src={`${IMG}/jar-body-empty.webp`} alt="" width={640} height={853} decoding="async" />
            <div className="lk-hs-pour">
              <img className="lk-hs-stream" src={`${IMG}/honey-stream.webp`} alt="" width={300} height={900} loading="lazy" decoding="async" />
              <img className="lk-hs-drop" src={`${IMG}/honey-drop.webp`} alt="" width={260} height={260} loading="lazy" decoding="async" />
            </div>
            <img className="lk-hs-jar-full" src={`${IMG}/jar-body-full.webp`} alt="" width={640} height={853} loading="lazy" decoding="async" />
            <div className="lk-hs-lid">
              <img src={`${IMG}/jar-lid.webp`} alt="" width={520} height={102} decoding="async" />
            </div>
            <Link href="/shop" className="lk-hs-jar-link" aria-label="Shop honey" />
          </div>
        </div>
        <div className="lk-hs-bee" aria-hidden="true">
          <div className="lk-hs-bee-fly">
            <img src={`${IMG}/bee-wing-1.webp`} alt="" width={420} height={421} decoding="async" />
            <img src={`${IMG}/bee-wing-2.webp`} alt="" width={420} height={421} decoding="async" />
            <img src={`${IMG}/bee-wing-3.webp`} alt="" width={420} height={421} decoding="async" />
          </div>
          <img className="lk-hs-bee-landed" src={`${IMG}/bee-landed.webp`} alt="" width={560} height={560} decoding="async" />
        </div>
        {/* eslint-enable @next/next/no-img-element */}

        <div className="lk-hs-copy">{children}</div>

        <div className="lk-hs-hint" aria-hidden="true">
          Scroll
          <i />
        </div>
        <div className="lk-story-tube" aria-hidden="true">
          <i />
        </div>
      </div>
    </section>
  );
}
