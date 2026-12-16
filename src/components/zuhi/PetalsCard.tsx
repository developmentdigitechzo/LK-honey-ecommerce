"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Flower2, Gift, Copy, Check, Cake, Share2 } from "lucide-react";

/** Zuhi Petals wallet on the account page: balance, tier progress, convert-to-coupon, referral link, birthday. */
export const PetalsCard: React.FC = () => {
  const [d, setD] = useState<any>(null);
  const [amount, setAmount] = useState(0);
  const [coupon, setCoupon] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  const [bday, setBday] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/loyalty/me").then((x) => x.json()).catch(() => null);
    if (r?.success) {
      setD(r);
      if (r.wallet) setAmount((a) => (a >= r.rules.minRedeem && a <= r.wallet.balance ? a : r.rules.minRedeem));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!d || d.enabled === false) return null;
  if (d.needsPhone)
    return (
      <div className="rounded-2xl border border-[#f1d3e4] bg-[#fff7fb] p-4 text-sm text-[#5b4560] flex items-center gap-3">
        <Flower2 className="w-5 h-5 text-[#b1276f] shrink-0" /> Add your mobile number to your profile to start collecting Zuhi Petals.
      </div>
    );

  const w = d.wallet;
  const r = d.rules;
  const canRedeem = w.balance >= r.minRedeem;
  const post = async (body: any) => {
    const res = await fetch("/api/loyalty/me", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.success) throw new Error(j.error || "Something went wrong");
    return j;
  };
  const redeem = async () => {
    setMsg(""); setBusy("redeem");
    try { const j = await post({ action: "redeem", petals: amount }); setCoupon(j.coupon); await load(); }
    catch (e: any) { setMsg(e.message); }
    setBusy("");
  };
  const saveBday = async () => {
    setMsg(""); setBusy("bday");
    try { await post({ action: "birthday", date: bday.slice(5) }); await load(); }
    catch (e: any) { setMsg(e.message); }
    setBusy("");
  };
  const copy = (t: string) => { navigator.clipboard?.writeText(t).catch(() => {}); setCopied(t); setTimeout(() => setCopied(""), 1600); };
  const shareText = w.referralCode ? `I shop my hijabs at Zuhi Hijabs 💜 Use my code ${w.referralCode} to get ₹${r.referral.friendDiscount} off your first order (above ₹${r.referral.friendMinOrder}): ${typeof window !== "undefined" ? window.location.origin : ""}/shop` : "";
  const nextPct = d.tier.next ? Math.max(4, Math.round(((d.tier.next.minSpend - d.tier.next.needed) / Math.max(1, d.tier.next.minSpend)) * 100)) : 100;
  const minOrderFor = (petals: number) => Math.ceil((petals * r.petalValue * 100) / Math.max(1, r.maxRedeemPercent));

  return (
    <section aria-label="Zuhi Petals" className="rounded-[24px] overflow-hidden border border-[#f1d3e4] bg-white shadow-sm">
      <div className="p-5 sm:p-6 bg-gradient-to-br from-[#663a8b] via-[#8d2560] to-[#b1276f] text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[.2em] text-white/70 font-semibold flex items-center gap-1.5"><Flower2 className="w-3.5 h-3.5" /> Zuhi Petals</p>
            <p className="font-serif text-4xl font-bold mt-1">{w.balance}<span className="text-base font-sans font-medium text-white/80"> petals</span></p>
            <p className="text-xs text-white/80 mt-0.5">= ₹{Math.floor(w.balance * r.petalValue)} to spend</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-bold backdrop-blur-sm">{d.tier.name}{d.tier.multiplier > 1 ? ` · ${d.tier.multiplier}×` : ""}</span>
        </div>
        {d.tier.next && (
          <div className="mt-4">
            <div className="h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white rounded-full transition-all duration-700" style={{ width: `${nextPct}%` }} /></div>
            <p className="text-[11px] text-white/80 mt-1.5">Shop ₹{Math.ceil(d.tier.next.needed)} more to become {d.tier.next.name}</p>
          </div>
        )}
        <p className="text-[11px] text-white/70 mt-3">Earn {r.earnPer100} petals per ₹100 when your order is delivered.</p>
      </div>

      <div className="p-4 sm:p-5 grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#fbf3f8] p-4">
          <p className="text-sm font-semibold text-[#2d1238] flex items-center gap-2"><Gift className="w-4 h-4 text-[#b1276f]" /> Turn petals into a coupon</p>
          {coupon ? (
            <div className="mt-3 rounded-xl border-2 border-dashed border-[#b1276f] bg-white p-3 text-center">
              <p className="font-serif text-2xl font-bold text-[#663a8b] select-all">{coupon.code}</p>
              <p className="text-xs text-[#5b4560] mt-1">₹{coupon.value} off on orders above ₹{coupon.minOrder}</p>
              <button onClick={() => copy(coupon.code)} className="mt-2 min-h-[40px] px-4 rounded-full bg-[#663a8b] text-white text-xs font-semibold inline-flex items-center gap-1.5">{copied === coupon.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === coupon.code ? "Copied" : "Copy code"}</button>
            </div>
          ) : canRedeem ? (
            <>
              <input type="range" min={r.minRedeem} max={w.balance} step={10} value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="Petals to use" className="w-full mt-4 accent-[#663a8b]" />
              <p className="text-xs text-[#5b4560]">{amount} petals → <b>₹{Math.floor(amount * r.petalValue)} off</b> on orders above ₹{minOrderFor(amount)}</p>
              <button onClick={redeem} disabled={busy === "redeem"} className="mt-3 w-full min-h-[46px] rounded-full bg-[#663a8b] hover:bg-[#5e2170] text-white text-sm font-semibold disabled:opacity-60">{busy === "redeem" ? "Creating…" : "Get my coupon"}</button>
            </>
          ) : (
            <p className="text-xs text-[#5b4560] mt-2">Collect {r.minRedeem - w.balance} more petals to unlock your first coupon.</p>
          )}
        </div>

        <div className="space-y-4">
          {r.referral.enabled && w.referralCode && (
            <div className="rounded-2xl bg-[#fbf3f8] p-4">
              <p className="text-sm font-semibold text-[#2d1238] flex items-center gap-2"><Share2 className="w-4 h-4 text-[#b1276f]" /> Gift a friend ₹{r.referral.friendDiscount}</p>
              <p className="text-xs text-[#5b4560] mt-1">You get {r.referral.referrerPetals} petals when her first order is delivered.</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => copy(w.referralCode)} className="flex-1 min-h-[44px] rounded-xl border border-dashed border-[#b1276f] bg-white font-bold text-[#663a8b] text-sm">{copied === w.referralCode ? "Copied ✓" : w.referralCode}</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-4 rounded-xl bg-[#25D366] text-white text-sm font-semibold flex items-center">Share</a>
              </div>
            </div>
          )}
          <div className="rounded-2xl bg-[#fbf3f8] p-4">
            <p className="text-sm font-semibold text-[#2d1238] flex items-center gap-2"><Cake className="w-4 h-4 text-[#b1276f]" /> Birthday gift</p>
            {!w.birthday && <p className="text-xs text-[#5b4560] mt-1">{r.birthdayPetals} petals on your birthday every year (from your next birthday if it is within 30 days).</p>}
            {w.birthday ? (
              <p className="text-xs text-[#5b4560] mt-1">Saved ({w.birthday.split("-").reverse().join("/")}). {r.birthdayPetals} petals arrive on your day 🎂</p>
            ) : (
              <div className="mt-2 flex gap-2">
                <input type="date" aria-label="Your birthday" value={bday} onChange={(e) => setBday(e.target.value)} className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-stone-200 px-3 text-base bg-white" />
                <button onClick={saveBday} disabled={!bday || busy === "bday"} className="min-h-[44px] px-4 rounded-xl bg-[#663a8b] text-white text-sm font-semibold disabled:opacity-50">Save</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {msg && <p role="alert" className="px-5 pb-3 text-xs text-red-600">{msg}</p>}

      {d.history?.length > 0 && (
        <details className="border-t border-stone-100 px-5 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-[#2d1238] min-h-[32px] flex items-center">Petals history</summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {d.history.map((h: any, i: number) => (
              <li key={i} className="py-2 flex gap-3"><span className={`w-12 shrink-0 font-bold ${h.delta > 0 ? "text-emerald-700" : "text-red-600"}`}>{h.delta > 0 ? "+" : ""}{h.delta}</span><span className="flex-1 text-stone-600">{h.reason}</span><span className="text-[11px] text-stone-400 whitespace-nowrap">{new Date(h.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span></li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};
