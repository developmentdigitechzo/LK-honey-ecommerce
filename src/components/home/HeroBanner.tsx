"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingCart, Sparkles, Feather, ShieldCheck } from "lucide-react";

/**
 * Zuhi Hijabs hero — scroll-pinned shade story (24 Nov 2026 design).
 *
 * The hero stays pinned under the fixed header while the shopper scrolls through
 * four shades of the same portrait (Blush → Plum → Navy → Mauve). After the last
 * shade the page releases and continues to the next section.
 *
 * - Pinning uses CSS `position: sticky` (no scroll hijacking, works with wheel, touch and keyboard).
 * - Reduced-motion users get a normal (unpinned) hero; the shade dots switch the photo instead.
 * - Props are kept for compatibility with the admin Site Images keys; this design uses the
 *   fixed portraits in /public/images/zuhi/hero/.
 */

interface Shade {
  name: string;
  src: string;
  dot: string;
  badge: string;
  titleTop: string;
  titleAccent: string;
  subtitle: string;
}

const DEFAULT_SHADES: Shade[] = [
  {
    name: "Blush",
    src: "/images/zuhi/hero/hero-blush.webp",
    dot: "#c05f86",
    badge: "Premium Hijab Boutique",
    titleTop: "Where Modesty Meets",
    titleAccent: "Modern Elegance",
    subtitle: "Beautifully crafted hijabs in premium fabrics — breathable, comfortable and versatile for your everyday life.",
  },
  {
    name: "Plum",
    src: "/images/zuhi/hero/hero-plum.webp",
    dot: "#7a1f6b",
    badge: "Rich & Regal Shades",
    titleTop: "Draped in Timeless",
    titleAccent: "Grace & Confidence",
    subtitle: "Deep jewel-toned hijabs with an effortless fall — designed to elevate festive gatherings and evening wear.",
  },
  {
    name: "Navy",
    src: "/images/zuhi/hero/hero-navy.webp",
    dot: "#1f2f5c",
    badge: "Effortless Everyday Wear",
    titleTop: "Soft Touch,",
    titleAccent: "All-Day Comfort",
    subtitle: "Lightweight, opaque and non-slip weaves that stay put from morning workdays to late-night outings.",
  },
  {
    name: "Mauve",
    src: "/images/zuhi/hero/hero-mauve.webp",
    dot: "#8c5a86",
    badge: "Curated Boutique Edit",
    titleTop: "Subtle Luxury",
    titleAccent: "For Every Moment",
    subtitle: "Discover handpicked pastel, shimmer and silk blends made to pair beautifully with your wardrobe.",
  },
];

/** Scroll distance (in viewport heights) spent on the shade story before the page moves on. */
const STORY_VH = 210;

interface HeroBannerProps {
  desktopImage?: string;
  mobileImage1?: string;
  mobileImage2?: string;
  mobileImage3?: string;
  shadeImages?: {
    blush?: string;
    plum?: string;
    navy?: string;
    mauve?: string;
  };
}

const TRUST = [
  { icon: Feather, title: "Premium Fabric", sub: "Soft, breathable & long-lasting" },
  { icon: Sparkles, title: "100+ Curated Shades", sub: "Everyday, festive & bridal tones" },
  { icon: ShieldCheck, title: "Secure Checkout", sub: "100% safe & encrypted" },
];

export const HeroBanner: React.FC<HeroBannerProps> = ({ shadeImages }) => {
  const SHADES: Shade[] = [
    { ...DEFAULT_SHADES[0], src: shadeImages?.blush || DEFAULT_SHADES[0].src },
    { ...DEFAULT_SHADES[1], src: shadeImages?.plum || DEFAULT_SHADES[1].src },
    { ...DEFAULT_SHADES[2], src: shadeImages?.navy || DEFAULT_SHADES[2].src },
    { ...DEFAULT_SHADES[3], src: shadeImages?.mauve || DEFAULT_SHADES[3].src },
  ];
  const outerRef = useRef<HTMLElement>(null);
  const [idx, setIdx] = useState(0);
  // The shade we are fading FROM stays fully visible underneath, so nothing washes out mid-change.
  const prevRef = useRef(0);
  const changeIdx = useCallback((n: number) => {
    setIdx((cur) => {
      if (n !== cur) prevRef.current = cur;
      return n;
    });
  }, []);
  const [headerH, setHeaderH] = useState(0);
  const [pinned, setPinned] = useState(true);
  const [started, setStarted] = useState(false);

  // Measure where the hero starts (= fixed header height) and honour reduced motion.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const measure = () => {
      const el = outerRef.current;
      if (!el) return;
      // The fixed header leaves a spacer right before this section; the stage slides under the header.
      const spacer = el.previousElementSibling as HTMLElement | null;
      const top = spacer ? spacer.getBoundingClientRect().bottom + window.scrollY : 0;
      setHeaderH(Math.max(0, Math.round(top)));
      setPinned(!mq.matches);
    };
    measure();
    const t = setTimeout(measure, 400); // header measures itself after mount
    window.addEventListener("resize", measure);
    mq.addEventListener?.("change", measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      mq.removeEventListener?.("change", measure);
    };
  }, []);

  // Scroll progress → active shade.
  useEffect(() => {
    if (!pinned) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = outerRef.current;
        if (!el) return;
        const travelled = -el.getBoundingClientRect().top;
        const total = (STORY_VH / 100) * window.innerHeight;
        const p = Math.min(1, Math.max(0, travelled / total));
        setStarted(travelled > 8);
        changeIdx(Math.min(SHADES.length - 1, Math.floor(p * SHADES.length)));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pinned, headerH, changeIdx]);

  const goTo = useCallback(
    (i: number) => {
      const el = outerRef.current;
      if (!pinned || !el) {
        changeIdx(i);
        return;
      }
      const total = (STORY_VH / 100) * window.innerHeight;
      const start = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: start + ((i + 0.5) / SHADES.length) * total, behavior: "smooth" });
    },
    [pinned, headerH, changeIdx]
  );

  // Stage = full screen, tucked under the fixed header, so a shrinking header never shows a gap.
  const stageHeight = "100svh";
  const active = SHADES[idx];

  return (
    <section
      ref={outerRef}
      aria-label="Zuhi Hijabs — Where Modesty Meets Modern Elegance"
      className="relative w-full bg-[#f6e3e9]"
      style={{ marginTop: -headerH, height: pinned ? `calc(100svh + ${STORY_VH}vh)` : undefined }}
    >
      <div
        className={`${pinned ? "sticky" : "relative"} w-full overflow-hidden`}
        style={{ top: 0, height: pinned ? stageHeight : undefined, minHeight: pinned ? undefined : "640px" }}
      >
        {/* Soft blush backdrop, matching the portrait wall */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#fbf0f3] via-[#f8e7ec] to-[#efd3dc]" />

        {/* ── Portrait stack (right on desktop, top on mobile) ── */}
        <div
          className="zuhi-hero-photo absolute inset-x-0 bottom-[44%] lg:bottom-0 lg:left-auto lg:right-0 lg:w-[62%]"
          style={{ top: Math.max(0, headerH - 16) }}
        >
          {SHADES.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={s.name}
              src={s.src}
              srcSet={s.src.startsWith("/images/zuhi/hero/") ? `${s.src} 1536w, ${s.src.replace(".webp", "@2x.webp")} 3072w` : undefined}
              sizes="(min-width: 1024px) max(62vw, 150vh), max(100vw, 84vh)"
              width={1536}
              height={1024}
              alt={i === idx ? `Zuhi Hijabs model wearing a ${s.name.toLowerCase()} hijab` : ""}
              aria-hidden={i !== idx}
              loading="eager"
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-[62%_22%] lg:object-[68%_center] will-change-[opacity]"
              style={{
                opacity: i === idx || i === prevRef.current ? 1 : 0,
                zIndex: i === idx ? 2 : i === prevRef.current ? 1 : 0,
                transition: i === idx ? "opacity 700ms cubic-bezier(.4,0,.2,1)" : "none",
              }}
            />
          ))}
        </div>

        {/* Portrait edge melts into the backdrop with a mask (no colour seam): left on desktop, bottom on mobile */}
        <style>{`
          .zuhi-hero-photo{-webkit-mask-image:linear-gradient(to bottom,#000 55%,transparent 100%);mask-image:linear-gradient(to bottom,#000 55%,transparent 100%)}
          @media (min-width:1024px){.zuhi-hero-photo{-webkit-mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 18%,#000 40%);mask-image:linear-gradient(to right,transparent 0%,rgba(0,0,0,.55) 18%,#000 40%)}}
        `}</style>

        {/* ── Copy ── */}
        <div
          className="relative z-10 h-full max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-12 flex items-end lg:items-center pb-[84px] lg:pb-8"
          style={{ paddingTop: headerH + 28 }}
        >
          <div className="w-full lg:max-w-[560px] animate-fade-up">
            <style>{`
              @property --zh-gold{syntax:'<angle>';inherits:false;initial-value:0deg}
              .zh-gold-pill{background:conic-gradient(from var(--zh-gold),#e2b964 0deg,#e2b964 290deg,#fff5cc 325deg,#b88228 345deg,#e2b964 360deg);animation:zh-gold-spin 5s linear infinite}
              @keyframes zh-gold-spin{to{--zh-gold:360deg}}
              .zh-gold-sweep{animation:zh-gold-sweep 4.5s ease-in-out infinite}
              @keyframes zh-gold-sweep{0%,55%{transform:translateX(-120%) skewX(-18deg)}85%,100%{transform:translateX(340%) skewX(-18deg)}}
              @media (prefers-reduced-motion:reduce){.zh-gold-pill,.zh-gold-sweep{animation:none!important}}
            `}</style>
            <div key={idx} className="animate-fade-up">
              <span className="zh-gold-pill inline-flex rounded-full p-[1.5px] shadow-[0_6px_18px_-6px_rgba(184,130,40,0.45)]">
                <span className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#fffaf0] via-[#fdf3f7] to-[#fff8e7] text-[#6c1d4a] text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em]">
                  <span aria-hidden className="zh-gold-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#ffe89e]/45 to-transparent" />
                  <Sparkles className="w-3.5 h-3.5 text-[#c28e2c] relative z-10" aria-hidden />
                  <span className="relative z-10">{SHADES[idx].badge}</span>
                </span>
              </span>

              <h1 className="mt-4 sm:mt-5 font-serif font-bold text-[#45112f] leading-[1.08] tracking-[-0.01em] text-[32px] sm:text-[44px] lg:text-[48px] xl:text-[54px]">
                {SHADES[idx].titleTop}
                <span className="block text-[#a3266a]">{SHADES[idx].titleAccent}</span>
              </h1>

              <p className="mt-4 sm:mt-5 text-[13.5px] sm:text-[15px] lg:text-base text-[#5b4a55] leading-relaxed max-w-[470px]">
                {SHADES[idx].subtitle}
              </p>
            </div>

            <div className="mt-6 sm:mt-7 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                href="/shop"
                className="group inline-flex items-center whitespace-nowrap gap-2 sm:gap-2.5 px-5 sm:px-6 py-3 rounded-full bg-[#6c1d4a] text-white text-sm font-semibold shadow-[0_12px_26px_-10px_rgba(108,29,74,0.7)] hover:bg-[#5a1640] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden />
                Shop Best Sellers
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link
                href="/categories"
                className="group inline-flex items-center whitespace-nowrap gap-2 px-5 sm:px-6 py-3 rounded-full border border-[#a3266a]/45 bg-white/70 backdrop-blur-sm text-[#6c1d4a] text-sm font-semibold hover:bg-[#6c1d4a] hover:text-white hover:border-[#6c1d4a] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300"
              >
                Explore Collections
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>

            <ul className="mt-7 sm:mt-9 hidden [@media(min-height:780px)]:grid lg:grid grid-cols-3 gap-3 sm:gap-5 max-w-[540px]">
              {TRUST.map(({ icon: Icon, title, sub }) => (
                <li key={title} className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full border border-[#d9a3b8] bg-white/45 text-[#8d2560] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <b className="block text-[11px] sm:text-[12.5px] font-semibold text-[#45112f] leading-tight">{title}</b>
                    <span className="hidden sm:block text-[10.5px] text-[#7a6872] leading-snug mt-0.5">{sub}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Shade status: which colour is showing, and how many are left ── */}
        <div
          className="absolute z-20 right-3 sm:right-6 lg:right-8 top-[var(--chip-top)] lg:top-1/2 lg:-translate-y-1/2 flex lg:flex-col items-center gap-2 px-2.5 py-2 rounded-full bg-white/60 backdrop-blur-md shadow-sm"
          style={{ ["--chip-top" as string]: `${headerH + 14}px` } as React.CSSProperties}
          role="tablist"
          aria-label="Hijab shades"
        >
          {SHADES.map((s, i) => (
            <button
              key={s.name}
              role="tab"
              aria-selected={i === idx}
              aria-label={`Show ${s.name}`}
              title={s.name}
              onClick={() => goTo(i)}
              className="relative flex items-center justify-center w-5 h-5 cursor-pointer"
            >
              <span
                className="block rounded-full transition-all duration-500"
                style={{
                  background: s.dot,
                  width: i === idx ? 14 : 9,
                  height: i === idx ? 14 : 9,
                  boxShadow: i === idx ? `0 0 0 3px #fff, 0 0 0 4px ${s.dot}` : "0 0 0 1.5px #fff",
                }}
              />
            </button>
          ))}
        </div>
        <span
          key={active.name}
          className="absolute z-20 right-3 sm:right-6 lg:right-[74px] top-[var(--chip-top)] lg:top-1/2 lg:-translate-y-1/2 text-[11px] font-semibold text-[#45112f] bg-white/70 backdrop-blur-md rounded-full px-2.5 py-1 shadow-sm animate-fade-in"
          style={{ ["--chip-top" as string]: `${headerH + 56}px` } as React.CSSProperties}
          aria-live="polite"
        >
          {active.name} · {idx + 1}/{SHADES.length}
        </span>

        {/* Scroll cue — fades once the shopper starts scrolling */}
        {pinned && (
          <div
            aria-hidden
            className={`hidden lg:flex absolute z-20 bottom-3 left-1/2 -translate-x-1/2 flex-col items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8d2560] transition-opacity duration-500 ${started ? "opacity-0" : "opacity-100"}`}
          >
            Scroll for more shades
            <span className="w-5 h-8 rounded-full border-2 border-[#c27a9c] flex justify-center pt-1.5">
              <span className="w-1 h-1.5 rounded-full bg-[#8d2560] animate-bounce" />
            </span>
          </div>
        )}
      </div>
    </section>
  );
};
