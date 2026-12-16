"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, Gift, Check } from "lucide-react";

/**
 * Shows the popups built in Admin → Popups & Bar.
 * Picks the first live popup that matches this page and visitor, waits for its trigger
 * (delay / scroll depth / exit intent) and respects its frequency. Never shows on admin or checkout.
 */
type Popup = {
  id: string;
  type: "whatsapp_optin" | "offer" | "announcement" | "push_optin";
  title: string;
  text: string;
  buttonText: string;
  buttonLink?: string;
  couponCode?: string;
  trigger: "delay" | "scroll" | "exit";
  triggerValue: number;
  pages: "all" | "home" | "shop" | "product" | "custom";
  customPaths?: string;
  audience: "all" | "new" | "returning";
  frequencyDays: number;
};

const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch {} },
};
const ss = {
  get(k: string) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { sessionStorage.setItem(k, v); } catch {} },
};

function pageMatches(p: Popup, path: string) {
  if (p.pages === "all") return true;
  if (p.pages === "home") return path === "/";
  if (p.pages === "shop") return path.startsWith("/shop") || path.startsWith("/category");
  if (p.pages === "product") return path.startsWith("/product/");
  return (p.customPaths || "").split(",").map((s) => s.trim()).filter(Boolean).some((c) => path === c || path.startsWith(c.endsWith("/") ? c : c + "/"));
}

function pushAskable() {
  try {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Notification.permission === "default";
  } catch {
    return false;
  }
}

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Registers /sw.js, asks permission and stores the subscription. Throws a friendly message on failure. */
async function subscribePush() {
  const k = await fetch("/api/push/key").then((r) => r.json()).catch(() => null);
  if (!k?.publicKey) throw new Error("Notifications are not switched on yet.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("No problem – you can allow notifications later from your browser.");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.publicKey) }));
  const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
  if (!r.ok) throw new Error("Could not save. Please try again.");
}

function eligible(p: Popup, path: string, returning: boolean) {
  if (!pageMatches(p, path)) return false;
  if (p.type === "push_optin" && !pushAskable()) return false;
  if (p.audience === "new" && returning) return false;
  if (p.audience === "returning" && !returning) return false;
  if (ls.get(`zuhi_popup_done_${p.id}`)) return false;
  if (p.frequencyDays === 0) return !ss.get(`zuhi_popup_${p.id}`);
  const last = Number(ls.get(`zuhi_popup_${p.id}`) || 0);
  return Date.now() - last > p.frequencyDays * 86_400_000;
}

const track = (id: string, event: "view" | "convert") =>
  fetch("/api/popups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, event }) }).catch(() => {});

export const PopupHost: React.FC = () => {
  const path = usePathname() || "/";
  const [popups, setPopups] = useState<Popup[] | null>(null);
  const [show, setShow] = useState<Popup | null>(null);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  const returning = useRef(false);
  const blocked = path.startsWith("/admin") || path.startsWith("/checkout");

  useEffect(() => {
    returning.current = !!ls.get("zuhi_seen");
    ls.set("zuhi_seen", "1");
    fetch("/api/popups").then((r) => (r.ok ? r.json() : null)).then((d) => setPopups(d?.popups || [])).catch(() => setPopups([]));
  }, []);

  useEffect(() => {
    if (!popups || blocked || show || ss.get("zuhi_popup_shown_this_page") === path) return;
    const p = popups.find((x) => eligible(x, path, returning.current));
    if (!p) return;
    let done = false;
    const open = () => {
      if (done) return;
      done = true;
      ss.set("zuhi_popup_shown_this_page", path);
      ss.set(`zuhi_popup_${p.id}`, "1");
      ls.set(`zuhi_popup_${p.id}`, String(Date.now()));
      setState("idle");
      setShow(p);
      track(p.id, "view");
    };
    if (p.trigger === "delay") {
      const t = setTimeout(open, Math.max(0, p.triggerValue) * 1000);
      return () => clearTimeout(t);
    }
    if (p.trigger === "scroll") {
      const onScroll = () => {
        const h = document.documentElement;
        const pct = ((h.scrollTop + window.innerHeight) / Math.max(1, h.scrollHeight)) * 100;
        if (pct >= Math.max(5, p.triggerValue)) open();
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
    // exit intent: mouse leaves through the top on desktop; on phones fall back to 25 s
    const onLeave = (e: MouseEvent) => { if (e.clientY <= 0) open(); };
    document.addEventListener("mouseout", onLeave);
    const mobile = window.matchMedia("(max-width: 1023px)").matches ? setTimeout(open, 25_000) : undefined;
    return () => { document.removeEventListener("mouseout", onLeave); if (mobile) clearTimeout(mobile); };
  }, [popups, path, blocked, show]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShow(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  if (!show || blocked) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (phone.replace(/\D/g, "").length !== 10) { setErr("Enter your 10-digit mobile number."); return; }
    if (!consent) { setErr("Please tick the box so we can message you."); return; }
    setState("sending");
    try {
      const r = await fetch("/api/optin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, consent: true, source: `popup:${show.id}` }) });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || "Could not save");
      setState("done");
      ls.set(`zuhi_popup_done_${show.id}`, "1");
      track(show.id, "convert");
    } catch (ex: any) {
      setState("error");
      setErr(ex.message || "Something went wrong. Please try again.");
    }
  };

  const allowPush = async () => {
    setErr("");
    setState("sending");
    try {
      await subscribePush();
      setState("done");
      ls.set(`zuhi_popup_done_${show.id}`, "1");
      track(show.id, "convert");
    } catch (ex: any) {
      setState("error");
      setErr(ex.message || "Something went wrong.");
    }
  };

  const ctaClick = () => {
    track(show.id, "convert");
    ls.set(`zuhi_popup_done_${show.id}`, "1");
    setShow(null);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="zuhi-popup-title">
      <button aria-label="Close" onClick={() => setShow(null)} className="absolute inset-0 bg-[#2d1238]/55 backdrop-blur-[2px] animate-fade-in" />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-6 sm:p-8 shadow-[0_30px_70px_-20px_rgba(45,18,56,.5)] animate-fade-up">
        <button onClick={() => setShow(null)} aria-label="Close" className="absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center text-stone-500 hover:bg-[#fbeef5] hover:text-[#8d2560]">
          <X className="w-5 h-5" />
        </button>
        <div className="w-14 h-14 rounded-full bg-[#fbeef5] text-[#b1276f] flex items-center justify-center mb-4">
          {state === "done" ? <Check className="w-7 h-7" /> : <Gift className="w-7 h-7" />}
        </div>
        {state === "done" ? (
          <>
            <h2 id="zuhi-popup-title" className="font-serif text-2xl font-bold text-[#2d1238]">You are in! 💜</h2>
            <p className="text-sm text-[#5b4560] mt-2 leading-relaxed">{show.type === "push_optin" ? "We will tap you only for new drops and member offers." : "Thank you for joining the Zuhi circle on WhatsApp."}</p>
            {show.couponCode && (
              <div className="mt-4 rounded-2xl border-2 border-dashed border-[#b1276f] bg-[#fff7fb] p-4 text-center">
                <p className="text-xs uppercase tracking-widest text-[#8d2560] font-bold">Your code</p>
                <p className="font-serif text-3xl font-bold text-[#663a8b] mt-1 select-all">{show.couponCode}</p>
                <p className="text-xs text-[#5b4560] mt-1">Apply it at checkout.</p>
              </div>
            )}
            <Link href="/shop" onClick={() => setShow(null)} className="mt-5 w-full inline-flex justify-center items-center min-h-[48px] rounded-full bg-[#663a8b] hover:bg-[#5e2170] text-white font-semibold">
              Start shopping
            </Link>
          </>
        ) : (
          <>
            <h2 id="zuhi-popup-title" className="font-serif text-2xl sm:text-[26px] font-bold text-[#2d1238] leading-tight">{show.title}</h2>
            <p className="text-sm text-[#5b4560] mt-2 leading-relaxed">{show.text}</p>
            {show.type === "push_optin" ? (
              <div className="mt-5 space-y-2">
                {err && <p className="text-xs text-red-600" role="alert">{err}</p>}
                <button onClick={allowPush} disabled={state === "sending"} className="w-full min-h-[48px] rounded-full bg-[#663a8b] hover:bg-[#5e2170] text-white font-semibold disabled:opacity-60">
                  {state === "sending" ? "Waiting for your browser…" : show.buttonText || "Allow notifications"}
                </button>
                <button onClick={() => setShow(null)} className="w-full min-h-[44px] rounded-full text-sm font-semibold text-[#5b4560] hover:bg-[#fbeef5]">Not now</button>
              </div>
            ) : show.type === "whatsapp_optin" ? (
              <form onSubmit={submit} className="mt-5 space-y-3">
                <label className="block text-xs font-semibold text-stone-600">
                  WhatsApp number
                  <span className="mt-1.5 flex min-h-[48px] rounded-xl border border-stone-200 focus-within:border-[#b1276f] overflow-hidden">
                    <span className="px-3 flex items-center bg-[#fbf3f8] border-r border-stone-200 font-semibold text-[#2d1238]">+91</span>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      className="flex-1 min-w-0 px-3 text-base outline-none"
                    />
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-[#5b4560] leading-relaxed">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#663a8b]" />
                  I agree to receive WhatsApp messages from Zuhi Hijabs. Reply STOP anytime.
                </label>
                {err && <p className="text-xs text-red-600" role="alert">{err}</p>}
                <button disabled={state === "sending"} className="w-full min-h-[48px] rounded-full bg-[#663a8b] hover:bg-[#5e2170] text-white font-semibold disabled:opacity-60">
                  {state === "sending" ? "Saving…" : show.buttonText}
                </button>
              </form>
            ) : (
              <div className="mt-5">
                {show.couponCode && (
                  <p className="mb-3 text-center text-sm text-[#5b4560]">
                    Use code <b className="text-[#663a8b] select-all">{show.couponCode}</b> at checkout
                  </p>
                )}
                <Link href={show.buttonLink || "/shop"} onClick={ctaClick} className="w-full inline-flex justify-center items-center min-h-[48px] rounded-full bg-[#663a8b] hover:bg-[#5e2170] text-white font-semibold">
                  {show.buttonText}
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
