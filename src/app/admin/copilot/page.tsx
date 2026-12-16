"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { Badge, Btn, Card, Field, PageHead, Toggle, inputCls, useApi } from "@/components/admin/ui";
import { ArrowRight, CheckCircle2, Moon, Plus, RefreshCw, Sparkles, Trash2, TrendingDown, TrendingUp } from "lucide-react";

const inr = (n: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const IMPACT: Record<string, any> = { high: "red", medium: "blue", low: "grey" };

export default function CopilotPage() {
  const { call, say, ToastView } = useApi();
  const [d, setD] = useState<any>(null);
  const [occ, setOcc] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setBusy("load");
    const [c, o] = await Promise.all([call("/api/admin/copilot"), call("/api/admin/occasions")]);
    if (c) setD(c);
    if (o) setOcc(o.occasions);
    setBusy("");
  }, [call]);
  useEffect(() => {
    load();
  }, [load]);

  const saveOcc = async () => {
    setBusy("occ");
    const r = await call("/api/admin/occasions", { body: { occasions: occ } });
    setBusy("");
    if (r) {
      setOcc(r.occasions);
      say("ok", "Occasion calendar saved");
    }
  };
  const setO = (i: number, k: string, v: any) => setOcc((list) => (list || []).map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const k = d?.kpis;
  const change = k && k.revenuePrev7 ? Math.round(((k.revenue7 - k.revenuePrev7) / k.revenuePrev7) * 100) : null;

  return (
    <AdminShell>
      <PageHead
        title="AI Sales Copilot"
        sub="Your week in numbers, the most valuable next actions, and the automations already working for you."
        action={<Btn variant="ghost" busy={busy === "load"} onClick={load}><RefreshCw className="w-4 h-4" /> Refresh</Btn>}
      />
      {!d ? (
        <p className="text-sm text-stone-500 p-6">Analysing your store…</p>
      ) : (
        <div className="space-y-4 pb-24 lg:pb-0">
          {/* AI brief */}
          <div className="rounded-2xl bg-gradient-to-br from-[#2d1238] to-[#663a8b] text-white p-5">
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#e9c98a] flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> This week's brief</p>
            <div className="mt-2 text-sm leading-relaxed whitespace-pre-line text-white/90">{d.brief?.text}</div>
            <p className="mt-3 text-[11px] text-white/50">
              {d.brief?.by === "rules" ? "Written from your numbers. Add ANTHROPIC_API_KEY or GEMINI_API_KEY for an AI-written brief." : `Written by ${d.brief?.by === "claude" ? "Claude" : "Gemini"} from totals only — no customer details are shared.`}
            </p>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Card>
              <p className="text-[11px] uppercase tracking-wide text-stone-400">Revenue · 7 days</p>
              <p className="text-2xl font-bold text-[#2d1238] mt-1">{inr(k.revenue7)}</p>
              {change !== null && (
                <p className={`text-[11px] mt-0.5 flex items-center gap-1 ${change >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {change >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {change >= 0 ? "+" : ""}{change}% vs last week
                </p>
              )}
            </Card>
            <Card><p className="text-[11px] uppercase tracking-wide text-stone-400">Orders · 7 days</p><p className="text-2xl font-bold text-[#2d1238] mt-1">{k.orders7}</p></Card>
            <Card><p className="text-[11px] uppercase tracking-wide text-stone-400">Average order</p><p className="text-2xl font-bold text-[#2d1238] mt-1">{inr(k.aov7)}</p></Card>
            <Card><p className="text-[11px] uppercase tracking-wide text-stone-400">Repeat customers</p><p className="text-2xl font-bold text-[#2d1238] mt-1">{Math.round(k.repeatRate * 100)}%</p><p className="text-[11px] text-stone-500">bought 2+ times</p></Card>
            <Card className="col-span-2 lg:col-span-1"><p className="text-[11px] uppercase tracking-wide text-stone-400">WhatsApp subscribers</p><p className="text-2xl font-bold text-[#2d1238] mt-1">{k.subscribers}</p></Card>
          </div>

          <div className="grid lg:grid-cols-[1fr_360px] gap-4">
            {/* Opportunities */}
            <Card title="Do this next">
              {d.opportunities.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">Nothing urgent. As orders and subscribers grow, ideas appear here.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {d.opportunities.map((o: any) => (
                    <li key={o.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge tone={IMPACT[o.impact]}>{o.impact}</Badge>
                          {o.done && <span className="text-[11px] text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> handled</span>}
                        </div>
                        <p className="font-semibold text-[#2d1238] mt-1">{o.title}</p>
                        <p className="text-xs text-stone-500 mt-0.5">{o.detail}</p>
                      </div>
                      {o.action && (
                        <Link href={o.action.href} className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#663a8b] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5">
                          {o.action.label} <ArrowRight className="w-4 h-4" />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="space-y-4">
              <Card title="Automations working for you · 7 days">
                <ul className="text-sm space-y-2">
                  {[
                    ["Bag reminders", d.automations.cartReminders],
                    ["Browse nudges", d.automations.browseNudges],
                    ["Welcome series", d.automations.welcome],
                    ["Wishlist alerts", d.automations.wishlistAlerts],
                    ["New-arrival alerts", d.automations.newArrivals],
                  ].map(([l, n]) => (
                    <li key={l as string} className="flex justify-between"><span className="text-stone-600">{l}</span><b className="text-[#2d1238]">{n as number}</b></li>
                  ))}
                </ul>
                <Link href="/admin/whatsapp" className="mt-3 inline-block text-xs font-semibold text-[#663a8b] underline">See the message log</Link>
              </Card>
              <Card title="Shade Mirror insights">
                {d.tones.total ? (
                  <>
                    <p className="text-xs text-stone-500 mb-2">{d.tones.total} signed-in shoppers found their tone</p>
                    {(["warm", "cool", "neutral"] as const).map((t) => (
                      <div key={t} className="mb-2">
                        <div className="flex justify-between text-xs"><span className="capitalize text-stone-600">{t}</span><span>{Math.round((d.tones[t] / d.tones.total) * 100)}%</span></div>
                        <div className="h-2 rounded-full bg-stone-100 overflow-hidden"><div className="h-full rounded-full bg-[#b1276f]" style={{ width: `${(d.tones[t] / d.tones.total) * 100}%` }} /></div>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="text-sm text-stone-500">No results yet. Share <b>zuhihijabs.in/shade-mirror</b> on Instagram — every result tells you which shades to stock.</p>
                )}
              </Card>
              {d.topSellers.length > 0 && (
                <Card title="Top sellers · 30 days">
                  <ol className="text-sm space-y-1.5 list-decimal pl-5">
                    {d.topSellers.map((p: any) => <li key={p.slug}><span className="text-stone-700">{p.name}</span> <span className="text-stone-400">· {p.qty} sold{typeof p.stock === "number" ? ` · ${p.stock} left` : ""}</span></li>)}
                  </ol>
                </Card>
              )}
            </div>
          </div>

          {/* Occasion calendar */}
          <div id="occasions" className="scroll-mt-24">
            <Card
              title={<span className="inline-flex items-center gap-2"><Moon className="w-4 h-4 text-[#b1276f]" /> Occasion calendar (Ramadan, Eid …)</span>}
              action={<Btn variant="soft" onClick={() => setOcc((l) => [...(l || []), { name: "", greeting: "", date: "", leadDays: [7], campaign: true, theme: true }])}><Plus className="w-4 h-4" /> Add</Btn>}
            >
              <p className="text-xs text-stone-500 mb-3">Dates are expected India dates — moon sighting decides the final day, so correct them when announced. The site shows a festive banner from 21 days before. On each “days before” date a WhatsApp + push campaign is created automatically (you can cancel it in Broadcasts).</p>
              {!occ ? (
                <p className="text-sm text-stone-500">Loading…</p>
              ) : (
                <div className="space-y-3">
                  {occ.map((o, i) => (
                    <div key={i} className="rounded-xl border border-stone-200 p-3 grid grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1fr_1fr_1fr_auto] gap-2 items-end">
                      <Field label="Name"><input className={inputCls} value={o.name} onChange={(e) => setO(i, "name", e.target.value)} /></Field>
                      <Field label="Greeting"><input className={inputCls} value={o.greeting} onChange={(e) => setO(i, "greeting", e.target.value)} /></Field>
                      <Field label="Date"><input type="date" className={inputCls} value={o.date} onChange={(e) => setO(i, "date", e.target.value)} /></Field>
                      <Field label="Ends (optional)"><input type="date" className={inputCls} value={o.endDate || ""} onChange={(e) => setO(i, "endDate", e.target.value || undefined)} /></Field>
                      <Field label="Campaign days before"><input className={inputCls} value={(o.leadDays || []).join(", ")} onChange={(e) => setO(i, "leadDays", e.target.value.split(/[ ,]+/).map(Number).filter((n) => n > 0))} placeholder="14, 3" /></Field>
                      <button onClick={() => setOcc((l) => (l || []).filter((_, j) => j !== i))} aria-label={`Remove ${o.name}`} className="h-11 w-11 rounded-xl border border-stone-200 text-stone-500 inline-flex items-center justify-center justify-self-end"><Trash2 className="w-4 h-4" /></button>
                      <div className="col-span-2 lg:col-span-6 flex flex-wrap gap-x-6 gap-y-2">
                        <Toggle on={o.campaign !== false} onChange={(v) => setO(i, "campaign", v)} label="Automatic campaign" />
                        <Toggle on={o.theme !== false} onChange={(v) => setO(i, "theme", v)} label="Festive banner on site" />
                      </div>
                    </div>
                  ))}
                  <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:static flex justify-end">
                    <Btn onClick={saveOcc} busy={busy === "occ"} className="w-full lg:w-auto shadow-lg lg:shadow-none">Save calendar</Btn>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
      {ToastView}
    </AdminShell>
  );
}
