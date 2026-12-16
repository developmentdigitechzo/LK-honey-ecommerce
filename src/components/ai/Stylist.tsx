"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, ShoppingBag, Sparkles, Wand2 } from "lucide-react";
import { useCatalog, useSkin } from "./useStyle";
import { OCCASIONS, FEELS, LOOKS, stylistPicks, completeTheLook, UNDERTONE_TEXT, type StylistAnswers, type ProductLite, type ShadeMood } from "@/lib/style-intel";
import { useCart } from "@/context/CartContext";

const MOODS: { key: ShadeMood; label: string; hint: string; swatches: string[] }[] = [
  { key: "mine", label: "Shades that suit my skin", hint: "Uses your Shade Mirror result", swatches: ["#b1276f", "#9d6b8f", "#d8b582"] },
  { key: "pastel", label: "Soft pastels", hint: "Blush, lilac, dusty rose", swatches: ["#efb7cf", "#b79ccc", "#c98f9c"] },
  { key: "jewel", label: "Deep jewel tones", hint: "Plum, berry, navy", swatches: ["#663a8b", "#7a2343", "#1f2c4d"] },
  { key: "neutral", label: "Neutrals & black", hint: "Ivory, champagne, black", swatches: ["#efe6d6", "#d8b582", "#1d1a22"] },
];

const STEPS = ["occasion", "feel", "look", "mood"] as const;

export const Stylist: React.FC = () => {
  const cat = useCatalog();
  const skin = useSkin();
  const { addToCart } = useCart();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Partial<StylistAnswers>>({});
  const [note, setNote] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const done = step >= STEPS.length;

  const picks = useMemo(() => (done && cat ? stylistPicks(a as StylistAnswers, cat.products, skin, 3) : []), [done, cat, a, skin]);
  const look = useMemo(() => (picks[0] && cat ? completeTheLook(picks[0].product, cat.products, cat.together[picks[0].product.slug] || {}, 2) : []), [picks, cat]);

  useEffect(() => {
    if (!done || !picks.length) return;
    setNote(null);
    fetch("/api/style/note", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...a, undertone: a.mood === "mine" ? skin?.undertone : undefined, picks: picks.map((p) => p.product.name) }),
    })
      .then((r) => r.json())
      .then((j) => setNote(j.note || null))
      .catch(() => setNote(null));
  }, [done, picks, a, skin]);

  const choose = (k: (typeof STEPS)[number], v: string) => {
    setA((x) => ({ ...x, [k]: v }));
    setStep((s) => s + 1);
  };

  const addAll = () => {
    const items: ProductLite[] = [picks[0]?.product, ...look].filter(Boolean) as ProductLite[];
    items.forEach((p) => addToCart(p as any, 1, p.weight));
    setAdded(true);
  };
  const lookTotal = [picks[0]?.product, ...look].filter(Boolean).reduce((s, p) => s + (p as ProductLite).price, 0);

  const Option: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button onClick={onClick} aria-pressed={on} className={`w-full text-left rounded-2xl border-2 px-4 py-3.5 min-h-[60px] transition-all active:scale-[.98] ${on ? "border-[#663a8b] bg-[#f8f0fa]" : "border-[#efd9ea] bg-white hover:border-[#c9a6d6]"}`}>
      {children}
    </button>
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      {/* progress (visibility of status) */}
      <div className="flex items-center gap-3 mb-6">
        {step > 0 && (
          <button onClick={() => { setStep((s) => Math.max(0, s - 1)); setAdded(false); }} aria-label="Back" className="w-10 h-10 rounded-full border border-[#d9c2e0] bg-white inline-flex items-center justify-center text-[#663a8b]">
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="flex-1">
          <div className="flex justify-between text-[11px] font-bold uppercase tracking-[.16em] text-[#8d2560]">
            <span>{done ? "Your look" : `Step ${step + 1} of 4`}</span>
            <span className="text-stone-400">{Math.min(step, 4) * 25}%</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-[#efe1f0] overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#663a8b] to-[#b1276f] transition-all duration-500" style={{ width: `${Math.min(step, 4) * 25}%` }} />
          </div>
        </div>
      </div>

      {step === 0 && (
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">Where will you wear it?</h2>
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
            {OCCASIONS.map((o) => (
              <Option key={o.key} on={a.occasion === o.key} onClick={() => choose("occasion", o.key)}>
                <b className="text-[#2d1238]">{o.label}</b>
                <span className="block text-xs text-[#5b4560]">{o.hint}</span>
              </Option>
            ))}
          </div>
        </section>
      )}
      {step === 1 && (
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">How should it feel?</h2>
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
            {FEELS.map((f) => (
              <Option key={f.key} on={a.feel === f.key} onClick={() => choose("feel", f.key)}>
                <b className="text-[#2d1238]">{f.label}</b>
              </Option>
            ))}
          </div>
        </section>
      )}
      {step === 2 && (
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">Pick your style</h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {LOOKS.map((l) => (
              <Option key={l.key} on={a.look === l.key} onClick={() => choose("look", l.key)}>
                <b className="text-[#2d1238]">{l.label}</b>
              </Option>
            ))}
          </div>
        </section>
      )}
      {step === 3 && (
        <section>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238]">Which shades do you love?</h2>
          <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
            {MOODS.map((m) => {
              const needsMirror = m.key === "mine" && !skin;
              return (
                <Option key={m.key} on={a.mood === m.key} onClick={() => (needsMirror ? undefined : choose("mood", m.key))}>
                  <span className="flex items-center gap-3">
                    <span className="flex -space-x-1.5">{m.swatches.map((s) => <span key={s} className="w-6 h-6 rounded-full border-2 border-white" style={{ background: s }} />)}</span>
                    <span className="min-w-0">
                      <b className="block text-[#2d1238]">{m.label}</b>
                      <span className="block text-xs text-[#5b4560]">
                        {needsMirror ? (
                          <>Find your tone first in the <Link href="/shade-mirror" className="underline font-semibold text-[#663a8b]">Shade Mirror</Link> (10 s)</>
                        ) : m.key === "mine" && skin ? (
                          `${UNDERTONE_TEXT[skin.undertone].title} saved`
                        ) : (
                          m.hint
                        )}
                      </span>
                    </span>
                  </span>
                </Option>
              );
            })}
          </div>
        </section>
      )}

      {done && (
        <section aria-live="polite">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] flex items-center gap-2"><Sparkles className="w-6 h-6 text-[#b1276f]" /> Picked for you</h2>
          <p className="mt-2 text-sm text-[#5b4560] min-h-[2.5rem]">
            {note ?? (
              <span className="inline-flex items-center gap-2 text-stone-400"><Loader2 className="w-4 h-4 animate-spin" /> Your stylist is writing a note…</span>
            )}
          </p>
          {!cat ? (
            <p className="text-sm text-stone-500 flex items-center gap-2 mt-4"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</p>
          ) : picks.length === 0 ? (
            <p className="mt-4 text-sm text-stone-600">Nothing matches every choice right now. <button onClick={() => setStep(0)} className="underline font-semibold text-[#663a8b]">Change answers</button> or <Link href="/shop" className="underline font-semibold text-[#663a8b]">browse all</Link>.</p>
          ) : (
            <>
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {picks.map(({ product: p, why }, i) => (
                  <li key={p.slug} className={`rounded-2xl bg-white overflow-hidden border ${i === 0 ? "border-[#b1276f] shadow-[0_14px_30px_-16px_rgba(177,39,111,.6)]" : "border-[#efd9ea]"}`}>
                    <Link href={`/product/${p.slug}`} className="relative block aspect-[4/3] sm:aspect-square bg-[#fbf3f8]">
                      <Image src={p.image} alt={p.name} fill sizes="(max-width:640px) 100vw, 260px" className="object-cover" />
                      <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${i === 0 ? "bg-[#b1276f] text-white" : "bg-white/90 text-[#663a8b]"}`}>{i === 0 ? "Top pick" : `Pick ${i + 1}`}</span>
                    </Link>
                    <div className="p-3">
                      <p className="font-semibold text-[#2d1238] text-sm leading-snug">{p.name}</p>
                      {why.length > 0 && <p className="text-[11px] text-[#8d2560] mt-1">Great for {why.slice(0, 2).join(" · ")}</p>}
                      <div className="flex items-center justify-between mt-2">
                        <span className="font-bold text-[#663a8b]">₹{p.price}</span>
                        <button onClick={() => addToCart(p as any, 1, p.weight)} className="min-h-[38px] px-3 rounded-xl bg-[#663a8b] text-white text-xs font-semibold inline-flex items-center gap-1.5"><ShoppingBag className="w-3.5 h-3.5" /> Add</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {look.length > 0 && (
                <div className="mt-6 rounded-3xl bg-[#2d1238] text-white p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#e9c98a]">Complete the look</p>
                  <div className="mt-3 flex items-center gap-3 overflow-x-auto [scrollbar-width:none]">
                    {[picks[0].product, ...look].map((p, i) => (
                      <React.Fragment key={p.slug}>
                        {i > 0 && <span className="text-white/50 text-lg">+</span>}
                        <div className="shrink-0 w-24">
                          <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-white/10"><Image src={p.image} alt={p.name} fill sizes="96px" className="object-cover" /></div>
                          <p className="text-[11px] mt-1 line-clamp-2 text-white/85">{p.name}</p>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  <button onClick={addAll} className="mt-4 w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#d8b582] to-[#f2d9a8] text-[#2d1238] font-bold inline-flex items-center justify-center gap-2">
                    {added ? <><Check className="w-5 h-5" /> The look is in your bag</> : <><ShoppingBag className="w-5 h-5" /> Add the whole look · ₹{lookTotal}</>}
                  </button>
                  {added && <Link href="/cart" className="block text-center text-sm font-semibold text-[#e9c98a] mt-3 underline">Go to bag</Link>}
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                <button onClick={() => { setStep(0); setA({}); setAdded(false); }} className="min-h-[44px] px-5 rounded-full border border-[#d9c2e0] bg-white text-[#663a8b] text-sm font-semibold inline-flex items-center gap-2"><Wand2 className="w-4 h-4" /> Start again</button>
                {!skin && <Link href="/shade-mirror" className="min-h-[44px] px-5 rounded-full border border-[#d9c2e0] bg-white text-[#663a8b] text-sm font-semibold inline-flex items-center">Find my shade</Link>}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
