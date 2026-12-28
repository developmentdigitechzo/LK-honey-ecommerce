"use client";

import "./honey-bench.css";
import { useId, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type MouseEvent, type SetStateAction } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import type { Product } from "@/types";
import { getAvailability, isEnquiryOnly, unitPriceOf } from "@/lib/catalog";
import { isRemoteImage } from "@/lib/image-src";
import { formatINR, usePrefersReducedMotion, WhatsAppButton } from "@/components/brand";
import { useCartActions } from "@/context/CartContext";
import { HIBISCUS_BENEFIT } from "@/lib/honey-benefits";
import { BRAND } from "@/config/brand";

/*
 * The honey bench: pick a honey, tap what goes with it, watch it happen.
 *
 * Content rules: kitchen facts only (taste, texture, how to use). Benefit wording lives in src/lib/honey-benefits.ts. The nut list is what
 * is USUALLY paired with honey, not a statement of what is in LK's jar, until the client confirms the recipe.
 */

const IMG = "/images/nuts";
/** x / y / w are % of the jar box: where each piece comes to rest in the jar's mouth. */
const NUTS = [
  { id: "almond", name: "Almond", ta: "பாதாம்", img: "almond-a", x: 25, y: 13, w: 17, r: -38, note: "Firm and toasty. Keeps its crunch in honey." },
  { id: "cashew", name: "Cashew", ta: "முந்திரி", img: "cashew-a", x: 53, y: 14.5, w: 20, r: 24, note: "Soft, buttery and lightly sweet." },
  { id: "walnut", name: "Walnut", ta: "வால்நட்", img: "walnut-a", x: 37, y: 9, w: 21, r: 12, note: "Earthy and a little bitter, so the jar is not all sweetness." },
  { id: "pistachio", name: "Pistachio", ta: "பிஸ்தா", img: "pistachio-a", x: 61, y: 8.5, w: 12, r: 48, note: "Mild and nutty, with a green that shows through the honey." },
  { id: "raisin", name: "Raisin", ta: "உலர் திராட்சை", img: "raisin-a", x: 47, y: 16, w: 11, r: -20, note: "Chewy. It swells as it soaks up honey." },
  { id: "amla", name: "Amla", ta: "நெல்லிக்காய்", img: "amla-a", x: 30, y: 6.5, w: 14, r: 8, note: "Sharp and sour. An old partner for honey in South Indian kitchens." },
] as const;
type NutId = (typeof NUTS)[number]["id"];

const PETALS = [
  { id: "taste", name: "Taste", note: "The flower is tart, close to cranberry. Honey rounds it off." },
  { id: "colour", name: "Colour", note: HIBISCUS_BENEFIT.text },
  { id: "drink", name: "In a glass", note: "Stir a spoon into cool water with a squeeze of lime for a quick sherbet." },
  { id: "food", name: "On a plate", note: "Spoon it over curd, cut fruit or vanilla ice cream." },
  { id: "home", name: "At home here", note: "Sembaruthi (செம்பருத்தி) grows in gardens across Tamil Nadu." },
] as const;
type PetalId = (typeof PETALS)[number]["id"];

const SERVE = [
  { id: "toast", name: "Toast", note: "Butter first, then honey, while the toast is hot." },
  { id: "water", name: "Warm water", note: "Let the water cool until you can sip it, then stir in a spoon." },
  { id: "curd", name: "Curd", note: "A spoon over thick curd, with whatever fruit is ripe." },
  { id: "dosa", name: "Dosa", note: "Drizzle over a plain ghee dosa and fold." },
] as const;

const has = (p: Product, word: string) => `${p.slug} ${p.name}`.toLowerCase().includes(word);
const buzz = () => {
  try {
    navigator.vibrate?.(12);
  } catch {}
};

function NutsPanel({ product, picked, setPicked }: { product?: Product; picked: NutId[]; setPicked: Dispatch<SetStateAction<NutId[]>> }) {
  const [last, setLast] = useState<NutId | null>(null);
  const jar = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const full = picked.length === NUTS.length;
  const current = NUTS.find((n) => n.id === last);

  const toggle = (id: NutId, e: MouseEvent<HTMLButtonElement>) => {
    buzz();
    setLast(id);
    if (picked.includes(id)) return setPicked((p) => p.filter((x) => x !== id));
    const from = e.currentTarget.querySelector("img")?.getBoundingClientRect();
    setPicked((p) => (p.includes(id) ? p : [...p, id]));
    if (reduced || !from) return;
    // The piece arcs from the tray into its resting place in the jar.
    requestAnimationFrame(() => {
      const el = jar.current?.querySelector<HTMLElement>(`[data-nut="${id}"]`);
      if (!el) return;
      const to = el.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      el.animate(
        [
          { translate: `${dx}px ${dy}px`, rotate: "-90deg", easing: "cubic-bezier(.3,0,.4,1)" },
          { translate: `${dx * 0.25}px ${Math.min(dy, 0) - 70}px`, rotate: "20deg", offset: 0.6, easing: "cubic-bezier(.5,0,.9,.6)" },
          { translate: "0px 5px", rotate: "0deg", offset: 0.9 },
          { translate: "0px 0px", rotate: "0deg" },
        ],
        { duration: 620 },
      );
    });
  };

  const names = NUTS.filter((n) => picked.includes(n.id)).map((n) => n.name);
  // Favourites, not an order: LK has not confirmed the recipe or that it makes custom mixes.
  const message = `Hi ${BRAND.shortName}, I'd like to know about Honey Mixed Nuts: what is in the jar, and the price?${names.length ? ` My favourites are: ${names.join(", ")}.` : ""}`;

  return (
    <div className="hb-panel">
      <div className="hb-stage hb-stage-nuts">
        <div ref={jar} className="hb-jar" data-full={full || undefined}>
          {/* eslint-disable @next/next/no-img-element */}
          <img src={`${IMG}/jar-open.webp`} alt="An open jar of Honey Mixed Nuts" width={720} height={897} loading="lazy" decoding="async" className="hb-jar-img" />
          {NUTS.map(
            (n) =>
              picked.includes(n.id) && (
                <span key={n.id} data-nut={n.id} className="hb-piece" style={{ left: `${n.x}%`, top: `${n.y}%`, width: `${n.w}%` }}>
                  <img src={`${IMG}/${n.img}.webp`} alt="" width={260} height={300} style={{ transform: `rotate(${n.r}deg)` }} />
                </span>
              ),
          )}
          {/* eslint-enable @next/next/no-img-element */}
        </div>
        <p className="hb-count" aria-hidden="true">
          <b>{picked.length}</b> of {NUTS.length} added
        </p>
        <span className="hb-art">Illustrative image</span>
      </div>

      <div className="hb-side">
        <h3 className="lk-display-3 text-ink">Tap your favourites</h3>
        <ul className="hb-tray" aria-label="Nuts and fruit">
          {NUTS.map((n) => {
            const on = picked.includes(n.id);
            return (
              <li key={n.id}>
                <button type="button" aria-pressed={on} onClick={(e) => toggle(n.id, e)} className="hb-nut">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${IMG}/${n.img}.webp`} alt="" width={260} height={300} loading="lazy" decoding="async" />
                  <span className="hb-nut-name">{n.name}</span>
                  <span lang="ta" className="hb-nut-ta">{n.ta}</span>
                  {on && <Check aria-hidden="true" className="hb-tick" />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="hb-note" aria-live="polite">
          {current ? (
            <>
              <b>{current.name}.</b> {current.note}
            </>
          ) : (
            "Tap one to drop it in."
          )}
        </p>
        <div className="hb-actions">
          <WhatsAppButton label="Ask for the price" variant="honey" size="lg" message={message} />
          {product && <Button label={`See the ${product.weight} jar`} variant="ghost" size="lg" href={`/product/${product.slug}`} as={Link} />}
        </div>
        <p className="hb-fine">Nuts and fruit usually set in honey. Ask us what is in our jar before you order.</p>
      </div>
    </div>
  );
}

function HibiscusPanel({ product }: { product?: Product }) {
  const [seen, setSeen] = useState<PetalId[]>(["taste"]);
  const [open, setOpen] = useState<PetalId>("taste");
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const note = PETALS.find((p) => p.id === open)!;
  const pick = (id: PetalId) => {
    buzz();
    setOpen(id);
    setSeen((s) => (s.includes(id) ? s : [...s, id]));
  };
  return (
    <div className="hb-panel">
      <div className="hb-stage hb-stage-hibiscus">
        {/* Pointer shortcut only: the buttons beside it do the same for keyboard and screen readers. */}
        <svg viewBox="-150 -150 300 300" className="hb-flower" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}p`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="135">
              <stop offset="0" stopColor="#4a0c1b" />
              <stop offset=".28" stopColor="#8d1c31" />
              <stop offset=".75" stopColor="#bf3a48" />
              <stop offset="1" stopColor="#d2616a" />
            </radialGradient>
          </defs>
          <g className="hb-leaves">
            <path d="M-40 60C-120 60-140 110-146 138C-100 140-52 118-22 74Z" />
            <path d="M40 62C104 52 134 84 146 122C102 130 52 114 24 78Z" />
          </g>
          {PETALS.map((p, i) => (
            <g key={p.id} transform={`rotate(${i * 72})`}>
              <g className="hb-petal" data-open={seen.includes(p.id) || undefined} data-current={open === p.id || undefined} onClick={() => pick(p.id)}>
                <path
                  fill={`url(#${uid}p)`}
                  d="M0 4C-18-22-62-58-58-98C-55-122-38-124-28-133C-16-126-8-136 4-137C16-134 22-126 33-128C50-122 62-106 57-84C52-54 20-26 0 4Z"
                />
                <path className="hb-vein" d="M0-8C-3-50-5-88-6-122M-2-20C-16-52-32-78-40-106M2-20C16-52 30-76 40-104" />
              </g>
            </g>
          ))}
          <g className="hb-stamen" data-open={seen.length === PETALS.length || undefined}>
            <path d="M0 0C6-22 18-44 40-66" />
            {[
              [40, -66], [33, -68], [44, -58], [28, -58], [38, -50], [22, -50], [31, -42], [16, -40],
            ].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="3.6" />
            ))}
          </g>
        </svg>
        <p className="hb-count" aria-hidden="true">
          <b>{seen.length}</b> of {PETALS.length} petals open
        </p>
      </div>

      <div className="hb-side">
        <h3 className="lk-display-3 text-ink">Open the hibiscus</h3>
        <div className="hb-chips" role="group" aria-label="About hibiscus honey">
          {PETALS.map((p) => (
            <button key={p.id} type="button" className="hb-chip" aria-pressed={open === p.id} onClick={() => pick(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
        <p className="hb-note" aria-live="polite">
          <b>{note.name}.</b> {note.note}
        </p>
        <div className="hb-actions">
          {product && !isEnquiryOnly(product) ? (
            <Button label="See hibiscus honey" variant="honey" size="lg" href={`/product/${product.slug}`} as={Link} />
          ) : (
            <WhatsAppButton label="Ask about hibiscus honey" variant="honey" size="lg" message={`Hi ${BRAND.shortName}, I'd like to know about Hibiscus Honey: is it available, and the pack sizes and price?`} />
          )}
        </div>
        <p className="hb-fine">These notes are about the hibiscus flower in food. Ask us for the details of our hibiscus honey.</p>
      </div>
    </div>
  );
}

function HoneyPanel({ product }: { product: Product }) {
  const { addToCart } = useCartActions();
  const packs = product.variants?.length ? product.variants : [{ size: product.weight, price: product.price }];
  const firstOk = packs.findIndex((v) => getAvailability(product, v.size).purchasable);
  const [size, setSize] = useState(packs[Math.max(0, firstOk)]?.size || product.weight);
  const [serve, setServe] = useState<(typeof SERVE)[number]["id"]>("toast");
  const [added, setAdded] = useState(false);
  const image = product.image; // already checked on the server (withUsableImages)
  const can = getAvailability(product, size);
  const pack = packs.find((v) => v.size === size);
  const price = unitPriceOf(product, product.variants?.length ? (pack as NonNullable<Product["variants"]>[number]) : undefined);
  const note = SERVE.find((s) => s.id === serve)!;

  const add = (e: MouseEvent) => {
    if (!addToCart(product, 1, size, e)) return;
    buzz();
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="hb-panel">
      <div className="hb-stage hb-stage-photo">
        {image && <Image src={image} unoptimized={isRemoteImage(image)} alt={product.name} fill sizes="(max-width: 1023px) 100vw, 50vw" className="object-cover" />}
        {image?.startsWith("/images/lk/products/") && <span className="hb-art">Illustrative image</span>}
      </div>
      <div className="hb-side">
        <h3 className="lk-display-3 text-ink">{product.name}</h3>
        <div className="hb-chips" role="group" aria-label="How to have it">
          {SERVE.map((s) => (
            <button key={s.id} type="button" className="hb-chip" aria-pressed={serve === s.id} onClick={() => setServe(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        <p className="hb-note" aria-live="polite">
          <b>{note.name}.</b> {note.note}
        </p>
        <div className="hb-packs" role="group" aria-label="Pack size">
          {packs.map((v) => {
            const pr = unitPriceOf(product, product.variants?.length ? (v as NonNullable<Product["variants"]>[number]) : undefined);
            return (
              <button key={v.size} type="button" aria-pressed={v.size === size} disabled={!getAvailability(product, v.size).purchasable} onClick={() => setSize(v.size)} className="hb-pack">
                <span>{v.size}</span>
                <b>{formatINR(pr)}</b>
              </button>
            );
          })}
        </div>
        <div className="hb-actions">
          <Button
            label={added ? "Added to cart" : can.purchasable ? `Add ${size} for ${formatINR(price)}` : can.label || "Not available"}
            variant="honey"
            size="lg"
            isDisabled={!can.purchasable}
            icon={added ? <Check className="size-5" /> : <Plus className="size-5" />}
            onClick={add}
          />
          <Button label="Details" variant="ghost" size="lg" href={`/product/${product.slug}`} as={Link} />
        </div>
      </div>
    </div>
  );
}

export function HoneyBench({ products }: { products: Product[] }) {
  const reduced = usePrefersReducedMotion();
  const [picked, setPicked] = useState<NutId[]>([]); // kept here so the picks survive a tab change
  const tabs = useMemo(() => {
    const nuts = products.find((p) => has(p, "nut"));
    const hibiscus = products.find((p) => has(p, "hibiscus"));
    const honeys = products.filter((p) => p !== nuts && p !== hibiscus && !isEnquiryOnly(p)).slice(0, 4);
    return [
      { id: "nuts", label: "Mixed nuts", panel: <NutsPanel product={nuts} picked={picked} setPicked={setPicked} /> },
      { id: "hibiscus", label: "Hibiscus", panel: <HibiscusPanel product={hibiscus} /> },
      ...honeys.map((p) => ({ id: p.slug, label: p.name.replace(/\s*honey\s*/i, " ").trim() || p.name, panel: <HoneyPanel product={p} /> })),
    ];
  }, [products, picked]);
  const [active, setActive] = useState("nuts");
  const index = Math.max(0, tabs.findIndex((t) => t.id === active));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const show = (i: number, focus = false) => {
    const n = (i + tabs.length) % tabs.length;
    setActive(tabs[n].id);
    const el = refs.current[n];
    if (focus) el?.focus({ preventScroll: true });
    // Bring the tab into view sideways only: never move the page.
    const row = el?.parentElement;
    if (el && row) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") show(index + 1, true);
    else if (e.key === "ArrowLeft") show(index - 1, true);
    else if (e.key === "Home") show(0, true);
    else if (e.key === "End") show(tabs.length - 1, true);
    else return;
    e.preventDefault();
  };

  return (
    <section aria-labelledby="bench-title" className="hb" data-guide-clear data-testid="honey-bench">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 id="bench-title" className="lk-display-2 text-ink">Pick a honey and make it yours</h2>
        <div role="tablist" aria-label="Honeys" className="hb-tabs" onKeyDown={onKey}>
          {tabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`hb-tab-${t.id}`}
              aria-controls="hb-panel"
              aria-selected={i === index}
              tabIndex={i === index ? 0 : -1}
              onClick={() => show(i)}
              className="hb-tab"
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="hb-panel" aria-labelledby={`hb-tab-${tabs[index].id}`} key={tabs[index].id} className="hb-swap">
          {tabs[index].panel}
        </div>
      </div>
    </section>
  );
}
