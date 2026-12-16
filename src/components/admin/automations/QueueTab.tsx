"use client";

import React, { useCallback, useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Banner } from "@astryxdesign/core/Banner";
import { Icon } from "@astryxdesign/core/Icon";
import { Check, Inbox, MessageCircle, RefreshCw, Send, X } from "lucide-react";
import { Drawer, ErrorState, LoadingState, fmtDate, useApi } from "@/components/admin/ui";
import { API, STATUS_LABEL, STATUS_TONE, channelLabel, type Overview, type QueueRow } from "./shared";
import { Badge as ToneBadge } from "@/components/admin/ui";

const STATUS_OPTIONS = [
  { value: "all", label: "All messages" },
  { value: "pending", label: "Scheduled" },
  { value: "simulated", label: "Simulated" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
  { value: "cancelled", label: "Cancelled" },
];

interface QueueData { queue: QueueRow[]; matched: number; total: number; counts: Record<string, number> }

export function QueueTab({ data, onChanged }: { data: Overview; onChanged: () => void }) {
  const { call, say } = useApi();
  const [status, setStatus] = useState("all");
  const [flow, setFlow] = useState("all");
  const [channel, setChannel] = useState("all");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(50);
  const [rows, setRows] = useState<QueueData | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<QueueRow | null>(null);
  const [busy, setBusy] = useState("");
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const sp = new URLSearchParams({ view: "queue", limit: String(limit) });
      if (status !== "all") sp.set("status", status);
      if (flow !== "all") sp.set("flow", flow);
      if (channel !== "all") sp.set("channel", channel);
      if (search.trim()) sp.set("q", search.trim());
      const r = await fetch(`${API}?${sp}`, { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load the queue.");
      setRows(r);
    } catch (e: any) {
      setError(e.message || "Could not load the queue.");
    }
  }, [status, flow, channel, search, limit]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const act = async (row: QueueRow, op: "cancel" | "retry" | "send_now" | "mark_sent", okMsg: string) => {
    setBusy(row.id + op);
    const r = await call(API, { body: { action: "queue", id: row.id, op } });
    setBusy("");
    if (r) {
      say("ok", okMsg);
      if (r.item) setOpen((cur) => (cur && cur.id === row.id ? r.item : cur));
      await load();
      onChanged();
    }
  };

  const runNow = async () => {
    setRunning(true);
    const r = await call(API, { body: { action: "run_now" } });
    setRunning(false);
    if (r?.result) {
      const x = r.result;
      say("ok", x.processed ? `Done: ${x.sent} sent, ${x.simulated} simulated, ${x.skipped} skipped, ${x.failed} failed` : "Nothing was due right now");
      await load();
      onChanged();
    }
  };

  const flowOptions = [{ value: "all", label: "All flows" }, ...data.flows.map((f) => ({ value: f.id, label: f.name }))];

  return (
    <VStack gap={3}>
      <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
        <HStack gap={1} wrap="wrap">
          {rows && Object.entries(rows.counts).map(([k, n]) => (
            <Badge key={k} variant={k === "failed" ? "error" : k === "simulated" ? "yellow" : k === "sent" ? "success" : k === "pending" ? "info" : "neutral"} label={`${STATUS_LABEL[k as QueueRow["status"]] || k} ${n}`} />
          ))}
        </HStack>
        <Button label="Run due messages now" size="sm" icon={<Icon icon={RefreshCw} />} isLoading={running} onClick={runNow} />
      </HStack>

      <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
        <Selector label="Status" value={status} onChange={(v) => { setLimit(50); setStatus(v || "all"); }} options={STATUS_OPTIONS} width="100%" />
        <Selector label="Flow" value={flow} onChange={(v) => { setLimit(50); setFlow(v || "all"); }} options={flowOptions} hasSearch width="100%" />
        <Selector label="Channel" value={channel} onChange={(v) => { setLimit(50); setChannel(v || "all"); }} options={[{ value: "all", label: "All channels" }, { value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "Email" }]} width="100%" />
        <TextInput label="Phone" inputMode="numeric" value={search} onChange={(v) => { setLimit(50); setSearch(v.replace(/[^\d+ ]/g, "")); }} width="100%" />
      </Grid>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !rows ? (
        <LoadingState rows={4} label="Loading messages" />
      ) : rows.queue.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon icon={Inbox} size="lg" color="accent" />}
            title={rows.total ? "No messages match these filters" : "No messages yet"}
            description={rows.total ? "Change or clear the filters." : "Messages appear here as customers order, leave their cart or sign up."}
          />
        </Card>
      ) : (
        <Card padding={0}>
          <List hasDividers>
            {rows.queue.map((q) => (
              <ListItem
                key={q.id}
                align="start"
                onClick={() => setOpen(q)}
                label={<Text weight="bold" maxLines={1}>{q.ruleName}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" maxLines={1}>{q.customer ? `${q.customer} · ` : ""}+{q.phone}</Text>
                    <HStack gap={1} wrap="wrap" vAlign="center">
                      <ToneBadge tone={STATUS_TONE[q.status]}>{STATUS_LABEL[q.status]}</ToneBadge>
                      <Badge variant="info" label={channelLabel(q.channel)} />
                      <Text type="supporting" color="secondary">{q.status === "pending" ? `due ${fmtDate(q.dueAt)}` : fmtDate(q.sentAt || q.createdAt)}</Text>
                    </HStack>
                    {q.reason && q.status !== "sent" ? <Text type="supporting" color="secondary" maxLines={2}>{q.reason}</Text> : null}
                  </VStack>
                }
                endContent={
                  q.status === "simulated" && q.waLink ? (
                    <Button label="Send via WhatsApp" size="sm" variant="primary" href={q.waLink} target="_blank" rel="noopener noreferrer" icon={<Icon icon={MessageCircle} />} onClick={(e: React.MouseEvent) => e.stopPropagation()} />
                  ) : undefined
                }
              />
            ))}
          </List>
        </Card>
      )}
      {rows && rows.matched > rows.queue.length ? (
        <HStack hAlign="center">
          <Button label={`Show more (${rows.matched - rows.queue.length} left)`} onClick={() => setLimit((n) => n + 50)} />
        </HStack>
      ) : null}

      {open && (
        <Drawer title={open.ruleName} subtitle={`${channelLabel(open.channel)} · ${open.customer ? `${open.customer} · ` : ""}+${open.phone}`} onClose={() => setOpen(null)}>
          <HStack gap={1} wrap="wrap" vAlign="center">
            <ToneBadge tone={STATUS_TONE[open.status]}>{STATUS_LABEL[open.status]}</ToneBadge>
            {open.manualSentAt ? <Badge variant="success" label={`Sent by you ${fmtDate(open.manualSentAt)}`} /> : null}
            <Text type="supporting" color="secondary">{open.status === "pending" ? `Due ${fmtDate(open.dueAt)}` : `At ${fmtDate(open.sentAt || open.createdAt)}`}</Text>
          </HStack>
          {open.reason ? <Banner status={open.status === "failed" ? "error" : "info"} title={open.reason} collapsible={false} /> : null}
          <Card padding={3} className="bg-muted min-w-0">
            <VStack gap={2}>
              {open.subject ? <Text weight="bold" className="break-words">{open.subject}</Text> : null}
              <Text className="whitespace-pre-wrap break-words" data-testid="queue-message">{open.text || "(message text not available)"}</Text>
            </VStack>
          </Card>
          {open.status === "pending" && <Text type="supporting" color="secondary">This is how it reads now. It is filled in again with the latest wording when it is sent.</Text>}
          <VStack gap={2}>
            {open.waLink && open.status !== "cancelled" ? (
              <Button label="Send via WhatsApp" variant="primary" width="100%" href={open.waLink} target="_blank" rel="noopener noreferrer" icon={<Icon icon={MessageCircle} />} />
            ) : null}
            {open.status === "simulated" && !open.manualSentAt ? (
              <Button label="I sent it myself" width="100%" icon={<Icon icon={Check} />} isLoading={busy === open.id + "mark_sent"} onClick={() => act(open, "mark_sent", "Marked as sent by you")} />
            ) : null}
            {open.status === "pending" ? (
              <>
                <Button label="Send now" width="100%" icon={<Icon icon={Send} />} isLoading={busy === open.id + "send_now"} onClick={() => { if (window.confirm("Send this message now? It goes to the customer immediately. Promotional messages still wait for 9:30 am if it is night in India.")) act(open, "send_now", "Processed"); }} />
                <Button label="Cancel this message" variant="ghost" width="100%" icon={<Icon icon={X} />} isLoading={busy === open.id + "cancel"} onClick={() => act(open, "cancel", "Cancelled")} />
              </>
            ) : null}
            {["failed", "skipped", "cancelled", "simulated"].includes(open.status) ? (
              <Button label={open.status === "simulated" ? "Queue it again" : "Try again"} variant="ghost" width="100%" icon={<Icon icon={RefreshCw} />} isLoading={busy === open.id + "retry"} onClick={() => act(open, "retry", "Queued again")} />
            ) : null}
          </VStack>
        </Drawer>
      )}
    </VStack>
  );
}
