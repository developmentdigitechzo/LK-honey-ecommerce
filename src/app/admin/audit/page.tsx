"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Badge } from "@astryxdesign/core/Badge";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Download, RefreshCw, ScrollText, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHead, LoadingState, ErrorState, useApi } from "@/components/admin/ui";

type Entry = { id: string; at: string; actor: string; role: string; action: string; detail?: string; module: string; description: string };

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  customer: "Customer",
  system: "System",
};

const MODULES = ["Sign-ins & Security", "Catalog", "Orders", "WhatsApp & Automations", "Popups & Bar", "Blog CMS", "System"];
const PAGE = 50;

const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

// stop spreadsheet formulas in exported cells (leading = + - @ tab or carriage return)
const csvCell = (v: string) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function AuditLogPage() {
  const { call, say } = useApi();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [mod, setMod] = useState("All");
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/admin/audit", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load the activity log.");
      setEntries(r.entries || []);
    } catch (e: any) {
      setError(e.message || "Could not load the activity log.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setLimit(PAGE);
  }, [q, mod]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    (entries || []).forEach((e) => {
      m[e.module] = (m[e.module] || 0) + 1;
    });
    return m;
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (entries || []).filter(
      (e) => (mod === "All" || e.module === mod) && (!needle || `${e.actor} ${ROLE_LABEL[e.role] || e.role} ${e.action} ${e.module} ${e.description}`.toLowerCase().includes(needle))
    );
  }, [entries, q, mod]);

  const exportCsv = () => {
    if (!filtered.length) return say("err", "There are no entries to export.");
    const rows = [
      ["Time", "Admin user", "Role", "Action", "Module", "Details"],
      ...filtered.map((e) => [fmtStamp(e.at), e.actor, ROLE_LABEL[e.role] || e.role, e.action, e.module, e.description]),
    ];
    const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say("ok", `Exported ${filtered.length} entries`);
  };

  const clearLogs = async () => {
    setBusy(true);
    const r = await call("/api/admin/audit", { method: "DELETE" });
    setBusy(false);
    setConfirmClear(false);
    if (r) {
      say("ok", "Activity log cleared");
      load();
    }
  };

  return (
    <AdminShell title="Activity log">
      <PageHead
        title="Activity log"
        sub="Who changed what: products, orders, blog, settings and sign-ins"
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />
            <Button label="Export CSV" variant="ghost" icon={<Icon icon={Download} />} onClick={exportCsv} isDisabled={!filtered.length} />
          </>
        }
      />

      <TextInput label="Search the log" isLabelHidden placeholder="Action, person or detail" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      <Selector
        label="Area"
        isLabelHidden
        value={mod}
        onChange={(v) => setMod(v || "All")}
        options={[{ value: "All", label: `All areas${entries ? ` (${entries.length})` : ""}` }, ...MODULES.map((m) => ({ value: m, label: `${m} (${counts[m] || 0})` }))]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !entries ? (
        <LoadingState rows={5} />
      ) : filtered.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={ScrollText} size="lg" color="secondary" />}
            title={entries.length === 0 ? "Nothing recorded yet" : "No entries match"}
            description={entries.length === 0 ? "Actions you take in the admin will show up here." : mod !== "All" && !q.trim() ? `No activity recorded for ${mod} yet.` : "Try a different search."}
          />
        </AxCard>
      ) : (
        <VStack gap={3}>
          <AxCard padding={0}>
            <List hasDividers>
              {filtered.slice(0, limit).map((e) => (
                <ListItem
                  key={e.id}
                  align="start"
                  label={<Text weight="bold" className="break-words">{e.action}</Text>}
                  description={
                    <VStack gap={1}>
                      {e.description ? <Text type="supporting" color="secondary" className="break-words">{e.description}</Text> : null}
                      <HStack gap={1} wrap="wrap" vAlign="center">
                        <Badge label={e.module} />
                        <Text type="supporting" color="secondary" className="break-all">
                          {e.actor} ({ROLE_LABEL[e.role] || e.role}) · {fmtStamp(e.at)}
                        </Text>
                      </HStack>
                    </VStack>
                  }
                />
              ))}
            </List>
          </AxCard>
          {filtered.length > limit && (
            <HStack hAlign="center">
              <Button label={`Show more (${filtered.length - limit} left)`} onClick={() => setLimit((l) => l + PAGE)} />
            </HStack>
          )}
        </VStack>
      )}

      {entries && entries.length > 0 && (
        <HStack>
          <Button label="Clear the whole log" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setConfirmClear(true)} />
        </HStack>
      )}

      <AlertDialog
        isOpen={confirmClear}
        onOpenChange={(o) => !o && !busy && setConfirmClear(false)}
        title="Clear the whole activity log?"
        description="Every entry is deleted and this cannot be undone. A note that the log was cleared, and by whom, is kept."
        actionLabel="Clear log"
        onAction={clearLogs}
        isActionLoading={busy}
      />
    </AdminShell>
  );
}
