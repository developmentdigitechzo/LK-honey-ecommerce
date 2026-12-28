"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Badge } from "@astryxdesign/core/Badge";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Link } from "@astryxdesign/core/Link";
import { CheckCircle2, Inbox, MessageCircle, RefreshCw, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Drawer, PageHead, Tabs, LoadingState, ErrorState, useApi, waLink, waNumber } from "@/components/admin/ui";
import type { ContactMessage } from "@/lib/messages-store";

type Status = ContactMessage["status"];
type TabKey = "New" | "Read" | "Replied" | "All";
const TONE: Record<Status, "warning" | "info" | "success"> = { New: "warning", Read: "info", Replied: "success" };
const initialOf = (name?: string) => (name?.trim()?.[0] || "?").toUpperCase();

export default function AdminMessagesPage() {
  const { call, say } = useApi();
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("New");
  const [openId, setOpenId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessage | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/contact", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success || !Array.isArray(r.messages)) throw new Error(r?.error || "Could not load messages.");
      setMessages(r.messages);
    } catch (e: any) {
      setError(e.message || "Could not load messages.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const l = messages || [];
    return { New: l.filter((m) => m.status === "New").length, Read: l.filter((m) => m.status === "Read").length, Replied: l.filter((m) => m.status === "Replied").length, All: l.length };
  }, [messages]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (messages || []).filter((m) => {
      if (!term && tab !== "All" && m.status !== tab) return false;
      if (!term) return true;
      return [m.name, m.email, m.phone, m.topic, m.message].some((v) => (v || "").toLowerCase().includes(term));
    });
  }, [messages, q, tab]);

  const open = messages?.find((m) => m.id === openId) || null;

  const setStatus = useCallback(
    async (m: ContactMessage, status: Status, quiet = false) => {
      setBusyId(m.id);
      const r = await call("/api/contact", { method: "PUT", body: { id: m.id, status } });
      setBusyId("");
      if (r) {
        setMessages((list) => (list || []).map((x) => (x.id === m.id ? { ...x, status } : x)));
        if (!quiet) say("ok", `Marked ${status.toLowerCase()}`);
      }
    },
    [call, say]
  );

  const openMessage = (m: ContactMessage) => {
    setOpenId(m.id);
    if (m.status === "New") setStatus(m, "Read", true);
  };

  const remove = async () => {
    if (!toDelete) return;
    const m = toDelete;
    setBusyId(m.id);
    const r = await call(`/api/contact?id=${encodeURIComponent(m.id)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (r) {
      setMessages((list) => (list || []).filter((x) => x.id !== m.id));
      setOpenId(null);
      say("ok", "Message deleted");
    }
  };

  return (
    <AdminShell title="Messages">
      <PageHead
        title="Messages"
        sub={messages ? `${counts.New} new · ${counts.All} in total` : "Questions sent from the website contact form"}
        action={<Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />}
      />

      <TextInput label="Search messages" isLabelHidden placeholder="Name, phone, email or message" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      {!q && (
        <Tabs
          value={tab}
          onChange={(k) => setTab(k as TabKey)}
          tabs={[
            { key: "New", label: "New", count: counts.New },
            { key: "Read", label: "Read", count: counts.Read },
            { key: "Replied", label: "Replied", count: counts.Replied },
            { key: "All", label: "All", count: counts.All },
          ]}
        />
      )}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !messages ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={Inbox} size="lg" color="secondary" />}
            title={messages.length === 0 ? "No messages yet" : q ? "No messages match" : tab === "New" ? "No new messages" : "No messages here"}
            description={messages.length === 0 ? "When a customer writes to you from the website, the message shows up here." : q ? "Try a different name or phone number." : "Messages move here as you update them."}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((m) => (
              <ListItem
                key={m.id}
                align="start"
                onClick={() => openMessage(m)}
                label={<Text weight={m.status === "New" ? "bold" : "medium"} maxLines={1}>{m.name || "Customer"}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" maxLines={2}>{m.message}</Text>
                    <HStack gap={1} wrap="wrap">
                      <Badge variant={TONE[m.status] || "neutral"} label={m.status} />
                      {m.topic ? <Badge label={m.topic} /> : null}
                      <Text type="supporting" color="secondary">{m.date}</Text>
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {open && (
        <Drawer title={open.name || "Customer"} subtitle={`${initialOf(open.name)} · received ${open.date}`} onClose={() => setOpenId(null)}>
          <HStack gap={1} wrap="wrap">
            <Badge variant={TONE[open.status] || "neutral"} label={open.status} />
            {open.topic ? <Badge label={open.topic} /> : null}
          </HStack>
          <MetadataList>
            <MetadataListItem label="Email">
              <Link href={`mailto:${open.email}`}>{open.email}</Link>
            </MetadataListItem>
            {open.phone ? (
              <MetadataListItem label="Phone">
                <Link href={`tel:+${waNumber(open.phone)}`}>{open.phone}</Link>
              </MetadataListItem>
            ) : null}
          </MetadataList>
          <Text className="whitespace-pre-wrap break-words">{open.message}</Text>
          {open.phone && (
            <Button
              label="Reply on WhatsApp"
              variant="primary"
              icon={<Icon icon={MessageCircle} />}
              width="100%"
              href={waLink(open.phone, `Hi ${open.name || ""}, thank you for contacting LK Honey Products.`)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => open.status !== "Replied" && setStatus(open, "Replied", true)}
            />
          )}
          {open.status !== "Replied" ? (
            <Button label="Mark as replied" icon={<Icon icon={CheckCircle2} />} width="100%" isLoading={busyId === open.id} onClick={() => setStatus(open, "Replied")} />
          ) : (
            <Button label="Mark as new again" width="100%" isLoading={busyId === open.id} onClick={() => setStatus(open, "New")} />
          )}
          <Button label="Delete message" variant="ghost" icon={<Icon icon={Trash2} />} width="100%" onClick={() => setToDelete(open)} />
        </Drawer>
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete the message from ${toDelete?.name || "this customer"}?`}
        description="It cannot be brought back."
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}
