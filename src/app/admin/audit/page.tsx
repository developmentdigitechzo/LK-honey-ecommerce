"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/ui";
import { Clock, Download, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";

type Entry = { id: string; at: string; actor: string; role: string; action: string; detail?: string; module: string; description: string };

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  customer: "Customer",
  system: "System",
};

const MODULE_STYLE: Record<string, string> = {
  "Sign-ins & Security": "bg-blue-50 text-blue-700 border-blue-100",
  Catalog: "bg-amber-50 text-amber-700 border-amber-100",
  Orders: "bg-emerald-50 text-emerald-700 border-emerald-100",
  "WhatsApp & Automations": "bg-green-50 text-green-700 border-green-100",
  "Popups & Bar": "bg-pink-50 text-pink-700 border-pink-100",
  "Zuhi Petals": "bg-[#f8edf5] text-[#7b2d8e] border-[#efd9ea]",
  "Blog CMS": "bg-orange-50 text-orange-700 border-orange-100",
  System: "bg-stone-100 text-stone-600 border-stone-200",
};

// every module is always listed, so you can see what each one has recorded (even when it is empty)
const MODULES = [
  "Sign-ins & Security",
  "Catalog",
  "Orders",
  "WhatsApp & Automations",
  "Popups & Bar",
  "Zuhi Petals",
  "Blog CMS",
  "System",
];

const PAGE = 50;

const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

const initials = (actor: string) => {
  const base = actor.replace(/^\+/, "").split("@")[0] || "?";
  return base.slice(0, 2).toUpperCase();
};

// stop spreadsheet formulas in exported cells (=, +, -, @)
const csvCell = (v: string) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function AuditLogPage() {
  const { call, say, ToastView } = useApi();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [q, setQ] = useState("");
  const [mod, setMod] = useState("All");
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await call("/api/admin/audit");
    if (r) setEntries(r.entries);
  }, [call]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setLimit(PAGE); }, [q, mod]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    (entries || []).forEach((e) => { m[e.module] = (m[e.module] || 0) + 1; });
    return m;
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (entries || []).filter(
      (e) =>
        (mod === "All" || e.module === mod) &&
        (!needle || `${e.actor} ${ROLE_LABEL[e.role] || e.role} ${e.action} ${e.module} ${e.description}`.toLowerCase().includes(needle))
    );
  }, [entries, q, mod]);

  const exportCsv = () => {
    if (!filtered.length) { say("err", "There are no log entries to export."); return; }
    const rows = [
      ["Timestamp", "Admin user", "Role", "Action", "Module", "Details & changes"],
      ...filtered.map((e) => [fmtStamp(e.at), e.actor, ROLE_LABEL[e.role] || e.role, e.action, e.module, e.description]),
    ];
    const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say("ok", `Exported ${filtered.length} entries.`);
  };

  const clearLogs = async () => {
    if (!entries?.length) return;
    if (!window.confirm("Clear the whole audit log?\n\nThis cannot be undone. A note that the log was cleared (and by whom) will be kept.")) return;
    setBusy(true);
    const r = await call("/api/admin/audit", { method: "DELETE" });
    setBusy(false);
    if (r) { say("ok", "Audit log cleared."); load(); }
  };

  const tabs = ["All", ...MODULES];

  return (
    <AdminShell title="Audit Log">
      <div className="max-w-7xl mx-auto space-y-5 pb-10">
        {/* Header */}
        <div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2d1238] text-white text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" /> Security &amp; System Audit Trail
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#2d1238] mt-3">Audit Log</h1>
          <p className="text-sm text-stone-600 mt-1.5 max-w-3xl">
            Track every important admin action: product and order updates, WhatsApp and popup changes, blog posts, sign-ins and settings.
          </p>
        </div>

        {/* Search + actions in one row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-xl">
            <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search logs by action, user, or module..."
              aria-label="Search logs"
              className="w-full min-h-[46px] pl-11 pr-4 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15"
            />
          </div>
          <button
            onClick={clearLogs}
            disabled={busy || !entries?.length}
            className="inline-flex items-center gap-2 px-4 min-h-[46px] rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-50 text-red-600 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Clear Logs
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 min-h-[46px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export Audit Log
          </button>
          <button
            onClick={load}
            title="Refresh"
            aria-label="Refresh"
            className="inline-flex items-center justify-center w-[46px] h-[46px] rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Module chips */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by module">
          {tabs.map((t) => {
            const active = mod === t;
            const n = t === "All" ? entries?.length || 0 : counts[t] || 0;
            return (
              <button
                key={t}
                role="tab"
                aria-selected={active}
                onClick={() => setMod(t)}
                className={`px-4 py-2 rounded-full border text-[13px] font-semibold transition-colors cursor-pointer ${
                  active ? "bg-[#2d1238] text-white border-[#2d1238]" : "bg-white text-stone-700 border-stone-200 hover:border-[#7b2d8e]/50"
                }`}
              >
                {t === "All" ? "All Modules" : t} ({n})
              </button>
            );
          })}
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          {entries === null ? (
            <p className="text-sm text-stone-500 text-center py-14">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-stone-500 text-center py-14">
              {entries.length === 0 ? "Nothing recorded yet. Actions you take in the admin will show up here." : mod !== "All" && !q.trim() ? `No activity recorded for ${mod} yet.` : "No log entries match your search."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-stone-500 border-b border-stone-100 bg-stone-50/60">
                    <th className="px-5 py-3.5 font-bold">Timestamp</th>
                    <th className="px-5 py-3.5 font-bold">Admin user</th>
                    <th className="px-5 py-3.5 font-bold">Action</th>
                    <th className="px-5 py-3.5 font-bold">Module</th>
                    <th className="px-5 py-3.5 font-bold">Details &amp; changes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filtered.slice(0, limit).map((e) => (
                    <tr key={e.id} className="align-top hover:bg-[#fdf8fb] transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap text-stone-600">
                        <span className="inline-flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-stone-400" />{fmtStamp(e.at)}</span>
                      </td>
                      <td className="px-5 py-4 min-w-[270px]">
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-[#2d1238] text-white text-[11px] font-bold flex items-center justify-center shrink-0">{initials(e.actor)}</span>
                          <span className="font-semibold text-[#2d1238]">
                            {e.actor} <span className="font-normal text-stone-500">({ROLE_LABEL[e.role] || e.role})</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-5 py-4 font-bold text-[#2d1238] min-w-[140px] max-w-[240px]">{e.action}</td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-bold ${MODULE_STYLE[e.module] || MODULE_STYLE.System}`}>{e.module}</span>
                      </td>
                      <td className="px-5 py-4 text-stone-600 max-w-[380px] break-words leading-relaxed">{e.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {filtered.length > limit && (
          <div className="text-center">
            <button
              onClick={() => setLimit((l) => l + PAGE)}
              className="px-5 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Show more ({filtered.length - limit} more)
            </button>
          </div>
        )}
      </div>
      {ToastView}
    </AdminShell>
  );
}
