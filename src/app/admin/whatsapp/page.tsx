"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Badge, Btn, Card, Drawer, Field, PageHead, StatusDot, Tabs, Toggle, inputCls, fmtDate, useApi } from "@/components/admin/ui";
import { Broadcasts, AiReplies } from "@/components/admin/WhatsAppPhase2";
import { Play, Plus, RefreshCw, Send, Sparkles, Wand2, Search, UserPlus, BellRing, Trash2, Mail, MessageCircle, ExternalLink, Check } from "lucide-react";

type Tpl = { id: string; key: string; language: string; category: "UTILITY" | "MARKETING"; body: string; footer?: string; buttonText?: string; buttonUrl?: string; status: string; rejectedReason?: string; preview?: string; paramOrder: string[] };
type Rule = { id: string; name: string; description: string; trigger: string; delayMinutes: number; templateKey: string; language: string; coupon?: string; minCartValue?: number; stopIfOrderedSince: boolean; enabled: boolean };
type Q = { id: string; ruleName: string; templateKey: string; phone: string; status: string; reason?: string; dueAt: string; createdAt: string; sentAt?: string; delivery?: string; dryRun?: boolean; trigger: string };
type Contact = { id: string; phone: string; name?: string; email?: string; optIn: boolean; optInSource?: string; optInAt?: string; optedOut?: boolean; orderCount?: number; totalSpent?: number; lastOrderAt?: string };

const TPL_TONE: Record<string, any> = { APPROVED: "green", PENDING: "amber", DRAFT: "grey", REJECTED: "red", PAUSED: "amber", DISABLED: "red" };
const Q_TONE: Record<string, any> = { sent: "green", pending: "blue", sending: "blue", skipped: "amber", failed: "red", cancelled: "grey" };

const delayLabel = (m: number) => { if (m === 0) return "Instantly"; if (m < 60) return `${m} min`; if (m < 1440) return `${Math.round(m / 60)} h`; const d = Math.round(m / 1440); return d === 1 ? "1 day" : `${d} days`; };

export default function WhatsAppAdmin() {
  const { call, say, ToastView } = useApi();
  const [tab, setTab] = useState("overview");
  // deep links from the AI Copilot: /admin/whatsapp?tab=broadcasts&segment=at_risk&name=…&coupon=…
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t) setTab(t);
  }, []);
  const [data, setData] = useState<any>(null);
  const [queue, setQueue] = useState<Q[] | null>(null);
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [notifyList, setNotifyList] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const d = await call("/api/admin/whatsapp?view=overview");
    if (d) setData(d);
  }, [call]);
  const loadQueue = useCallback(async () => {
    const d = await call("/api/admin/whatsapp?view=queue");
    if (d) setQueue(d.queue);
  }, [call]);
  const loadContacts = useCallback(async () => {
    const d = await call("/api/admin/whatsapp?view=contacts");
    if (d) setContacts(d.contacts);
  }, [call]);
  const loadNotifyList = useCallback(async () => {
    try {
      const res = await fetch("/api/notify-me");
      const d = await res.json();
      if (d.success) setNotifyList(d.requests || []);
    } catch {}
  }, []);

  useEffect(() => { 
    load(); 
    loadNotifyList();
  }, [load, loadNotifyList]);

  useEffect(() => {
    if (tab === "queue") loadQueue();
    if (tab === "contacts") loadContacts();
    if (tab === "notify") loadNotifyList();
  }, [tab, loadQueue, loadContacts, loadNotifyList]);

  const act = async (body: any, okMsg?: string) => {
    setBusy(body.action + (body.id || ""));
    const r = await call("/api/admin/whatsapp", { body });
    setBusy("");
    if (r) {
      if (okMsg) say("ok", okMsg);
      await load();
    }
    return r;
  };

  const s = data?.status;
  return (
    <AdminShell>
      <PageHead
        title="WhatsApp & Automations"
        sub="Automatic reminders that bring customers back: order updates, review asks, style nudges, abandoned carts and win-back offers – all sent only to customers who agreed."
        action={
          <Btn variant="soft" onClick={async () => { const r = await act({ action: "run_now" }); if (r) { say("ok", `Worker ran: ${r.result.sent} sent, ${r.result.skipped} skipped, ${r.result.deferred} waiting`); loadQueue(); } }} busy={busy === "run_now"}>
            <Play className="w-3.5 h-3.5" /> Run worker now
          </Btn>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "notify", label: "Restock Alerts", count: notifyList?.length },
          { key: "automations", label: "Automations", count: data?.rules?.length },
          { key: "templates", label: "Templates", count: data?.templates?.length },
          { key: "broadcasts", label: "Broadcasts" },
          { key: "ai", label: "AI replies" },
          { key: "queue", label: "Message log" },
          { key: "contacts", label: "Audience", count: data?.audience?.total },
        ]}
      />
      <div className="mt-4">
        {!data ? (
          <p className="text-sm text-stone-500 p-6">Loading…</p>
        ) : tab === "overview" ? (
          <Overview s={s} data={data} onTab={setTab} />
        ) : tab === "notify" ? (
          <RestockAlertsView
            list={notifyList || []}
            reload={loadNotifyList}
            say={say}
          />
        ) : tab === "automations" ? (
          <Automations data={data} act={act} busy={busy} />
        ) : tab === "templates" ? (
          <Templates data={data} act={act} call={call} say={say} busy={busy} />
        ) : tab === "broadcasts" ? (
          <Broadcasts call={call} say={say} templates={data.templates} />
        ) : tab === "ai" ? (
          <AiReplies call={call} say={say} />
        ) : tab === "queue" ? (
          <QueueView queue={queue} reload={loadQueue} act={async (b: any) => { const r = await act(b); if (r) loadQueue(); }} />
        ) : (
          <Audience contacts={contacts} reload={loadContacts} act={async (b: any, m: string) => { const r = await act(b, m); if (r) loadContacts(); return r; }} />
        )}
      </div>
      {ToastView}
    </AdminShell>
  );
}

/* ---------------- Overview ---------------- */
function Overview({ s, data, onTab }: any) {
  const approved = data.templates.filter((t: Tpl) => t.status === "APPROVED").length;
  const live = data.rules.filter((r: Rule) => r.enabled).length;
  const sent = Object.values(data.stats || {}).reduce((n: number, x: any) => n + (x.sent || 0), 0);
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Card title="Connection status" className="lg:col-span-1">
        <StatusDot state={s.whatsapp ? "ok" : s.dryRun ? "warn" : "off"} label={s.whatsapp ? "WhatsApp Cloud API connected" : s.dryRun ? "Test mode (dry run)" : "WhatsApp API not connected"} hint={s.whatsapp ? "Messages are sent from your business number." : "Add WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in the server .env. Until then nothing is sent."} />
        <StatusDot state={s.templateApi ? "ok" : "off"} label="Template approval sync" hint={s.templateApi ? "Templates can be submitted to Meta from here." : "Add WHATSAPP_WABA_ID to submit templates for approval."} />
        <StatusDot state={s.webhook ? "ok" : "off"} label="Webhook (STOP replies & read receipts)" hint={s.webhook ? "Opt-outs and delivery ticks update automatically." : "Set WHATSAPP_VERIFY_TOKEN + WHATSAPP_APP_SECRET and add /api/whatsapp/webhook in Meta."} />
        <StatusDot state={s.gemini ? "ok" : "off"} label="AI writer (Gemini)" hint={s.gemini ? "Draft templates and blog posts with AI." : "Optional: add a free GEMINI_API_KEY from aistudio.google.com."} />
        <StatusDot state={s.worker?.lastRunAt && Date.now() - new Date(s.worker.lastRunAt).getTime() < 15 * 60_000 ? "ok" : "warn"} label="Automation worker" hint={s.worker?.lastRunAt ? `Last run ${fmtDate(s.worker.lastRunAt)} – runs every 5 minutes.` : "Starts automatically with the server (first run ~20 s after start)."} />
      </Card>
      <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4 content-start">
        {[
          { k: "WhatsApp opt-ins", v: data.audience.optedIn, h: `${data.audience.optedOut} opted out`, tab: "contacts" },
          { k: "Repeat buyers", v: data.audience.repeatBuyers, h: "Customers with 2+ orders", tab: "contacts" },
          { k: "Automations live", v: `${live} / ${data.rules.length}`, h: "Switch them on or off any time", tab: "automations" },
          { k: "Templates approved", v: `${approved} / ${data.templates.length}`, h: approved < data.templates.length ? "Submit the rest to Meta" : "All set", tab: "templates" },
        ].map((x) => (
          <button key={x.k} onClick={() => onTab(x.tab)} className="text-left bg-white rounded-2xl border border-stone-200 shadow-sm p-5 hover:border-[#7b2d8e] transition-colors">
            <p className="text-xs font-semibold text-stone-500">{x.k}</p>
            <p className="text-3xl font-bold text-[#2d1238] mt-1">{x.v}</p>
            <p className="text-xs text-stone-400 mt-1">{x.h}</p>
          </button>
        ))}
        <Card title="How it works" className="sm:col-span-2">
          <ol className="text-sm text-stone-600 space-y-2 list-decimal pl-5">
            <li>Customers agree to WhatsApp at checkout, in a popup or in chat. STOP replies are honoured automatically.</li>
            <li>Store events (order placed, shipped, delivered, cart left, back in stock) schedule the matching automations.</li>
            <li>Every 5 minutes the worker sends what is due – only with Meta-approved templates, never 9 PM – 9 AM for offers, and at most {2} offers per customer per week.</li>
            <li>If she orders again, pending nudges and cart reminders cancel themselves.</li>
          </ol>
          <p className="text-xs text-stone-400 mt-3">Messages sent so far: {sent}</p>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- Automations ---------------- */
function Automations({ data, act, busy }: any) {
  const [edit, setEdit] = useState<Partial<Rule> | null>(null);
  const tplOptions: Tpl[] = data.templates;
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Btn onClick={() => setEdit({ name: "", trigger: "order_delivered", delayMinutes: 1440 * 7, templateKey: tplOptions[0]?.key, language: "en", stopIfOrderedSince: true, enabled: false })}>
          <Plus className="w-3.5 h-3.5" /> New automation
        </Btn>
      </div>
      {data.rules.map((r: Rule) => {
        const st = data.stats?.[r.id] || {};
        const tpl = tplOptions.find((t) => t.key === r.templateKey && t.language === r.language);
        const trig = data.triggers.find((t: any) => t.key === r.trigger);
        return (
          <div key={r.id} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 flex flex-wrap items-center gap-4">
            <Toggle on={r.enabled} label={`Turn ${r.name} ${r.enabled ? "off" : "on"}`} onChange={(v) => act({ action: "toggle_rule", id: r.id, enabled: v }, v ? `${r.name} is live` : `${r.name} paused`)} />
            <div className="flex-1 min-w-[220px]">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-[#2d1238] text-sm">{r.name}</p>
                {r.enabled ? <Badge tone="green">Live</Badge> : <Badge>Paused</Badge>}
                {tpl && tpl.status !== "APPROVED" && <Badge tone="amber">Template {tpl.status.toLowerCase()}</Badge>}
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                When <b>{trig?.label || r.trigger}</b> → wait <b>{delayLabel(r.delayMinutes)}</b> → send <b>{r.templateKey}</b>
                {r.coupon ? <> with code <b>{r.coupon}</b></> : null}
                {r.stopIfOrderedSince ? " · stops if she orders again" : ""}
              </p>
            </div>
            <div className="flex gap-4 text-center text-xs">
              {[["Waiting", st.pending], ["Sent", st.sent], ["Read", st.read], ["Skipped", st.skipped]].map(([k, v]) => (
                <div key={k as string}><p className="font-bold text-[#2d1238] text-base">{(v as number) || 0}</p><p className="text-stone-400">{k}</p></div>
              ))}
            </div>
            <Btn variant="ghost" onClick={() => setEdit(r)}>Edit</Btn>
          </div>
        );
      })}
      {edit && <RuleEditor rule={edit} data={data} onClose={() => setEdit(null)} onSave={async (r: any) => { const ok = await act({ action: "save_rule", rule: r }, "Automation saved"); if (ok) setEdit(null); }} onDelete={async (id: string) => { if (confirm("Delete this automation? Pending messages for it will be cancelled.")) { await act({ action: "delete_rule", id }, "Automation deleted"); setEdit(null); } }} busy={busy} />}
    </div>
  );
}

function RuleEditor({ rule, data, onClose, onSave, onDelete, busy }: any) {
  const [r, setR] = useState<any>(rule);
  const unitInit = r.delayMinutes % 1440 === 0 && r.delayMinutes > 0 ? "days" : r.delayMinutes % 60 === 0 && r.delayMinutes > 0 ? "hours" : "minutes";
  const [unit, setUnit] = useState(unitInit);
  const mult = unit === "days" ? 1440 : unit === "hours" ? 60 : 1;
  const [amount, setAmount] = useState(Math.round((r.delayMinutes || 0) / mult));
  const set = (k: string, v: any) => setR((x: any) => ({ ...x, [k]: v }));
  return (
    <Drawer title={r.id ? `Edit: ${r.name}` : "New automation"} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Name"><input className={inputCls} value={r.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Description (for your team)"><input className={inputCls} value={r.description || ""} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="When this happens">
          <select className={inputCls} value={r.trigger} onChange={(e) => set("trigger", e.target.value)}>
            {data.triggers.map((t: any) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
          <span className="block text-[11px] text-stone-400 mt-1">{data.triggers.find((t: any) => t.key === r.trigger)?.hint}</span>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Wait"><input type="number" min={0} className={inputCls} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} /></Field>
          <Field label="Unit">
            <select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
            </select>
          </Field>
        </div>
        <Field label="Send this WhatsApp template">
          <select className={inputCls} value={`${r.templateKey}__${r.language || "en"}`} onChange={(e) => { const [k, l] = e.target.value.split("__"); setR((x: any) => ({ ...x, templateKey: k, language: l })); }}>
            {data.templates.map((t: Tpl) => <option key={t.id} value={t.id}>{t.key} ({t.language}) – {t.status.toLowerCase()}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Coupon code (optional)" hint="Fills {{coupon}}. Create it in Coupons first."><input className={inputCls} value={r.coupon || ""} onChange={(e) => set("coupon", e.target.value.toUpperCase())} /></Field>
          <Field label="Min cart value ₹ (optional)"><input type="number" min={0} className={inputCls} value={r.minCartValue || ""} onChange={(e) => set("minCartValue", e.target.value ? Number(e.target.value) : undefined)} /></Field>
        </div>
        <label className="flex items-center justify-between gap-3 text-sm text-stone-700">
          Cancel if the customer places a new order before it is sent
          <Toggle on={!!r.stopIfOrderedSince} label="Stop if ordered again" onChange={(v) => set("stopIfOrderedSince", v)} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm text-stone-700">
          Live
          <Toggle on={!!r.enabled} label="Live" onChange={(v) => set("enabled", v)} />
        </label>
        <div className="flex flex-wrap gap-2 justify-between pt-2">
          {r.id ? <Btn variant="danger" onClick={() => onDelete(r.id)}>Delete</Btn> : <span />}
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
            <Btn busy={busy === "save_rule"} onClick={() => onSave({ ...r, delayMinutes: amount * mult })}>Save automation</Btn>
          </div>
        </div>
      </div>
    </Drawer>
  );
}

/* ---------------- Templates ---------------- */
function Templates({ data, act, call, say, busy }: any) {
  const [sel, setSel] = useState<Partial<Tpl> | null>(data.templates[0] || null);
  const [testPhone, setTestPhone] = useState("");
  const [ai, setAi] = useState({ goal: "", busy: false });
  const vars: { key: string; label: string; sample: string }[] = data.variables;
  const sample = useMemo(() => Object.fromEntries(vars.map((v) => [v.key, v.sample])), [vars]);
  const preview = (sel?.body || "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => sample[k] ?? m);
  const set = (k: string, v: any) => setSel((x: any) => ({ ...x, [k]: v }));
  const isNew = sel && !data.templates.some((t: Tpl) => t.id === sel.id);

  const draftWithAi = async () => {
    setAi((a) => ({ ...a, busy: true }));
    const r = await call("/api/admin/ai", { body: { kind: "template", goal: ai.goal, category: sel?.category || "MARKETING", language: sel?.language || "en" } });
    setAi((a) => ({ ...a, busy: false }));
    if (r?.draft) {
      setSel((x: any) => ({ ...x, id: undefined, key: r.draft.key, body: r.draft.body, buttonText: r.draft.buttonText || "", buttonUrl: r.draft.buttonText ? "https://zuhihijabs.in/shop" : "", status: "DRAFT", footer: (x?.category || "MARKETING") === "MARKETING" ? "Reply STOP to unsubscribe" : "" }));
      say("ok", r.warning ? `Draft ready – check: ${r.warning}` : "AI draft ready. Review it, then save.");
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-4">
      <div className="lg:col-span-4 space-y-2">
        <div className="flex gap-2">
          <Btn className="flex-1" onClick={() => setSel({ key: "", language: "en", category: "MARKETING", body: "", footer: "Reply STOP to unsubscribe", status: "DRAFT", paramOrder: [] })}><Plus className="w-3.5 h-3.5" /> New</Btn>
          <Btn variant="ghost" busy={busy === "sync_templates"} onClick={() => act({ action: "sync_templates" }, "Statuses synced from Meta")} disabled={!data.status.templateApi} title={data.status.templateApi ? "" : "Add WHATSAPP_WABA_ID first"}><RefreshCw className="w-3.5 h-3.5" /> Sync status</Btn>
        </div>
        {data.templates.map((t: Tpl) => (
          <button key={t.id} onClick={() => setSel(t)} className={`w-full text-left rounded-xl border p-3 transition-colors ${sel?.id === t.id ? "border-[#7b2d8e] bg-[#f8edf5]" : "border-stone-200 bg-white hover:border-[#c7a3d2]"}`}>
            <div className="flex items-center justify-between gap-2"><b className="text-sm text-[#2d1238] truncate">{t.key}</b><Badge tone={TPL_TONE[t.status]}>{t.status.toLowerCase()}</Badge></div>
            <p className="text-[11px] text-stone-500 mt-0.5">{t.category.toLowerCase()} · {t.language}</p>
          </button>
        ))}
      </div>

      {sel && (
        <Card className="lg:col-span-5" title={isNew ? "New template" : `Edit ${sel.key}`}>
          <div className="space-y-3.5">
            <div className="rounded-xl bg-[#faf6fb] border border-[#efd9ea] p-3">
              <p className="text-xs font-semibold text-[#7b2d8e] flex items-center gap-1.5"><Wand2 className="w-3.5 h-3.5" /> Write it with AI (Gemini)</p>
              <div className="flex gap-2 mt-2">
                <input className={inputCls} placeholder="e.g. remind her the Eid collection is live, warm tone" value={ai.goal} onChange={(e) => setAi({ ...ai, goal: e.target.value })} />
                <Btn variant="soft" busy={ai.busy} disabled={!data.status.gemini || ai.goal.length < 8} onClick={draftWithAi} title={data.status.gemini ? "" : "Add GEMINI_API_KEY to enable"}><Sparkles className="w-3.5 h-3.5" /> Draft</Btn>
              </div>
              {!data.status.gemini && <p className="text-[11px] text-stone-400 mt-1">Add a free GEMINI_API_KEY to turn this on.</p>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Name (Meta)" className="col-span-3 sm:col-span-1"><input className={inputCls} value={sel.key || ""} disabled={!isNew} onChange={(e) => set("key", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))} /></Field>
              <Field label="Category"><select className={inputCls} value={sel.category} onChange={(e) => set("category", e.target.value)}><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option></select></Field>
              <Field label="Language"><select className={inputCls} value={sel.language} disabled={!isNew} onChange={(e) => set("language", e.target.value)}><option value="en">English</option><option value="ta">Tamil</option></select></Field>
            </div>
            <Field label={`Message (${(sel.body || "").length}/1024)`}>
              <textarea rows={6} className={`${inputCls} py-2 leading-relaxed`} value={sel.body || ""} onChange={(e) => set("body", e.target.value)} />
            </Field>
            <div>
              <p className="text-xs font-semibold text-stone-600 mb-1.5">Insert variable</p>
              <div className="flex flex-wrap gap-1.5">
                {vars.map((v) => (
                  <button key={v.key} type="button" title={v.label} onClick={() => set("body", `${sel.body || ""}{{${v.key}}}`)} className="text-[11px] font-semibold px-2 py-1 rounded-full border border-dashed border-[#b1276f] text-[#8d2560] bg-[#fff7fb] hover:bg-[#fbeef5]">{`{{${v.key}}}`}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Footer (optional)" className="col-span-2"><input className={inputCls} value={sel.footer || ""} onChange={(e) => set("footer", e.target.value)} /></Field>
              <Field label="Button text (optional)"><input className={inputCls} maxLength={25} value={sel.buttonText || ""} onChange={(e) => set("buttonText", e.target.value)} /></Field>
              <Field label="Button link"><input className={inputCls} placeholder="https://zuhihijabs.in/shop" value={sel.buttonUrl || ""} onChange={(e) => set("buttonUrl", e.target.value)} /></Field>
            </div>
            {sel.rejectedReason && <p className="text-xs rounded-xl bg-red-50 border border-red-200 text-red-700 p-2.5">Meta: {sel.rejectedReason}</p>}
            <div className="flex flex-wrap gap-2 justify-end">
              {!isNew && <Btn variant="danger" onClick={async () => { if (confirm(`Delete template ${sel.key}?`)) { await act({ action: "delete_template", id: sel.id }, "Template deleted"); setSel(null); } }}>Delete</Btn>}
              <Btn variant="ghost" busy={busy === "save_template"} onClick={async () => { const r = await act({ action: "save_template", template: sel }, "Saved. Wording changes need Meta approval again."); if (r?.template) setSel(r.template); }}>Save</Btn>
              {!isNew && (
                <Btn busy={busy === "submit_template" + sel.id} disabled={!data.status.templateApi || sel.status === "APPROVED" || sel.status === "PENDING"} onClick={async () => { const r = await act({ action: "submit_template", id: sel.id }); if (r?.template) { setSel(r.template); say(r.template.status === "REJECTED" ? "err" : "ok", r.template.status === "REJECTED" ? `Meta rejected it: ${r.template.rejectedReason}` : "Sent to Meta – approval usually takes minutes to a few hours."); } }}>
                  <Send className="w-3.5 h-3.5" /> Submit to Meta
                </Btn>
              )}
            </div>
          </div>
        </Card>
      )}

      {sel && (
        <div className="lg:col-span-3 space-y-3">
          <div className="mx-auto max-w-[300px] rounded-[32px] bg-[#2d1238] p-2.5">
            <div className="rounded-[24px] overflow-hidden bg-[#efe7de] min-h-[360px]">
              <div className="bg-[#075e54] text-white px-3 py-2.5 text-sm font-semibold">Zuhi Hijabs</div>
              <div className="p-3">
                <div className="bg-white rounded-xl rounded-tl-sm p-2.5 text-[13px] leading-relaxed text-stone-800 whitespace-pre-line shadow-sm">
                  {preview || "Your message preview appears here."}
                  {sel.footer && <p className="text-[11px] text-stone-400 mt-1.5">{sel.footer}</p>}
                </div>
                {sel.buttonText && <div className="mt-1 bg-white rounded-xl p-2 text-center text-[13px] font-semibold text-[#0a7cff] shadow-sm">{sel.buttonText}</div>}
              </div>
            </div>
          </div>
          {!isNew && (
            <Card title="Send a test">
              <div className="flex gap-2">
                <input className={inputCls} placeholder="Your WhatsApp number" inputMode="numeric" value={testPhone} onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} />
                <Btn variant="soft" busy={busy === "test_send"} disabled={testPhone.length !== 10} onClick={() => act({ action: "test_send", key: sel.key, language: sel.language, phone: testPhone }, data.status.dryRun ? "Dry run: logged on the server, not sent" : "Test sent")}>Send</Btn>
              </div>
              <p className="text-[11px] text-stone-400 mt-1.5">Uses sample values. Only approved templates can be sent.</p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Queue ---------------- */
function QueueView({ queue, reload, act }: any) {
  const [filter, setFilter] = useState("all");
  if (!queue) return <p className="text-sm text-stone-500 p-6">Loading…</p>;
  const counts = queue.reduce((m: any, q: Q) => ({ ...m, [q.status]: (m[q.status] || 0) + 1 }), {});
  const list = queue.filter((q: Q) => filter === "all" || q.status === filter);
  return (
    <Card
      title="Message log"
      action={
        <div className="flex flex-wrap gap-2 items-center">
          <select className={`${inputCls} !w-auto`} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
            <option value="all">All ({queue.length})</option>
            {["pending", "sent", "skipped", "failed", "cancelled"].map((s) => <option key={s} value={s}>{s} ({counts[s] || 0})</option>)}
          </select>
          <Btn variant="ghost" onClick={reload}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>
        </div>
      }
    >
      {list.length === 0 ? (
        <p className="text-sm text-stone-500 py-6 text-center">No messages yet. They appear here as soon as an automation is triggered.</p>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-[11px] uppercase tracking-wide text-stone-400"><th className="p-2">Customer</th><th className="p-2">Automation</th><th className="p-2">Status</th><th className="p-2">When</th><th className="p-2">Note</th><th className="p-2" /></tr></thead>
            <tbody>
              {list.slice(0, 200).map((q: Q) => (
                <tr key={q.id} className="border-t border-stone-100">
                  <td className="p-2 font-medium whitespace-nowrap">{(q as any).channel === "push" ? "Push subscribers" : `+${q.phone}`}</td>
                  <td className="p-2"><p className="font-semibold text-[#2d1238]">{q.ruleName}</p><p className="text-[11px] text-stone-400">{q.templateKey}</p></td>
                  <td className="p-2 whitespace-nowrap"><Badge tone={Q_TONE[q.status]}>{q.status}{q.dryRun ? " (test)" : ""}</Badge>{q.delivery && q.delivery !== "sent" && <span className="ml-1"><Badge tone="blue">{q.delivery}</Badge></span>}</td>
                  <td className="p-2 text-xs text-stone-500 whitespace-nowrap">{q.status === "sent" ? `Sent ${fmtDate(q.sentAt)}` : `Due ${fmtDate(q.dueAt)}`}</td>
                  <td className="p-2 text-xs text-stone-500 max-w-[260px]">{q.reason || "—"}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    {q.status === "pending" && <><Btn variant="ghost" onClick={() => act({ action: "queue", id: q.id, op: "send_now" })}>Send now</Btn> <Btn variant="danger" onClick={() => act({ action: "queue", id: q.id, op: "cancel" })}>Cancel</Btn></>}
                    {["failed", "skipped", "cancelled"].includes(q.status) && <Btn variant="ghost" onClick={() => act({ action: "queue", id: q.id, op: "retry" })}>Retry</Btn>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Audience ---------------- */
function Audience({ contacts, reload, act }: any) {
  const [q, setQ] = useState("");
  const [add, setAdd] = useState({ phone: "", name: "", consent: false });
  if (!contacts) return <p className="text-sm text-stone-500 p-6">Loading…</p>;
  const list = contacts.filter((c: Contact) => !q || `${c.phone} ${c.name || ""} ${c.email || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2" title={`Audience (${contacts.length})`} action={<Btn variant="ghost" onClick={reload}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Btn>}>
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input className={`${inputCls} pl-9`} placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead><tr className="text-left text-[11px] uppercase tracking-wide text-stone-400"><th className="p-2">Customer</th><th className="p-2">WhatsApp</th><th className="p-2">Orders</th><th className="p-2">Spent</th><th className="p-2" /></tr></thead>
            <tbody>
              {list.slice(0, 300).map((c: Contact) => (
                <tr key={c.id} className="border-t border-stone-100">
                  <td className="p-2"><p className="font-semibold text-[#2d1238]">{c.name || "—"}</p><p className="text-[11px] text-stone-400">+{c.phone}{c.email ? ` · ${c.email}` : ""}</p></td>
                  <td className="p-2">{c.optedOut ? <Badge tone="red">Opted out</Badge> : c.optIn ? <Badge tone="green">Subscribed</Badge> : <Badge>No consent</Badge>}{c.optInSource && <p className="text-[10px] text-stone-400 mt-0.5">via {c.optInSource}</p>}</td>
                  <td className="p-2">{c.orderCount || 0}</td>
                  <td className="p-2">₹{Math.round(c.totalSpent || 0).toLocaleString("en-IN")}</td>
                  <td className="p-2 text-right">
                    {c.optedOut ? (
                      <Btn variant="ghost" onClick={() => { if (confirm("Only re-subscribe if she asked you to. Continue?")) act({ action: "set_optout", phone: c.phone, optedOut: false }, "Re-subscribed"); }}>Re-subscribe</Btn>
                    ) : (
                      <Btn variant="danger" onClick={() => act({ action: "set_optout", phone: c.phone, optedOut: true }, "Opted out – no more messages")}>Opt out</Btn>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <p className="text-sm text-stone-500 py-6 text-center">No customers yet. They appear after checkout, popups or chat.</p>}
        </div>
      </Card>
      <Card title="Add a customer who agreed in store">
        <div className="space-y-3">
          <Field label="Mobile number"><input className={inputCls} inputMode="numeric" value={add.phone} onChange={(e) => setAdd({ ...add, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} /></Field>
          <Field label="Name"><input className={inputCls} value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
          <label className="flex items-start gap-2 text-xs text-stone-600"><input type="checkbox" className="mt-0.5 accent-[#7b2d8e]" checked={add.consent} onChange={(e) => setAdd({ ...add, consent: e.target.checked })} />She agreed to receive WhatsApp messages from Zuhi Hijabs.</label>
          <Btn disabled={add.phone.length !== 10 || !add.consent} onClick={async () => { const r = await act({ action: "add_contact", phone: add.phone, name: add.name, consentConfirmed: add.consent }, "Customer added"); if (r) setAdd({ phone: "", name: "", consent: false }); }}><UserPlus className="w-3.5 h-3.5" /> Add customer</Btn>
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Restock Alerts (Notify Me) ---------------- */
function RestockAlertsView({
  list,
  reload,
  say,
}: {
  list: any[];
  reload: () => void;
  say: (t: "ok" | "err", m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [firingId, setFiringId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter(
      (r) =>
        (r.name && r.name.toLowerCase().includes(s)) ||
        (r.phone && r.phone.includes(s)) ||
        (r.email && r.email.toLowerCase().includes(s)) ||
        (r.productName && r.productName.toLowerCase().includes(s)) ||
        (r.shade && r.shade.toLowerCase().includes(s))
    );
  }, [list, q]);

  const handleFireAlert = async (req: any) => {
    if (!confirm(`Send instant Restock Alert with "Shop Now" link for "${req.shade || "this shade"}" to this customer?`)) {
      return;
    }
    setFiringId(req.id);
    try {
      const res = await fetch("/api/notify-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "fire",
          productId: req.productId,
          shade: req.shade,
        }),
      });
      const data = await res.json();
      if (data.success) {
        say("ok", `Restock notification sent! (WhatsApp: ${data.whatsappsSent || 0}, Email: ${data.emailsSent || 0})`);
        reload();
      } else {
        say("err", data.error || "Failed to send alert.");
      }
    } catch {
      say("err", "Could not send restock alert.");
    } finally {
      setFiringId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this waiting request?")) return;
    try {
      const res = await fetch(`/api/notify-me?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        say("ok", "Request removed.");
        reload();
      } else {
        say("err", data.error || "Failed to remove request.");
      }
    } catch {
      say("err", "Could not delete request.");
    }
  };

  return (
    <div className="space-y-4">
      <Card
        title="Shade-Wise Restock Waiting List"
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className={`${inputCls} pl-8 py-1.5 text-xs w-48 sm:w-64`}
                placeholder="Search customer, shade, product…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Btn variant="ghost" onClick={reload}>
              <RefreshCw className="w-3.5 h-3.5" />
            </Btn>
          </div>
        }
      >
        <p className="text-xs text-stone-500 mb-4">
          Customers who registered to be notified the moment their preferred shade or out-of-stock hijab is available. When stock is updated in Admin &gt; Products, alerts are triggered automatically. You can also manually send alerts anytime below.
        </p>
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-stone-400 border-b border-stone-100">
                <th className="p-2.5">Customer & Channel</th>
                <th className="p-2.5">Product</th>
                <th className="p-2.5">Requested Shade</th>
                <th className="p-2.5">Size</th>
                <th className="p-2.5">Registered</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-stone-100 hover:bg-[#fff7fb]/50 transition-colors">
                  <td className="p-2.5">
                    <p className="font-semibold text-[#2d1238]">
                      {r.name || "Customer"}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-stone-500">
                      {r.phone && (
                        <span className="flex items-center gap-1 text-[#1eb457] font-medium">
                          <MessageCircle className="w-3 h-3" /> +{r.phone}
                        </span>
                      )}
                      {r.email && (
                        <span className="flex items-center gap-1 text-stone-600">
                          <Mail className="w-3 h-3 text-[#663a8b]" /> {r.email}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="p-2.5">
                    <p className="font-semibold text-stone-800">{r.productName}</p>
                    <a
                      href={`/product/${r.productSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#7b2d8e] hover:underline flex items-center gap-1 mt-0.5"
                    >
                      <span>View product</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </td>

                  <td className="p-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fbeef5] border border-[#f1d3e4] text-xs font-bold text-[#663a8b]">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: r.shadeHex || "#b1276f" }}
                      />
                      {r.shade || "Standard"}
                    </span>
                  </td>

                  <td className="p-2.5 text-xs text-stone-500">
                    {r.variantSize || "Standard"}
                  </td>

                  <td className="p-2.5 text-xs text-stone-500 whitespace-nowrap">
                    {fmtDate(r.createdAt)}
                  </td>

                  <td className="p-2.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <Btn
                        variant="soft"
                        onClick={() => handleFireAlert(r)}
                        busy={firingId === r.id}
                        title="Send back-in-stock alert with direct Shop Now link"
                      >
                        <BellRing className="w-3.5 h-3.5 text-[#b1276f]" />
                        <span>Send Alert Now</span>
                      </Btn>
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Remove request"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#fbeef5] text-[#8d2560] flex items-center justify-center mx-auto mb-3">
                <BellRing className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-stone-800">No Restock Requests Waiting</p>
              <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
                When customers tap &ldquo;Notify Me When Available&rdquo; on any out-of-stock product or shade, they will appear here.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}


