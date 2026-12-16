"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";

/** Shared building blocks for the Super Admin screens (same look as the existing admin pages). */

export const Card: React.FC<{ children: React.ReactNode; className?: string; title?: React.ReactNode; action?: React.ReactNode }> = ({ children, className = "", title, action }) => (
  <section className={`min-w-0 bg-white rounded-2xl border border-stone-200 shadow-sm p-4 sm:p-5 ${className}`}>
    {(title || action) && (
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        {title && <h2 className="text-sm font-bold text-[#2d1238]">{title}</h2>}
        {action}
      </div>
    )}
    {children}
  </section>
);

const BADGE: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  blue: "bg-blue-50 text-blue-800 border-blue-200",
  plum: "bg-[#f8edf5] text-[#7b2d8e] border-[#efd9ea]",
  grey: "bg-stone-100 text-stone-600 border-stone-200",
};
export const Badge: React.FC<{ tone?: keyof typeof BADGE; children: React.ReactNode }> = ({ tone = "grey", children }) => (
  <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${BADGE[tone]}`}>{children}</span>
);

/** Nielsen #1 – visibility of system status: green = working, red = needs action, amber = test mode. */
export const StatusDot: React.FC<{ state: "ok" | "off" | "warn"; label: string; hint?: string }> = ({ state, label, hint }) => (
  <div className="flex items-start gap-2.5 py-2">
    <span
      aria-hidden
      className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${state === "ok" ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,.18)]" : state === "warn" ? "bg-amber-400 shadow-[0_0_0_3px_rgba(251,191,36,.2)]" : "bg-red-500 shadow-[0_0_0_3px_rgba(239,68,68,.15)]"}`}
    />
    <div className="min-w-0">
      <p className="text-sm font-semibold text-[#2d1238]">
        {label} <span className="sr-only">{state === "ok" ? "(working)" : state === "warn" ? "(test mode)" : "(not set up)"}</span>
      </p>
      {hint && <p className="text-xs text-stone-500 leading-relaxed">{hint}</p>}
    </div>
  </div>
);

export const Btn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft"; busy?: boolean }> = ({
  variant = "primary",
  busy,
  className = "",
  children,
  disabled,
  ...rest
}) => {
  const v =
    variant === "primary"
      ? "bg-[#7b2d8e] hover:bg-[#5e2170] text-white border-[#7b2d8e]"
      : variant === "danger"
      ? "bg-white hover:bg-red-50 text-red-600 border-red-200"
      : variant === "soft"
      ? "bg-[#f8edf5] hover:bg-[#f1dcec] text-[#7b2d8e] border-transparent"
      : "bg-white hover:bg-stone-50 text-stone-700 border-stone-200";
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border text-xs sm:text-[13px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${v} ${className}`}
    >
      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
};

export const inputCls =
  "w-full min-h-[40px] px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15";

export const Field: React.FC<{ label: React.ReactNode; hint?: string; children: React.ReactNode; className?: string }> = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="block text-xs font-semibold text-stone-600 mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-stone-400 mt-1">{hint}</span>}
  </label>
);

export const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ on, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-50 ${on ? "bg-[#7b2d8e]" : "bg-stone-300"}`}
  >
    <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
  </button>
);

export const Tabs: React.FC<{ tabs: { key: string; label: string; count?: number }[]; value: string; onChange: (k: string) => void }> = ({ tabs, value, onChange }) => (
  <div role="tablist" className="flex gap-1 overflow-x-auto bg-white border border-stone-200 rounded-2xl p-1 no-scrollbar">
    {tabs.map((t) => (
      <button
        key={t.key}
        role="tab"
        aria-selected={value === t.key}
        onClick={() => onChange(t.key)}
        className={`shrink-0 px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-colors ${value === t.key ? "bg-[#7b2d8e] text-white" : "text-stone-600 hover:bg-[#f8edf5]"}`}
      >
        {t.label}
        {t.count != null && <span className={`ml-1.5 text-[11px] ${value === t.key ? "text-white/80" : "text-stone-400"}`}>{t.count}</span>}
      </button>
    ))}
  </div>
);

export const PageHead: React.FC<{ title: string; sub: string; action?: React.ReactNode }> = ({ title, sub, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-[#2d1238]">{title}</h1>
      <p className="text-sm text-stone-500 mt-1 max-w-2xl">{sub}</p>
    </div>
    {action}
  </div>
);

/** Fetch helper + toast for admin actions. */
export function useApi() {
  const [toast, setToast] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const say = useCallback((tone: "ok" | "err", text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast(null), 3500);
  }, []);
  const call = useCallback(async (url: string, init?: { method?: string; body?: any }) => {
    try {
      const res = await fetch(url, {
        method: init?.method || (init?.body ? "POST" : "GET"),
        headers: init?.body ? { "Content-Type": "application/json" } : undefined,
        body: init?.body ? JSON.stringify(init.body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    } catch (e: any) {
      say("err", e.message || "Something went wrong");
      return null;
    }
  }, [say]);
  const ToastView = toast ? (
    <div role="status" className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 lg:left-auto lg:right-5 z-[80] lg:max-w-sm px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${toast.tone === "ok" ? "bg-[#2d1238] text-white" : "bg-red-600 text-white"}`}>
      {toast.text}
    </div>
  ) : null;
  return { call, say, ToastView };
}

export const fmtDate = (s?: string) =>
  s ? new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

/** datetime-local value ⇄ ISO */
export const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined);

/* ---------------- Drawer ---------------- */
export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md h-full bg-[#faf7fb] shadow-2xl overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-[#2d1238]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="p-2 rounded-lg hover:bg-stone-100"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
