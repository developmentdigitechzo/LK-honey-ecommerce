"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge, Btn, Card, Field, StatusDot, Toggle, inputCls, fmtDate, fromLocalInput, toLocalInput } from "@/components/admin/ui";
import { Bot, KeyRound, Send, Users } from "lucide-react";

type Seg = { type: string; minSpend?: number; days?: number; category?: string; tier?: string };
const blank = () => ({ name: "", channel: "whatsapp", templateKey: "", coupon: "", segment: { type: "all" } as Seg, push: { title: "", body: "", url: "/shop" }, scheduledAt: new Date(Date.now() + 15 * 60_000).toISOString() });
const ST_TONE: Record<string, any> = { draft: "grey", scheduled: "blue", cancelled: "red" };

/* ---------------- Broadcasts ---------------- */
export function Broadcasts({ call, say, templates }: { call: any; say: any; templates: any[] }) {
  const [d, setD] = useState<any>(null);
  const [b, setB] = useState<any>(() => {
    const d = blank();
    if (typeof window === "undefined") return d;
    const q = new URLSearchParams(window.location.search);
    if (q.get("tab") !== "broadcasts") return d;
    return { ...d, name: q.get("name") || d.name, coupon: (q.get("coupon") || "").toUpperCase(), segment: { type: q.get("segment") || "all" } };
  });
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  const [keys, setKeys] = useState<any>(null);

  const load = useCallback(async () => { const r = await call("/api/admin/broadcasts"); if (r) setD(r); }, [call]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await call("/api/admin/broadcasts", { body: { action: "estimate", segment: b.segment } });
      setCount(r ? r.count : null);
    }, 300);
    return () => clearTimeout(t);
  }, [b.segment, call]);

  const marketing = templates.filter((t: any) => t.category === "MARKETING");
  const wa = b.channel !== "push";
  const push = b.channel !== "whatsapp";
  const seg = (k: string, v: any) => setB({ ...b, segment: { ...b.segment, [k]: v } });

  const send = async () => {
    if (!b.name.trim()) return say("err", "Give the broadcast a name");
    if (wa && !b.templateKey) return say("err", "Pick a WhatsApp template");
    if (push && (!b.push.title || !b.push.body)) return say("err", "Add a notification title and message");
    setBusy("send");
    const saved = await call("/api/admin/broadcasts", { body: { action: "save", broadcast: b } });
    const r = saved && (await call("/api/admin/broadcasts", { body: { action: "schedule", id: saved.broadcast.id } }));
    setBusy("");
    if (r) { say("ok", `Scheduled for ${r.broadcast.audience} customers`); setB(blank()); load(); }
  };

  if (!d) return <p className="text-sm text-stone-500 p-6">Loading…</p>;
  const price = d.push.priceHint;

  return (
    <div className="space-y-4 pb-24 lg:pb-0">
      <div className="grid lg:grid-cols-[1fr_340px] gap-4">
        <Card title="New broadcast">
          <div className="space-y-3">
            <Field label="Name (only you see this)"><input className={inputCls} placeholder="Ramzan drop – Rose members" value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} /></Field>
            <Field label="Send via">
              <div className="grid grid-cols-3 gap-2">
                {[["whatsapp", "WhatsApp"], ["push", "Browser push"], ["both", "Both"]].map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setB({ ...b, channel: k })} className={`min-h-[44px] rounded-xl border text-sm font-semibold ${b.channel === k ? "bg-[#663a8b] text-white border-[#663a8b]" : "border-stone-200 text-stone-600"}`}>{l}</button>
                ))}
              </div>
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Who gets it">
                <select className={inputCls} value={b.segment.type} onChange={(e) => setB({ ...b, segment: { type: e.target.value } })}>
                  {d.segments.map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </Field>
              {b.segment.type === "vip" && <Field label="Spent at least (₹)"><input type="number" className={inputCls} value={b.segment.minSpend ?? 5000} onChange={(e) => seg("minSpend", Number(e.target.value))} /></Field>}
              {b.segment.type === "at_risk" && <Field label="No order for (days)"><input type="number" className={inputCls} value={b.segment.days ?? 60} onChange={(e) => seg("days", Number(e.target.value))} /></Field>}
              {b.segment.type === "category" && (
                <Field label="Bought from"><select className={inputCls} value={b.segment.category || ""} onChange={(e) => seg("category", e.target.value)}><option value="">Choose…</option>{d.categories.map((c: any) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></Field>
              )}
              {b.segment.type === "tier" && (
                <Field label="Petals tier"><select className={inputCls} value={b.segment.tier || ""} onChange={(e) => seg("tier", e.target.value)}><option value="">Choose…</option>{d.tiers.map((t: any) => <option key={t.key} value={t.key}>{t.name}</option>)}</select></Field>
              )}
            </div>
            <p className="text-[11px] text-stone-500">{d.segments.find((s: any) => s.key === b.segment.type)?.hint}</p>

            {wa && (
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="WhatsApp template" hint={marketing.length ? "Marketing templates only" : "Create & get a MARKETING template approved first"}>
                  <select className={inputCls} value={b.templateKey} onChange={(e) => setB({ ...b, templateKey: e.target.value })}>
                    <option value="">Choose…</option>
                    {marketing.map((t: any) => <option key={t.id} value={t.key}>{t.key}{t.status !== "APPROVED" ? ` (${t.status.toLowerCase()})` : ""}</option>)}
                  </select>
                </Field>
                <Field label="Coupon code (optional)"><input className={inputCls} placeholder="EID15" value={b.coupon} onChange={(e) => setB({ ...b, coupon: e.target.value.toUpperCase() })} /></Field>
              </div>
            )}
            {push && (
              <div className="rounded-xl bg-stone-50 p-3 space-y-2">
                <Field label="Notification title"><input maxLength={60} className={inputCls} placeholder="New Eid edit is live ✨" value={b.push.title} onChange={(e) => setB({ ...b, push: { ...b.push, title: e.target.value } })} /></Field>
                <Field label="Message"><input maxLength={140} className={inputCls} placeholder="Satin & chiffon in 12 new shades" value={b.push.body} onChange={(e) => setB({ ...b, push: { ...b.push, body: e.target.value } })} /></Field>
                <Field label="Opens page"><input className={inputCls} value={b.push.url} onChange={(e) => setB({ ...b, push: { ...b.push, url: e.target.value } })} /></Field>
                <p className="text-[11px] text-stone-500">Push goes to every browser that allowed notifications ({d.push.subscribers}); segments apply to WhatsApp only.</p>
              </div>
            )}
            <Field label="Send at"><input type="datetime-local" className={inputCls} value={toLocalInput(b.scheduledAt)} onChange={(e) => setB({ ...b, scheduledAt: fromLocalInput(e.target.value) })} /></Field>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Before you send">
            <p className="flex items-center gap-2 text-sm"><Users className="w-4 h-4 text-[#b1276f]" /><b className="text-[#2d1238] text-lg">{count ?? "…"}</b> customers match</p>
            <ul className="text-xs text-stone-500 mt-3 space-y-1.5 list-disc pl-4">
              <li>Only customers who opted in and did not reply STOP.</li>
              <li>Quiet hours 9 PM – 9 AM and max 2 marketing messages a week still apply – some may go later.</li>
              {wa && <li>Meta charges per marketing message{price && count ? `: about ₹${Math.round(price * count)} for this send.` : " (set WA_MARKETING_PRICE_INR to see an estimate)."}</li>}
            </ul>
            <Btn onClick={send} busy={busy === "send"} className="w-full mt-4"><Send className="w-4 h-4" /> Schedule broadcast</Btn>
          </Card>
          <Card title="Browser push">
            <StatusDot state={d.push.configured ? "ok" : "off"} label={d.push.configured ? `On · ${d.push.subscribers} devices` : "Not set up"} hint={d.push.configured ? "Add a 'Browser notifications' popup to grow subscribers." : "Generate keys, paste them into .env and restart."} />
            {!d.push.configured && (
              <>
                <Btn variant="soft" className="w-full mt-3" busy={busy === "keys"} onClick={async () => { setBusy("keys"); const r = await call("/api/admin/broadcasts", { body: { action: "generate_vapid" } }); setBusy(""); if (r) setKeys(r.keys); }}><KeyRound className="w-4 h-4" /> Generate keys</Btn>
                {keys && <pre className="mt-3 text-[11px] bg-stone-900 text-stone-100 rounded-lg p-3 overflow-x-auto select-all">{`VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nVAPID_SUBJECT=mailto:zuhihijabsofficial@gmail.com`}</pre>}
              </>
            )}
            {d.push.configured && <Btn variant="ghost" className="w-full mt-3" onClick={async () => { const r = await call("/api/admin/broadcasts", { body: { action: "test_push", title: "Zuhi Hijabs", body: "Test notification 💜", url: "/" } }); if (r) say("ok", `Sent to ${r.sent} devices`); }}>Send test push</Btn>}
          </Card>
        </div>
      </div>

      <Card title={`Broadcasts (${d.broadcasts.length})`}>
        {d.broadcasts.length === 0 ? <p className="text-sm text-stone-500 py-6 text-center">No broadcasts yet.</p> : (
          <ul className="divide-y divide-stone-100">
            {d.broadcasts.map((x: any) => {
              const st = d.stats[x.id] || {};
              return (
                <li key={x.id} className="py-3 flex flex-wrap items-center gap-3">
                  <span className="flex-1 min-w-[180px]"><span className="block font-semibold text-[#2d1238]">{x.name}</span><span className="block text-xs text-stone-500">{x.channel} · {x.audience ?? "—"} people · {fmtDate(x.scheduledAt)}</span></span>
                  <span className="text-xs text-stone-500">{st.sent || 0} sent · {st.pending || 0} waiting · {(st.skipped || 0) + (st.failed || 0)} skipped</span>
                  <Badge tone={ST_TONE[x.status]}>{x.status}</Badge>
                  {x.status === "scheduled" && (st.pending || 0) > 0 && <Btn variant="danger" onClick={async () => { const r = await call("/api/admin/broadcasts", { body: { action: "cancel", id: x.id } }); if (r) { say("ok", "Cancelled – unsent messages stopped"); load(); } }}>Cancel</Btn>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------------- AI replies ---------------- */
export function AiReplies({ call, say }: { call: any; say: any }) {
  const [d, setD] = useState<any>(null);
  const [s, setS] = useState<any>(null);
  const [test, setTest] = useState("Where is my order?");
  const [res, setRes] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => { const r = await call("/api/admin/ai-bot"); if (r) { setD(r); setS(r.settings); } }, [call]);
  useEffect(() => { load(); }, [load]);
  if (!d || !s) return <p className="text-sm text-stone-500 p-6">Loading…</p>;

  const save = async () => { setBusy("save"); const r = await call("/api/admin/ai-bot", { body: { settings: s } }); setBusy(""); if (r) { say("ok", "Saved"); load(); } };
  const ai = d.providers.claude ? "Claude" : d.providers.gemini && s.allowGemini ? "Gemini" : null;

  return (
    <div className="space-y-4 pb-24 lg:pb-0">
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Automatic WhatsApp replies" action={<Toggle on={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="On" />}>
          <ul className="text-sm text-stone-600 space-y-1.5">
            <li>✓ Order status – looks up her latest order by her number</li>
            <li>✓ Petals balance and referral code</li>
            <li>✓ Shipping, returns, fabric and care questions</li>
            <li>✓ "Talk to a person" → handed to your Inquiries inbox</li>
          </ul>
          <div className="mt-4"><StatusDot state={ai ? "ok" : "warn"} label={ai ? `AI answers by ${ai}` : "FAQ answers only"} hint={ai ? "Personal details are removed before the AI sees the question." : "Add ANTHROPIC_API_KEY, or allow Gemini below, for smarter answers."} /></div>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <Toggle on={s.allowGemini} onChange={(v) => setS({ ...s, allowGemini: v })} label="Allow free Gemini" disabled={!d.providers.gemini} />
            <p className="text-[11px] text-amber-800 mt-1.5">Google may use free-tier prompts to improve its models. We strip phone numbers, emails and names first, but keep this off if you prefer.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <Field label="Max auto replies / customer / day"><input type="number" min={1} className={inputCls} value={s.maxRepliesPerDay} onChange={(e) => setS({ ...s, maxRepliesPerDay: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Message when handing to a person" className="mt-3"><textarea rows={2} className={inputCls} value={s.handoffMessage} onChange={(e) => setS({ ...s, handoffMessage: e.target.value })} /></Field>
          <Btn onClick={save} busy={busy === "save"} className="w-full mt-4">Save</Btn>
        </Card>
        <Card title="Try it (nothing is sent)">
          <div className="flex gap-2">
            <input aria-label="Test message" className={`${inputCls} flex-1 min-w-0`} value={test} onChange={(e) => setTest(e.target.value)} />
            <Btn busy={busy === "test"} onClick={async () => { setBusy("test"); const r = await call("/api/admin/ai-bot", { body: { action: "test", text: test } }); setBusy(""); if (r) setRes(r); }}><Bot className="w-4 h-4" /> Test</Btn>
          </div>
          {res && (
            <div className="mt-3 rounded-xl bg-[#e7f7ee] p-3 text-sm whitespace-pre-wrap text-stone-800">
              {res.reply || "(no reply – handed to a person)"}
              <p className="text-[11px] text-stone-500 mt-2">intent: {res.intent || "—"} · by: {res.by || "—"}{res.handoff ? " · handoff" : ""}</p>
            </div>
          )}
          <p className="text-sm font-semibold text-[#2d1238] mt-5 mb-2">Recent conversations</p>
          {d.conversations.length === 0 ? <p className="text-sm text-stone-500">None yet.</p> : (
            <ul className="divide-y divide-stone-100 max-h-[420px] overflow-y-auto">
              {d.conversations.slice(0, 50).map((c: any) => (
                <li key={c.id} className="py-2 text-sm">
                  <p className="text-xs text-stone-400">+{c.phone} · {fmtDate(c.at)} · {c.handledBy}</p>
                  <p className="text-stone-700">“{c.incoming}”</p>
                  {c.reply && <p className="text-emerald-800 text-xs mt-0.5">↳ {c.reply}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
