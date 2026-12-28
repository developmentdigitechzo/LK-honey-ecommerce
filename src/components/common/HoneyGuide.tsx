"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, MessageCircle, RotateCcw, Send, ShoppingBag, X } from "lucide-react";
import type { Product } from "@/types";
import { BRAND, whatsappLink } from "@/config/brand";
import { isEnquiryOnly } from "@/lib/catalog";
import { packRows, lowestPer100, type PackRow } from "@/lib/pack-compare";
import { formatINR } from "@/components/brand/PriceTag";
import { ProductImage } from "@/components/shop/ProductImage";
import { QuickAddButton } from "@/components/home/QuickAddButton";
import { useCart } from "@/context/CartContext";
import { answerQuestion, type GuideGoal as Goal } from "@/lib/honey-guide";

/**
 * "Honey guide": a small guided chat that walks a shopper from "I'm not sure" to a pack in the cart.
 * Rule-based on purpose (no AI API, nothing to leak or hallucinate): every name, pack, price and taste line comes
 * from the live product store, and it never makes a health claim. Hidden in admin and during checkout.
 */

type Msg =
  | { id: number; from: "bot"; text: string }
  | { id: number; from: "me"; text: string }
  | { id: number; from: "link"; href: string; label: string }
  | { id: number; from: "picks"; goal: Goal; slugs?: string[] };

/** Any button can open the guide: `window.dispatchEvent(new Event(OPEN_GUIDE_EVENT))`. */
export const OPEN_GUIDE_EVENT = "lk:open-guide";

/** No guide at all here. */
const HIDDEN_ON = ["/admin", "/checkout", "/login", "/order-confirmation"];
/** Task pages: no floating button over the content. */
const NO_LAUNCHER = ["/cart", "/track-order", "/account"];
const onPath = (list: string[], pathname: string) => list.some((p) => pathname === p || pathname.startsWith(`${p}/`));

interface Pick {
  product: Product;
  pack: PackRow;
  best: boolean;
}

/** The pack to suggest for a goal, derived only from real pack prices. */
function pickFor(goal: Goal, products: Product[]): Pick[] {
  const out: Pick[] = [];
  for (const product of products) {
    if (isEnquiryOnly(product)) continue;
    let rows = packRows(product).filter((r) => r.purchasable);
    if (!rows.length) {
      const price = Number(product.price);
      if (price > 0) rows = [{ size: product.weight || "", grams: 0, price, per100: 0, purchasable: true }];
    }
    if (!rows.length) continue;
    const best = lowestPer100(rows);
    const pack = goal === "family" ? best || rows[rows.length - 1] : rows[0];
    out.push({ product, pack, best: !!best && best.size === pack.size });
  }
  return out;
}

export function HoneyGuide() {
  const pathname = usePathname() || "/";
  const { totalItems, openCart } = useCart();
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStep] = useState<"start" | "done">("start");
  const [draft, setDraft] = useState("");
  const [tucked, setTucked] = useState(false);
  const [covering, setCovering] = useState(false);
  const idRef = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const person = BRAND.contact.person;
  const nextId = () => idRef.current++;

  const reset = useCallback(() => {
    idRef.current = 1;
    setStep("start");
    setMsgs([
      { id: idRef.current++, from: "bot", text: `Vanakkam! I'm your ${BRAND.shortName} guide. Tell me what you need and I'll suggest a pack in a few taps.` },
    ]);
  }, []);

  // Load the catalogue only when the chat is first opened.
  useEffect(() => {
    if (!open || products || failed) return;
    let live = true;
    fetch("/api/products", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (!live) return;
        const list: Product[] = Array.isArray(d) ? d : Array.isArray(d?.products) ? d.products : [];
        setProducts(list);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [open, products, failed]);

  useEffect(() => {
    if (open && msgs.length === 0) reset();
  }, [open, msgs.length, reset]);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [msgs, open]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_GUIDE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, onOpen);
  }, []);

  // The button tucks away while the shopper reads down the page and returns when they scroll up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setTucked(y > last && y > 80);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ...and stays away while the footer or an area full of controls (data-guide-clear) is behind it.
  useEffect(() => {
    const areas = document.querySelectorAll("footer, [data-guide-clear]");
    const under = new Set<Element>();
    setCovering(false);
    // Only the strip of the screen where the button sits counts.
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
        setCovering(under.size > 0);
      },
      { rootMargin: "-80% 0px -8% 0px" },
    );
    areas.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  // Escape closes and focus returns to the launcher.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
      // On phones the guide is a sheet over a scrim: keep Tab inside it, like the menu and cart.
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel || !window.matchMedia("(max-width: 639px)").matches) return;
      const stops = panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled])");
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      if (!panel.contains(at) || (e.shiftKey ? at === first || at === panel : at === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  const choose = (goal: Goal, label: string) => {
    const replies: Record<Goal, string> = {
      try: "Good idea. A small pack lets you taste before you stock up. Here is the smallest pack of each honey:",
      family: "For regular use a bigger pack is usually cheaper per 100 g. Here is the best-value pack of each honey:",
      gift: `Gift and bulk orders are easiest on WhatsApp, where ${person} can plan jars, packing and delivery with you. Meanwhile, these are the honeys you can pick from:`,
      nuts: "Honey Mixed Nuts is by enquiry only right now. Message us on WhatsApp and we will share details and availability.",
      compare: "Here is each honey with its packs. The price per 100 g is shown so you can compare sizes:",
    };
    setMsgs((m) => [...m, { id: nextId(), from: "me", text: label }, { id: nextId(), from: "bot", text: replies[goal] }, ...(goal === "nuts" ? [] : [{ id: nextId(), from: "picks" as const, goal }])]);
    setStep("done");
  };

  const ask = () => {
    const q = draft.trim().slice(0, 300);
    if (!q || !products) return;
    const a = answerQuestion(q, products);
    setMsgs((m) => [
      ...m,
      { id: nextId(), from: "me", text: q },
      { id: nextId(), from: "bot", text: a.text },
      ...(a.goal ? [{ id: nextId(), from: "picks" as const, goal: a.goal, slugs: a.slugs }] : []),
      ...(a.link ? [{ id: nextId(), from: "link" as const, ...a.link }] : []),
    ]);
    setDraft("");
    setStep("done");
  };

  const goalLabel: Record<Goal, string> = useMemo(
    () => ({ try: "I want to try a honey", family: "Stocking up for the family", gift: "It's a gift", nuts: "Tell me about Honey Mixed Nuts", compare: "Compare all packs" }),
    [],
  );

  if (onPath(HIDDEN_ON, pathname)) return null;

  const loading = open && !products && !failed;

  return (
    <>
      {!open && !onPath(NO_LAUNCHER, pathname) && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the honey guide: get help choosing a honey"
          className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 z-40 flex size-[3.25rem] items-center justify-center gap-2 rounded-full border-0 bg-ink text-sm font-semibold text-cream shadow-high transition-[transform,opacity] duration-medium ease-standard focus-visible:translate-y-0 focus-visible:opacity-100 motion-reduce:transition-none lg:bottom-6 lg:left-6 lg:w-auto lg:px-5 ${
            tucked || covering ? "pointer-events-none translate-y-6 opacity-0" : ""
          }`}
        >
          <MessageCircle aria-hidden="true" className="size-6 lg:size-5" />
          <span className="hidden lg:inline">Help me choose</span>
        </button>
      )}

      {/* Phone scrim: tap outside the sheet to close. Keyboard users have Escape and the close button. */}
      {open && <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-overlay sm:hidden" />}

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="Honey guide"
          tabIndex={-1}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85svh] flex-col overflow-hidden rounded-t-page border border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-high outline-none sm:inset-x-auto sm:bottom-[84px] sm:left-4 sm:max-h-[min(78svh,640px)] sm:w-[380px] sm:rounded-b-page sm:pb-0 lg:bottom-6 lg:left-6"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border bg-surface py-2 pl-4 pr-1">
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-semibold text-ink">Honey guide</span>
              <span className="text-xs text-secondary">Picks from our range, with real prices</span>
            </span>
            <span className="flex items-center gap-1">
              <button type="button" onClick={reset} aria-label="Start over" className="inline-flex size-12 items-center justify-center rounded-element border-0 bg-transparent text-ink hover:bg-muted">
                <RotateCcw aria-hidden="true" className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="Close the honey guide"
                className="inline-flex size-12 items-center justify-center rounded-element border-0 bg-transparent text-ink hover:bg-muted"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </span>
          </header>

          <div ref={scroller} className="flex min-h-[220px] flex-1 flex-col gap-3 overflow-y-auto bg-cream px-4 py-4" role="log" aria-live="polite">
            {msgs.map((m) => {
              if (m.from === "bot")
                return (
                  <p key={m.id} className="m-0 max-w-[88%] self-start rounded-container rounded-tl-sm border border-border bg-surface px-3 py-2 text-sm leading-relaxed text-ink">
                    {m.text}
                  </p>
                );
              if (m.from === "me")
                return (
                  <p key={m.id} className="m-0 max-w-[88%] self-end rounded-container rounded-tr-sm bg-honey px-3 py-2 text-sm font-medium text-ink">
                    {m.text}
                  </p>
                );
              if (m.from === "link")
                return (
                  <Link key={m.id} href={m.href} onClick={() => setOpen(false)} className="inline-flex min-h-12 items-center gap-1.5 self-start rounded-element border border-honey-deep bg-surface px-4 text-sm font-semibold text-honey-deep">
                    {m.label}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                );
              const picks = products ? pickFor(m.goal, m.slugs ? products.filter((p) => m.slugs!.includes(p.slug)) : products) : [];
              if (!picks.length)
                return (
                  <p key={m.id} className="m-0 text-sm text-secondary">
                    {loading ? "Loading our range…" : "I could not load the range just now. You can browse the shop or ask us on WhatsApp."}
                  </p>
                );
              return (
                <ul key={m.id} className="m-0 flex list-none flex-col gap-3 p-0">
                  {picks.map(({ product, pack, best }) => (
                    <li key={product.id} className="flex flex-col gap-3 rounded-container border border-border bg-surface p-3 shadow-low">
                      <div className="flex items-center gap-3">
                        <Link href={`/product/${product.slug}`} onClick={() => setOpen(false)} className="relative size-16 shrink-0 overflow-hidden rounded-element border border-border">
                          <ProductImage src={product.image} slug={product.slug} name={product.name} sizes="64px" showIllustrationLabel={false} />
                        </Link>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <Link href={`/product/${product.slug}`} onClick={() => setOpen(false)} className="text-sm font-semibold text-ink hover:underline">
                            {product.name}
                          </Link>
                          {product.tasteNote && <span className="text-xs text-secondary">{product.tasteNote}</span>}
                          <span className="text-sm text-ink">
                            {pack.size && <>{pack.size} · </>}
                            <strong>{formatINR(pack.price)}</strong>
                            {pack.per100 > 0 && <span className="text-xs text-secondary"> ({formatINR(pack.per100)} / 100 g)</span>}
                          </span>
                          {best && <span className="text-xs font-semibold text-honey-deep">Best value pack</span>}
                        </div>
                      </div>
                      <QuickAddButton product={product} size={pack.size} sizeLabel={pack.size || "pack"} />
                    </li>
                  ))}
                </ul>
              );
            })}

            {failed && (
              <p className="m-0 text-sm text-secondary">
                The range did not load. <Link href="/shop" onClick={() => setOpen(false)} className="font-semibold text-honey-deep underline">Open the shop</Link> or chat with us below.
              </p>
            )}
          </div>

          <footer className="flex flex-col gap-2 border-t border-border bg-surface px-3 py-3">
            {step === "start" ? (
              <div className="flex flex-wrap gap-2" aria-label="Choose what you need">
                {(Object.keys(goalLabel) as Goal[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    disabled={loading}
                    onClick={() => choose(g, goalLabel[g])}
                    className="min-h-12 rounded-element border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-ink disabled:opacity-60"
                  >
                    {goalLabel[g]}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={reset} className="min-h-12 rounded-element border border-border bg-surface px-4 text-sm font-medium text-ink hover:border-ink">
                  Ask something else
                </button>
                {totalItems > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openCart();
                    }}
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-element border-0 bg-honey px-4 text-sm font-semibold text-ink"
                  >
                    <ShoppingBag aria-hidden="true" className="size-4" />
                    View cart ({totalItems})
                  </button>
                )}
              </div>
            )}
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                ask();
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={300}
                enterKeyHint="send"
                aria-label="Ask the honey guide"
                placeholder="Or type a question"
                className="h-12 min-w-0 flex-1 rounded-element border border-border bg-cream px-4 text-base text-ink placeholder:text-secondary focus:border-honey-deep focus:outline-none"
              />
              <button type="submit" disabled={!draft.trim() || !products} aria-label="Send" className="inline-flex size-12 shrink-0 items-center justify-center rounded-element border-0 bg-ink text-cream disabled:opacity-40">
                <Send aria-hidden="true" className="size-4" />
              </button>
            </form>
            <a
              href={whatsappLink(`Hi ${BRAND.shortName}, I need help choosing a honey.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-center text-center text-sm font-medium text-secondary underline underline-offset-4 hover:text-ink"
            >
              Prefer a person? Chat with {person} on WhatsApp
            </a>
          </footer>
        </div>
      )}
    </>
  );
}
