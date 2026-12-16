"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Badge, Btn, Card, Drawer, Field, PageHead, Toggle, inputCls, fmtDate, useApi } from "@/components/admin/ui";
import { Search } from "lucide-react";

type Wallet = { phone: string; name?: string; balance: number; lifetimePetals: number; lifetimeSpend: number; tier: string; referralCode?: string; birthday?: string; updatedAt: string };
const TIER_TONE: Record<string, any> = { pearl: "grey", rose: "blue", royal: "green" };

export default function LoyaltyAdmin() {
  const { call, say, ToastView } = useApi();
  const [d, setD] = useState<any>(null);
  const [s, setS] = useState<any>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Wallet | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await call("/api/admin/loyalty");
    if (r) { setD(r); setS(r.settings); }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setBusy(true);
    const r = await call("/api/admin/loyalty", { body: { action: "settings", settings: s } });
    setBusy(false);
    if (r) { say("ok", "Zuhi Petals settings saved"); load(); }
  };
  const num = (k: string, v: string) => setS({ ...s, [k]: Number(v) });
  const ref = (k: string, v: any) => setS({ ...s, referral: { ...s.referral, [k]: v } });

  const st = d?.stats;
  const wallets: Wallet[] = (d?.wallets || []).filter((w: Wallet) => !q || w.phone.includes(q.replace(/\D/g, "")) || (w.name || "").toLowerCase().includes(q.toLowerCase()));

  return (
    <AdminShell>
      <PageHead title="Zuhi Petals" sub="Loyalty that brings her back: petals on every delivered order, tiers, referral rewards and a birthday gift – all automatic." />
      {!d || !s ? (
        <p className="text-sm text-stone-500 p-6">Loading…</p>
      ) : (
        <div className="space-y-4 pb-24 lg:pb-0">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { k: "Members", v: st.members },
              { k: "Petals unredeemed", v: st.outstanding, h: `≈ ₹${Math.round(st.outstanding * s.petalValue)} liability` },
              { k: "Petals redeemed", v: st.redeemed, h: `of ${st.issued} issued` },
              { k: "Referrals", v: st.referralsRewarded, h: `${st.referralsPending} waiting for delivery` },
            ].map((x) => (
              <Card key={x.k}><p className="text-[11px] uppercase tracking-wide text-stone-400">{x.k}</p><p className="text-2xl font-bold text-[#2d1238] mt-1">{x.v}</p>{x.h && <p className="text-[11px] text-stone-500 mt-0.5">{x.h}</p>}</Card>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card title="How petals work" action={<Toggle on={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="Programme on" />}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Petals per ₹100" hint="Earned when the order is Delivered"><input type="number" min={0} className={inputCls} value={s.earnPer100} onChange={(e) => num("earnPer100", e.target.value)} /></Field>
                <Field label="₹ value of 1 petal"><input type="number" min={0} step={0.1} className={inputCls} value={s.petalValue} onChange={(e) => num("petalValue", e.target.value)} /></Field>
                <Field label="Min petals to redeem"><input type="number" min={1} className={inputCls} value={s.minRedeem} onChange={(e) => num("minRedeem", e.target.value)} /></Field>
                <Field label="Max % of an order" hint="Sets the coupon's minimum order"><input type="number" min={1} max={100} className={inputCls} value={s.maxRedeemPercent} onChange={(e) => num("maxRedeemPercent", e.target.value)} /></Field>
                <Field label="Coupon valid (days)"><input type="number" min={1} className={inputCls} value={s.couponValidDays} onChange={(e) => num("couponValidDays", e.target.value)} /></Field>
                <Field label="Birthday gift (petals)"><input type="number" min={0} className={inputCls} value={s.birthdayPetals} onChange={(e) => num("birthdayPetals", e.target.value)} /></Field>
              </div>
              <p className="text-xs text-stone-500 mt-3">Example: a ₹1,500 order earns {Math.floor((1500 / 100) * s.earnPer100)} petals (Pearl) = ₹{Math.floor((1500 / 100) * s.earnPer100 * s.petalValue)} back.</p>
            </Card>

            <Card title="Referral – give ₹, get petals" action={<Toggle on={s.referral.enabled} onChange={(v) => ref("enabled", v)} label="Referrals on" />}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Friend's discount (₹)"><input type="number" min={0} className={inputCls} value={s.referral.friendDiscount} onChange={(e) => ref("friendDiscount", Number(e.target.value))} /></Field>
                <Field label="Friend's min order (₹)"><input type="number" min={0} className={inputCls} value={s.referral.friendMinOrder} onChange={(e) => ref("friendMinOrder", Number(e.target.value))} /></Field>
                <Field label="Petals to the referrer" hint="Given when the friend's first order is delivered"><input type="number" min={0} className={inputCls} value={s.referral.referrerPetals} onChange={(e) => ref("referrerPetals", Number(e.target.value))} /></Field>
              </div>
              <p className="text-xs font-semibold text-stone-600 mt-4 mb-2">Tiers (by lifetime spend)</p>
              <div className="space-y-2">
                {s.tiers.map((t: any, i: number) => (
                  <div key={t.key} className="grid grid-cols-3 gap-2">
                    <input aria-label="Tier name" className={inputCls} value={t.name} onChange={(e) => setS({ ...s, tiers: s.tiers.map((x: any, j: number) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                    <input aria-label="From ₹" type="number" min={0} disabled={i === 0} className={inputCls} value={t.minSpend} onChange={(e) => setS({ ...s, tiers: s.tiers.map((x: any, j: number) => (j === i ? { ...x, minSpend: Number(e.target.value) } : x)) })} />
                    <input aria-label="Multiplier" type="number" min={1} step={0.05} className={inputCls} value={t.multiplier} onChange={(e) => setS({ ...s, tiers: s.tiers.map((x: any, j: number) => (j === i ? { ...x, multiplier: Number(e.target.value) } : x)) })} />
                  </div>
                ))}
                <p className="text-[11px] text-stone-400">Name · from ₹ spent · petal multiplier</p>
              </div>
            </Card>
          </div>

          <div className="flex justify-end">
            <Btn onClick={save} busy={busy} className="w-full lg:w-auto">Save settings</Btn>
          </div>

          <Card title={`Members (${d.wallets.length})`} action={
            <label className="relative block"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" /><input aria-label="Search members" className={`${inputCls} pl-9 w-full sm:w-56`} placeholder="Phone or name" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          }>
            {wallets.length === 0 ? (
              <p className="text-sm text-stone-500 py-6 text-center">No members yet. A wallet opens automatically with her first order.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {wallets.slice(0, 200).map((w) => (
                  <li key={w.phone}>
                    <button onClick={() => setOpen(w)} className="w-full text-left py-3 flex items-center gap-3 min-h-[56px] hover:bg-stone-50 rounded-lg px-1">
                      <span className="flex-1 min-w-0"><span className="block font-semibold text-[#2d1238] truncate">{w.name || "Customer"}</span><span className="block text-xs text-stone-500">+{w.phone} · ₹{Math.round(w.lifetimeSpend)} spent</span></span>
                      <Badge tone={TIER_TONE[w.tier] || "grey"}>{w.tier}</Badge>
                      <span className="w-16 text-right font-bold text-[#663a8b]">{w.balance}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {open && <WalletDrawer w={open} onClose={() => setOpen(null)} call={call} say={say} reload={load} />}
      {ToastView}
    </AdminShell>
  );
}

function WalletDrawer({ w, onClose, call, say, reload }: any) {
  const [ledger, setLedger] = useState<any[] | null>(null);
  const [wallet, setWallet] = useState(w);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await call(`/api/admin/loyalty?phone=${w.phone}`);
    if (r) { setLedger(r.ledger); if (r.wallet) setWallet(r.wallet); }
  }, [call, w.phone]);
  useEffect(() => { load(); }, [load]);
  const adjust = async () => {
    setBusy(true);
    const r = await call("/api/admin/loyalty", { body: { action: "adjust", phone: w.phone, delta: Number(delta), reason } });
    setBusy(false);
    if (r) { say("ok", "Petals updated"); setDelta(""); setReason(""); load(); reload(); }
  };
  return (
    <Drawer title={wallet.name || `+${wallet.phone}`} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-[#fbeef5] p-3"><p className="text-xl font-bold text-[#663a8b]">{wallet.balance}</p><p className="text-[10px] text-stone-500">Petals</p></div>
        <div className="rounded-xl bg-stone-50 p-3"><p className="text-xl font-bold text-[#2d1238] capitalize">{wallet.tier}</p><p className="text-[10px] text-stone-500">Tier</p></div>
        <div className="rounded-xl bg-stone-50 p-3"><p className="text-sm font-bold text-[#2d1238] mt-1">{wallet.referralCode || "—"}</p><p className="text-[10px] text-stone-500">Referral code</p></div>
      </div>
      <p className="text-xs text-stone-500 mt-2">Birthday: {wallet.birthday || "not set"} · Lifetime petals: {wallet.lifetimePetals}</p>
      <div className="mt-4 rounded-xl border border-stone-200 p-3 space-y-2">
        <p className="text-sm font-semibold text-[#2d1238]">Add or remove petals</p>
        <div className="grid grid-cols-3 gap-2">
          <input aria-label="Petals (+/-)" type="number" className={inputCls} placeholder="+50 / -20" value={delta} onChange={(e) => setDelta(e.target.value)} />
          <input aria-label="Reason" className={`${inputCls} col-span-2`} placeholder="Reason (she sees this)" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <Btn onClick={adjust} busy={busy} disabled={!Number(delta) || reason.trim().length < 3} className="w-full">Save adjustment</Btn>
      </div>
      <p className="text-sm font-semibold text-[#2d1238] mt-5 mb-2">History</p>
      {!ledger ? <p className="text-sm text-stone-500">Loading…</p> : ledger.length === 0 ? <p className="text-sm text-stone-500">No activity yet.</p> : (
        <ul className="divide-y divide-stone-100">
          {ledger.map((l: any) => (
            <li key={l.id} className="py-2 flex items-start gap-3 text-sm">
              <span className={`w-14 shrink-0 font-bold ${l.delta > 0 ? "text-emerald-700" : "text-red-600"}`}>{l.delta > 0 ? "+" : ""}{l.delta}</span>
              <span className="flex-1 min-w-0"><span className="block text-stone-700">{l.reason}</span><span className="block text-[11px] text-stone-400">{fmtDate(l.at)}{l.by ? ` · by ${l.by}` : ""}</span></span>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
