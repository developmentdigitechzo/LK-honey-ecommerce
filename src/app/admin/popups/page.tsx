"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Badge, Btn, Card, Field, PageHead, Toggle, inputCls, toLocalInput, fromLocalInput, useApi } from "@/components/admin/ui";
import { ArrowDown, ArrowUp, Gift, Plus, Trash2, X } from "lucide-react";

type Ann = { id: string; text: string; link?: string; active: boolean; order: number; startAt?: string; endAt?: string };
type Popup = any;

const TYPE_LABEL: Record<string, string> = { whatsapp_optin: "WhatsApp opt-in", offer: "Offer / coupon", announcement: "Announcement", push_optin: "Browser notifications" };
const TRIGGER_LABEL = (p: Popup) => (p.trigger === "delay" ? `after ${p.triggerValue}s` : p.trigger === "scroll" ? `at ${p.triggerValue}% scroll` : "on exit intent");

export default function PopupsAdmin() {
  const { call, say, ToastView } = useApi();
  const [anns, setAnns] = useState<Ann[] | null>(null);
  const [settings, setSettings] = useState({ rotateSeconds: 4, enabled: true });
  const [newAnn, setNewAnn] = useState({ text: "", link: "" });
  const [popups, setPopups] = useState<Popup[] | null>(null);
  const [defaults, setDefaults] = useState<any>(null);
  const [edit, setEdit] = useState<Popup | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([call("/api/admin/announcements"), call("/api/admin/popups")]);
    if (a) { setAnns(a.messages); setSettings(a.settings); }
    if (p) { setPopups(p.popups); setDefaults(p.defaults); }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const saveAnn = async (m: Partial<Ann>, msg = "Saved") => {
    const r = await call("/api/admin/announcements", { body: { message: m } });
    if (r) { say("ok", msg); load(); }
    return r;
  };
  const move = async (i: number, d: number) => {
    if (!anns) return;
    const ids = anns.map((a) => a.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await call("/api/admin/announcements", { body: { reorder: ids } });
    load();
  };
  const savePopup = async (p: Popup, msg = "Popup saved") => {
    setBusy(true);
    const r = await call("/api/admin/popups", { body: p });
    setBusy(false);
    if (r) { say("ok", msg); load(); }
    return r;
  };

  return (
    <AdminShell>
      <PageHead title="Popups & Announcement Bar" sub="Change the rotating top-bar text and run popups that collect WhatsApp opt-ins or push offers – no code needed. Changes show on the store within a minute." />

      <Card
        title="Announcement bar"
        action={
          <div className="flex items-center gap-3 text-xs text-stone-600">
            <label className="flex items-center gap-2">Rotate every
              <input type="number" min={2} max={30} className={`${inputCls} !w-16 !min-h-[32px]`} value={settings.rotateSeconds} onChange={(e) => setSettings({ ...settings, rotateSeconds: Number(e.target.value) })} onBlur={() => call("/api/admin/announcements", { body: { settings } })} /> s
            </label>
            <span className="flex items-center gap-2">Show bar <Toggle on={settings.enabled} label="Show announcement bar" onChange={async (v) => { setSettings({ ...settings, enabled: v }); await call("/api/admin/announcements", { body: { settings: { ...settings, enabled: v } } }); say("ok", v ? "Bar visible" : "Bar hidden"); }} /></span>
          </div>
        }
      >
        <div className="rounded-xl overflow-hidden border border-stone-200 mb-4">
          <div className="bg-gradient-to-r from-[#663a8b] via-[#8d2560] to-[#b1276f] text-white text-center text-xs font-medium py-2 px-3">
            ✿ {anns?.find((a) => a.active)?.text || "Free Shipping on 10+ Hijabs | Premium Hijab Boutique (default – add messages below)"} ✿
          </div>
          <p className="text-[11px] text-stone-400 px-3 py-1.5 bg-stone-50">Live preview · {anns?.filter((a) => a.active).length || 0} active message(s)</p>
        </div>
        <ul className="divide-y divide-stone-100">
          {anns?.map((a, i) => (
            <li key={a.id} className="py-2.5 flex flex-wrap items-center gap-3">
              <div className="flex flex-col">
                <button aria-label="Move up" onClick={() => move(i, -1)} className="p-0.5 text-stone-400 hover:text-[#7b2d8e]"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button aria-label="Move down" onClick={() => move(i, 1)} className="p-0.5 text-stone-400 hover:text-[#7b2d8e]"><ArrowDown className="w-3.5 h-3.5" /></button>
              </div>
              <input className={`${inputCls} flex-1 min-w-[220px]`} defaultValue={a.text} maxLength={140} onBlur={(e) => e.target.value !== a.text && saveAnn({ ...a, text: e.target.value }, "Message updated")} aria-label="Message text" />
              <input className={`${inputCls} !w-44`} placeholder="Link (optional)" defaultValue={a.link || ""} onBlur={(e) => e.target.value !== (a.link || "") && saveAnn({ ...a, link: e.target.value || undefined }, "Link updated")} aria-label="Link" />
              <input type="datetime-local" className={`${inputCls} !w-48`} title="Show until (optional)" defaultValue={toLocalInput(a.endAt)} onBlur={(e) => saveAnn({ ...a, endAt: fromLocalInput(e.target.value) }, "Schedule updated")} aria-label="Show until" />
              <Toggle on={a.active} label="Active" onChange={(v) => saveAnn({ ...a, active: v }, v ? "Message on" : "Message off")} />
              <button aria-label="Delete message" onClick={async () => { await call(`/api/admin/announcements?id=${a.id}`, { method: "DELETE" }); load(); }} className="p-2 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 mt-3">
          <input className={`${inputCls} flex-1 min-w-[220px]`} maxLength={140} placeholder="New message, e.g. Eid Edit is live – 12 new satin shades" value={newAnn.text} onChange={(e) => setNewAnn({ ...newAnn, text: e.target.value })} />
          <input className={`${inputCls} !w-44`} placeholder="/category/satin-collection" value={newAnn.link} onChange={(e) => setNewAnn({ ...newAnn, link: e.target.value })} />
          <Btn disabled={newAnn.text.trim().length < 3} onClick={async () => { const r = await saveAnn({ text: newAnn.text, link: newAnn.link || undefined, active: true }, "Message added"); if (r) setNewAnn({ text: "", link: "" }); }}><Plus className="w-3.5 h-3.5" /> Add</Btn>
        </div>
      </Card>

      <div className="flex items-center justify-between mt-6 mb-3">
        <h2 className="text-sm font-bold text-[#2d1238]">Popups</h2>
        <Btn onClick={() => setEdit({ ...defaults })}><Plus className="w-3.5 h-3.5" /> New popup</Btn>
      </div>
      {popups && popups.length === 0 && <Card><p className="text-sm text-stone-500 text-center py-4">No popups yet. Start with the ready-made “WhatsApp welcome offer”.</p></Card>}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {popups?.map((p) => {
          const rate = p.views ? Math.round((p.conversions / p.views) * 1000) / 10 : 0;
          return (
            <div key={p.id} className="bg-white rounded-2xl border border-stone-200 shadow-sm p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-bold text-[#2d1238] text-sm">{p.name}</p><p className="text-[11px] text-stone-500">{TYPE_LABEL[p.type]} · {TRIGGER_LABEL(p)} · {p.pages} pages</p></div>
                <Toggle on={p.active} label={`${p.name} live`} onChange={(v) => savePopup({ ...p, active: v }, v ? "Popup is live" : "Popup paused")} />
              </div>
              <div className="flex gap-2">{p.active ? <Badge tone="green">Live</Badge> : <Badge>Paused</Badge>}{p.endAt && <Badge tone="blue">until {new Date(p.endAt).toLocaleDateString("en-IN")}</Badge>}</div>
              <div className="grid grid-cols-3 text-center bg-stone-50 rounded-xl py-2">
                <div><p className="font-bold text-[#2d1238]">{p.views}</p><p className="text-[10px] text-stone-400">Views</p></div>
                <div><p className="font-bold text-[#2d1238]">{p.conversions}</p><p className="text-[10px] text-stone-400">{p.type === "whatsapp_optin" ? "Opt-ins" : "Clicks"}</p></div>
                <div><p className="font-bold text-[#2d1238]">{rate}%</p><p className="text-[10px] text-stone-400">Rate</p></div>
              </div>
              <div className="flex gap-2 justify-end mt-auto">
                <Btn variant="danger" onClick={async () => { if (confirm("Delete this popup?")) { await call(`/api/admin/popups?id=${p.id}`, { method: "DELETE" }); load(); } }}>Delete</Btn>
                <Btn variant="ghost" onClick={() => setEdit(p)}>Edit</Btn>
              </div>
            </div>
          );
        })}
      </div>

      {edit && <PopupEditor p={edit} busy={busy} onClose={() => setEdit(null)} onSave={async (p: Popup) => { const r = await savePopup(p); if (r) setEdit(null); }} />}
      {ToastView}
    </AdminShell>
  );
}

function PopupEditor({ p: init, onClose, onSave, busy }: any) {
  const [p, setP] = useState<Popup>(init);
  const set = (k: string, v: any) => setP((x: any) => ({ ...x, [k]: v }));
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50/70 shrink-0">
          <h3 className="text-base font-bold text-[#2d1238]">
            {init.id ? "Edit popup" : "New popup"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-[#2d1238] hover:bg-stone-200/60 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-0">
            <div className="rounded-2xl bg-[#f4e6ef] p-5 border border-[#e7d0e0]">
              <div className="bg-white rounded-2xl p-6 shadow-md">
                <div className="w-10 h-10 rounded-full bg-[#fbeef5] text-[#b1276f] flex items-center justify-center mb-3">
                  <Gift className="w-5 h-5" />
                </div>
                <p className="font-serif text-lg font-bold text-[#2d1238] leading-tight">
                  {p.title || "Headline"}
                </p>
                <p className="text-xs text-[#5b4560] mt-1.5 leading-relaxed">{p.text}</p>
                {p.type === "whatsapp_optin" && (
                  <div className="mt-3 h-9 rounded-lg border border-stone-200 text-xs text-stone-400 flex items-center px-3">
                    +91 WhatsApp number
                  </div>
                )}
                <div className="mt-3 h-9 rounded-full bg-[#663a8b] text-white text-xs font-semibold flex items-center justify-center">
                  {p.buttonText || "Button"}
                </div>
              </div>
              <p className="text-[11px] text-stone-500 mt-2.5 text-center font-medium">
                Live preview
              </p>
            </div>
          </div>

          {/* Right: Form Fields */}
          <div className="lg:col-span-7 space-y-3.5">
        <Field label="Internal name"><input className={inputCls} value={p.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Type">
          <select className={inputCls} value={p.type} onChange={(e) => set("type", e.target.value)}>
            <option value="whatsapp_optin">WhatsApp opt-in (collects number + consent)</option>
            <option value="offer">Offer / coupon (button to a page)</option>
            <option value="announcement">Announcement (button to a page)</option>
            <option value="push_optin">Browser notifications (asks to allow alerts)</option>
          </select>
        </Field>
        <Field label="Headline"><input className={inputCls} maxLength={70} value={p.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Text"><textarea rows={3} className={`${inputCls} py-2`} maxLength={260} value={p.text} onChange={(e) => set("text", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Button text"><input className={inputCls} maxLength={30} value={p.buttonText} onChange={(e) => set("buttonText", e.target.value)} /></Field>
          <Field label="Coupon code (optional)"><input className={inputCls} value={p.couponCode || ""} onChange={(e) => set("couponCode", e.target.value.toUpperCase())} /></Field>
        </div>
        {p.type !== "whatsapp_optin" && p.type !== "push_optin" && <Field label="Button link"><input className={inputCls} placeholder="/shop" value={p.buttonLink || ""} onChange={(e) => set("buttonLink", e.target.value)} /></Field>}
        <div className="grid grid-cols-2 gap-2">
          <Field label="Show">
            <select className={inputCls} value={p.trigger} onChange={(e) => set("trigger", e.target.value)}>
              <option value="delay">After a delay</option><option value="scroll">After scrolling</option><option value="exit">When leaving (exit intent)</option>
            </select>
          </Field>
          {p.trigger !== "exit" && <Field label={p.trigger === "delay" ? "Seconds" : "Scroll %"}><input type="number" className={inputCls} value={p.triggerValue} onChange={(e) => set("triggerValue", Number(e.target.value))} /></Field>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Pages">
            <select className={inputCls} value={p.pages} onChange={(e) => set("pages", e.target.value)}>
              <option value="all">All pages</option><option value="home">Home only</option><option value="shop">Shop & categories</option><option value="product">Product pages</option><option value="custom">Custom paths</option>
            </select>
          </Field>
          <Field label="Visitors">
            <select className={inputCls} value={p.audience} onChange={(e) => set("audience", e.target.value)}>
              <option value="all">Everyone</option><option value="new">First visit</option><option value="returning">Returning</option>
            </select>
          </Field>
        </div>
        {p.pages === "custom" && <Field label="Paths (comma separated)" hint="e.g. /blog, /category/satin-collection"><input className={inputCls} value={p.customPaths || ""} onChange={(e) => set("customPaths", e.target.value)} /></Field>}
        <Field label="Show again after (days)" hint="0 = once per visit"><input type="number" min={0} className={inputCls} value={p.frequencyDays} onChange={(e) => set("frequencyDays", Number(e.target.value))} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start (optional)"><input type="datetime-local" className={inputCls} value={toLocalInput(p.startAt)} onChange={(e) => set("startAt", fromLocalInput(e.target.value))} /></Field>
          <Field label="End (optional)"><input type="datetime-local" className={inputCls} value={toLocalInput(p.endAt)} onChange={(e) => set("endAt", fromLocalInput(e.target.value))} /></Field>
        </div>
        <label className="flex items-center justify-between text-sm text-stone-700">Live on the store <Toggle on={!!p.active} label="Live" onChange={(v) => set("active", v)} /></label>
        <div className="flex gap-2 justify-end pt-2 border-t border-stone-100">
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn busy={busy} onClick={() => onSave(p)}>Save popup</Btn>
        </div>
          </div>
        </div>
      </div>
    </div>
  );
}
