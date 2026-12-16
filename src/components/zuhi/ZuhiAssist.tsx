"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Send, Sparkles, MessageCircleHeart, PhoneCall, ChevronDown, ShoppingBag, Check } from "lucide-react";
import { BRAND } from "@/lib/zuhi-knowledge";
import { useCart } from "@/context/CartContext";
import { readSkin } from "@/components/ai/useStyle";

/**
 * Floating WhatsApp CTA + "Zuhi Assist" AI chat.
 * - Chat answers via /api/chat (Claude when ANTHROPIC_API_KEY is set, instant FAQ otherwise).
 * - "Talk to our team" hands the conversation to WhatsApp or saves a call-back request in Admin → Messages.
 * Hidden on /admin and /checkout so it never distracts during payment.
 */
type Link_ = { label: string; href: string };
type CardVariant = { size: string; price?: number; color?: string; imageIndex?: number };
type Card = { id: string; slug: string; name: string; price: number; mrp?: number; image?: string; weight?: string; inStock?: boolean; stock?: number; why?: string; variants?: CardVariant[]; images?: string[] };
type Chip = { label: string; send?: string; action?: Record<string, unknown>; href?: string };
type Msg = { role: "user" | "assistant"; content: string; links?: Link_[]; products?: Card[]; chips?: Chip[] };

const QUICK = ["Which fabric is best for daily wear?", "Shipping & delivery", "Store address"];
const START_CHIPS: Chip[] = [
  { label: "✨ Help me choose", action: { type: "stylist" } },
  { label: "🎨 Colours that suit me", send: "Which colour suits me?" },
  { label: "Eid & wedding picks", send: "Hijabs for Eid and weddings" },
  { label: "Under ₹500", send: "Hijabs under ₹500" },
];

const WhatsAppIcon = ({ className = "w-6 h-6" }: { className?: string }) => (
  <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16.04 3C9.4 3 4 8.36 4 14.96c0 2.3.66 4.46 1.8 6.3L4 29l7.96-2.08a12.1 12.1 0 0 0 4.08.7C22.68 27.62 28 22.26 28 15.66 28 9.06 22.68 3 16.04 3Zm0 22.5c-1.3 0-2.6-.26-3.78-.76l-.27-.11-4.72 1.24 1.26-4.6-.18-.29a9.9 9.9 0 0 1-1.56-5.32c0-5.5 4.5-9.96 10.04-9.96 5.52 0 9.98 4.46 9.98 9.96 0 5.5-4.46 9.84-9.98 9.84Zm5.48-7.38c-.3-.15-1.78-.88-2.06-.98-.27-.1-.47-.15-.67.15-.2.3-.77.98-.95 1.18-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48a9 9 0 0 1-1.66-2.06c-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57a1.1 1.1 0 0 0-.8.37c-.27.3-1.04 1.02-1.04 2.48 0 1.47 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.17-1.43-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

export const ZuhiAssist: React.FC = () => {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "assistant", content: "Assalamu alaikum! 🌸 I'm Zuhi Assist. Tell me the occasion, colour or budget and I'll pick hijabs for you – or ask about fabrics, delivery or your order." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [callback, setCallback] = useState(false);
  const [lead, setLead] = useState({ name: "", phone: "", email: "" });
  const [leadState, setLeadState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const bodyRef = useRef<HTMLDivElement>(null);
  const { addToCart } = useCart();
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [pickedVariant, setPickedVariant] = useState<Record<string, CardVariant>>({});
  const [pickingColor, setPickingColor] = useState<Record<string, boolean>>({});

  const hidden = pathname.startsWith("/admin") || pathname.startsWith("/checkout");
  // Pages with a sticky buy bar on phones: lift the launchers above it
  const lifted = pathname.startsWith("/product/") || pathname === "/cart";
  // App-like: tuck the floating buttons away while scrolling down, bring them back on scroll up
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (Math.abs(y - last) > 8) setTucked(y > last && y > 240);
        last = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (hidden) return;
    let seen = false;
    try { seen = sessionStorage.getItem("zuhi_teaser") === "1"; } catch {}
    if (seen) return;
    const t = setTimeout(() => setShowTeaser(true), 6000);
    return () => clearTimeout(t);
  }, [hidden]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, loading, callback]);

  if (hidden) return null;

  const dismissTeaser = () => {
    setShowTeaser(false);
    try { sessionStorage.setItem("zuhi_teaser", "1"); } catch {}
  };

  const waText = encodeURIComponent(
    `Hi Zuhi Hijabs! 🌸 I'm interested in your hijabs.${
      msgs.filter((m) => m.role === "user").length ? `\n\nMy question: ${msgs.filter((m) => m.role === "user").slice(-1)[0].content}` : ""
    }`
  );
  const waLink = `https://wa.me/${BRAND.whatsapp}?text=${waText}`;

  const ask = async (text: string, action?: Record<string, unknown>) => {
    const q = text.trim();
    if (!q || loading) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.map(({ role, content }) => ({ role, content })),
          context: {
            productSlug: pathname.startsWith("/product/") ? decodeURIComponent(pathname.split("/")[2] || "") : undefined,
            skin: readSkin(),
            action,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data?.error || "error");
      setMsgs((m) => [...m, { role: "assistant", content: data.reply, links: data.links, products: data.products, chips: data.chips }]);
      if (data.handoff) setCallback(true);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Oops, I couldn't connect just now. Please tap WhatsApp below and our team will help you instantly 💜" }]);
    } finally {
      setLoading(false);
    }
  };

  const sendLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead.name.trim() || lead.phone.replace(/\D/g, "").length < 10) {
      setLeadState("error");
      return;
    }
    setLeadState("sending");
    try {
      const transcript = msgs.map((m) => `${m.role === "user" ? "Customer" : "Assist"}: ${m.content}`).join("\n").slice(-1500);
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: lead.name,
          phone: lead.phone,
          email: lead.email || "chat-lead@zuhihijabs.in",
          topic: "Chat call-back request",
          message: `Call-back requested from Zuhi Assist.\n\n${transcript}`,
        }),
      });
      setLeadState(res.ok ? "sent" : "error");
    } catch {
      setLeadState("error");
    }
  };

  return (
    <>
      {/* Launchers — stacked bottom-right, lifted above the mobile bottom bar */}
      <div
        className={`fixed right-3 sm:right-6 ${lifted ? "bottom-[150px]" : "bottom-[88px]"} lg:bottom-6 z-[60] flex flex-col items-end gap-3 pointer-events-none transition-transform duration-300 ease-out ${
          tucked && !open ? "translate-x-[calc(100%+1rem)] lg:translate-x-0" : ""
        }`}
      >
        {showTeaser && !open && (
          <div className="pointer-events-auto relative max-w-[230px] zuhi-glass rounded-2xl rounded-br-sm shadow-xl px-4 py-3 text-sm text-[#2d1238] animate-fade-up">
            <button onClick={dismissTeaser} aria-label="Dismiss" className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-stone-500 hover:text-[#b1276f]">
              <X className="w-3.5 h-3.5" />
            </button>
            <b className="font-serif">Need help choosing?</b>
            <p className="text-xs text-[#5b4560] mt-0.5">Ask Zuhi Assist or chat with us on WhatsApp 🌸</p>
          </div>
        )}

        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with Zuhi Hijabs on WhatsApp"
          className="group relative flex items-center gap-2 text-[#25D366]"
        >
          <span className="hidden sm:block opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all bg-white text-[#2d1238] text-xs font-semibold px-3 py-1.5 rounded-full shadow">
            Chat on WhatsApp
          </span>
          <span className="pointer-events-auto zuhi-ping relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-[0_10px_25px_-6px_rgba(37,211,102,.7)] group-hover:scale-110 transition-transform">
            <WhatsAppIcon className="w-7 h-7" />
          </span>
        </a>

        <button
          onClick={() => { setOpen((o) => !o); dismissTeaser(); }}
          aria-label={open ? "Close Zuhi Assist" : "Open Zuhi Assist chat"}
          aria-expanded={open}
          className="pointer-events-auto relative w-12 h-12 sm:w-14 sm:h-14 rounded-full text-white flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(177,39,111,.75)] bg-gradient-to-br from-[#663a8b] via-[#8d2560] to-[#b1276f] hover:scale-110 transition-transform"
        >
          {open ? <ChevronDown className="w-6 h-6" /> : <MessageCircleHeart className="w-6 h-6 animate-wiggle" />}
          {!open && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#f0e86c] border-2 border-white" />}
        </button>
      </div>

      {/* Chat panel */}
      <div
        role="dialog"
        aria-label="Zuhi Assist chat"
        className={`fixed z-[61] right-3 sm:right-6 ${
          lifted
            ? "bottom-[216px] max-h-[min(460px,calc(100dvh-330px))]"
            : "bottom-[152px] max-h-[min(500px,calc(100dvh-265px))]"
        } lg:bottom-20 lg:max-h-[min(500px,calc(100dvh-215px))] w-[calc(100vw-1.5rem)] sm:w-[380px] flex flex-col rounded-3xl overflow-hidden bg-white shadow-[0_30px_70px_-20px_rgba(45,18,56,.45)] border border-[#f0dcea] origin-bottom-right transition-all duration-300 ${
          open ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-90 translate-y-4 pointer-events-none"
        }`}
      >
        <div className="relative px-4 py-3.5 bg-gradient-to-r from-[#663a8b] via-[#8d2560] to-[#b1276f] text-white flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0 overflow-hidden p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon-192x192.png" alt="Zuhi Hijabs" className="w-full h-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-serif font-bold leading-tight flex items-center gap-1.5">Zuhi Assist <Sparkles className="w-3.5 h-3.5 text-[#f0e86c]" /></p>
            <p className="text-[11px] text-white/80 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7dffb0]" /> Online · replies instantly
            </p>
          </div>
          <button onClick={() => setOpen(false)} aria-label="Close chat" className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={bodyRef} className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[#fffafc]" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"} animate-fade-up`}>
              <div
                className={`max-w-[85%] text-[13px] leading-relaxed whitespace-pre-line px-3.5 py-2.5 rounded-2xl ${
                  m.role === "user" ? "bg-[#663a8b] text-white rounded-br-sm" : "bg-white text-[#2d1238] border border-[#f0dcea] rounded-bl-sm shadow-sm"
                }`}
              >
                {m.content}
                {m.links && m.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.links.map((l) =>
                      l.href.startsWith("http") ? (
                        <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#fbeef5] text-[#8d2560] hover:bg-[#f6d9e9]">
                          {l.label} ↗
                        </a>
                      ) : (
                        <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#fbeef5] text-[#8d2560] hover:bg-[#f6d9e9]">
                          {l.label} →
                        </Link>
                      )
                    )}
                  </div>
                )}
                {m.products && m.products.length > 0 && (
                  <div className="-mx-1 mt-2.5 flex gap-2 overflow-x-auto pb-1 snap-x" role="list" aria-label="Suggested products">
                    {m.products.map((p) => {
                      const variants = (p.variants || []).filter((v) => v && (v.size || v.color));
                      const needsColor = variants.length > 1 || variants.some((v) => Boolean(v.color));
                      const chosen = pickedVariant[p.slug];
                      const activeImg =
                        (chosen && typeof chosen.imageIndex === "number" && p.images?.[chosen.imageIndex]) ||
                        p.image ||
                        "/images/zuhi/cat-chiffon-collection.svg";
                      const activePrice = chosen?.price || p.price;

                      const addChosenToBag = (v: CardVariant | undefined, e: React.MouseEvent) => {
                        const img = (v && typeof v.imageIndex === "number" && p.images?.[v.imageIndex]) || p.image;
                        const weight = v?.size || p.weight;
                        addToCart(
                          { ...p, price: v?.price || p.price, weight, image: img } as any,
                          1,
                          weight,
                          e
                        );
                        setAdded((a) => ({ ...a, [p.slug]: true }));
                      };

                      return (
                        <div key={p.slug} role="listitem" className="snap-start shrink-0 w-[144px] rounded-xl border border-[#f0dcea] bg-[#fffafc] overflow-hidden flex flex-col">
                          <Link href={`/product/${p.slug}`} onClick={() => setOpen(false)} className="block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={activeImg} alt={p.name} className="w-full h-[104px] object-cover bg-[#fbeef5]" loading="lazy" />
                            <div className="px-2 pt-1.5">
                              {p.why && <span className="block text-[9px] font-bold uppercase tracking-wide text-[#b1276f] truncate">{p.why}</span>}
                              <span className="block text-[11px] font-semibold text-[#2d1238] leading-tight line-clamp-2 min-h-[28px]">{p.name}</span>
                              <span className="block text-[12px] font-bold text-[#2d1238] mt-0.5">
                                ₹{activePrice}
                                {p.mrp && p.mrp > activePrice ? <s className="ml-1 text-[10px] font-normal text-stone-400">₹{p.mrp}</s> : null}
                              </span>
                            </div>
                          </Link>

                          {needsColor && (pickingColor[p.slug] || chosen) && (
                            <div className="px-2 pt-1.5">
                              {pickingColor[p.slug] && !chosen && (
                                <span className="block text-[10px] font-semibold text-[#8d2560] mb-1">Choose colour:</span>
                              )}
                              <div className="flex flex-wrap gap-1 max-h-[68px] overflow-y-auto">
                                {variants.map((v, vi) => {
                                  const isSel = chosen?.size === v.size && chosen?.color === v.color;
                                  return (
                                    <button
                                      key={`${v.size}-${vi}`}
                                      type="button"
                                      onClick={(e) => {
                                        setPickedVariant((pv) => ({ ...pv, [p.slug]: v }));
                                        setPickingColor((pc) => ({ ...pc, [p.slug]: false }));
                                        addChosenToBag(v, e);
                                      }}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] border transition-colors ${
                                        isSel
                                          ? "border-[#663a8b] bg-[#f3e8fa] text-[#2d1238] font-semibold"
                                          : "border-[#e9c6dc] bg-white text-[#5b4560] hover:border-[#b1276f]"
                                      }`}
                                    >
                                      {v.color && (
                                        <span
                                          className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                          style={{ backgroundColor: v.color }}
                                        />
                                      )}
                                      <span className="truncate max-w-[92px]">{v.size}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="p-2 pt-1.5 mt-auto">
                            <button
                              type="button"
                              onClick={(e) => {
                                if (needsColor && !chosen) {
                                  setPickingColor((pc) => ({ ...pc, [p.slug]: true }));
                                  return;
                                }
                                addChosenToBag(chosen || variants[0], e);
                              }}
                              className={`w-full min-h-[32px] rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                                added[p.slug]
                                  ? "bg-emerald-600 text-white"
                                  : pickingColor[p.slug] && !chosen
                                    ? "bg-[#b1276f] text-white"
                                    : "bg-[#663a8b] text-white hover:bg-[#5e2170]"
                              }`}
                            >
                              {added[p.slug] ? (
                                <><Check className="w-3.5 h-3.5" /> Added</>
                              ) : pickingColor[p.slug] && !chosen ? (
                                "Select colour ↑"
                              ) : (
                                <><ShoppingBag className="w-3.5 h-3.5" /> Add to bag</>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
          {/* next-step chips for the latest answer only */}
          {!loading && msgs.length > 1 && msgs[msgs.length - 1].role === "assistant" && (msgs[msgs.length - 1].chips || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(msgs[msgs.length - 1].chips || []).map((c) =>
                c.href ? (
                  <Link key={c.label} href={c.href} onClick={() => setOpen(false)} className="text-xs px-3 py-1.5 rounded-full bg-[#fbeef5] text-[#8d2560] font-semibold hover:bg-[#f6d9e9] transition-colors">
                    {c.label}
                  </Link>
                ) : (
                  <button key={c.label} onClick={() => ask(c.send || c.label, c.action)} className="text-xs px-3 py-1.5 rounded-full border border-[#e9c6dc] text-[#663a8b] bg-white hover:bg-[#fbeef5] transition-colors">
                    {c.label}
                  </button>
                )
              )}
            </div>
          )}
          {loading && (
            <div className="flex gap-1 px-3.5 py-3 bg-white border border-[#f0dcea] rounded-2xl rounded-bl-sm w-fit">
              {[0, 1, 2].map((d) => (
                <span key={d} className="zuhi-dot w-1.5 h-1.5 rounded-full bg-[#b1276f]" style={{ animationDelay: `${d * 0.15}s` }} />
              ))}
            </div>
          )}

          {msgs.length === 1 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {START_CHIPS.map((c) => (
                <button key={c.label} onClick={() => ask(c.send || c.label, c.action)} className="text-xs px-3 py-1.5 rounded-full bg-[#fbeef5] text-[#8d2560] font-semibold hover:bg-[#f6d9e9] transition-colors">
                  {c.label}
                </button>
              ))}
              {QUICK.map((q) => (
                <button key={q} onClick={() => ask(q)} className="text-xs px-3 py-1.5 rounded-full border border-[#e9c6dc] text-[#663a8b] bg-white hover:bg-[#fbeef5] transition-colors">
                  {q}
                </button>
              ))}
              <Link href="/shade-mirror" onClick={() => setOpen(false)} className="text-xs px-3 py-1.5 rounded-full bg-[#fbeef5] text-[#8d2560] font-semibold hover:bg-[#f6d9e9] transition-colors">📷 Shade Mirror</Link>

            </div>
          )}

          {callback && (
            <form onSubmit={sendLead} className="bg-white border border-[#f0dcea] rounded-2xl p-3 space-y-2 shadow-sm">
              {leadState === "sent" ? (
                <p className="text-[13px] text-[#2d1238]">Thank you, {lead.name.split(" ")[0]}! 💜 Our team will reach you shortly.</p>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[#2d1238]">Leave your details – we&apos;ll call or WhatsApp you</p>
                  <input value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} placeholder="Your name" className="w-full text-sm px-3 py-2 rounded-xl border border-stone-200 focus:border-[#b1276f] outline-none" />
                  <input value={lead.phone} onChange={(e) => setLead({ ...lead, phone: e.target.value })} placeholder="Mobile number" inputMode="tel" className="w-full text-sm px-3 py-2 rounded-xl border border-stone-200 focus:border-[#b1276f] outline-none" />
                  <input value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} placeholder="Email (optional)" type="email" className="w-full text-sm px-3 py-2 rounded-xl border border-stone-200 focus:border-[#b1276f] outline-none" />
                  {leadState === "error" && <p className="text-[11px] text-red-600">Please enter your name and a 10-digit mobile number.</p>}
                  <button disabled={leadState === "sending"} className="w-full py-2 rounded-xl bg-[#663a8b] text-white text-sm font-semibold hover:bg-[#5e2170] disabled:opacity-60">
                    {leadState === "sending" ? "Sending…" : "Request a call-back"}
                  </button>
                </>
              )}
            </form>
          )}
        </div>

        <div className="px-3 py-2.5 border-t border-[#f3e3ee] bg-white">
          <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about fabrics, sizes, orders…"
              aria-label="Type your question"
              maxLength={500}
              className="flex-1 text-sm px-4 py-2.5 rounded-full bg-[#fbf3f8] border border-transparent focus:border-[#e3b3cf] outline-none"
            />
            <button type="submit" disabled={!input.trim() || loading} aria-label="Send" className="w-10 h-10 rounded-full bg-gradient-to-br from-[#663a8b] to-[#b1276f] text-white flex items-center justify-center disabled:opacity-40 hover:scale-105 transition-transform">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
};
