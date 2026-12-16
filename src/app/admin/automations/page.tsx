"use client";

import React, { useCallback, useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHead, Tabs, LoadingState, ErrorState, fmtDate, useApi } from "@/components/admin/ui";
import { FlowsTab } from "@/components/admin/automations/FlowsTab";
import { FlowDrawer } from "@/components/admin/automations/FlowDrawer";
import { TemplatesTab } from "@/components/admin/automations/TemplatesTab";
import { TemplateEditor } from "@/components/admin/automations/TemplateEditor";
import { QueueTab } from "@/components/admin/automations/QueueTab";
import { ResultsTab } from "@/components/admin/automations/ResultsTab";
import { API, type Flow, type Overview } from "@/components/admin/automations/shared";

/** The worker checked for due messages in the last 15 minutes (so something is running the schedule). */
const workerRecent = (at?: string) => !!at && Date.now() - new Date(at).getTime() < 15 * 60_000;

/** Admin → Automations: repeat-purchase and notification messages the owner can switch on and edit without code. */
export default function AutomationsPage() {
  const { call, say } = useApi();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("flows");
  const [busyId, setBusyId] = useState("");
  const [editFlow, setEditFlow] = useState<Flow | null>(null);
  const [editTpl, setEditTpl] = useState<{ key: string; channel: "whatsapp" | "email" } | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch(`${API}?view=overview`, { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load automations.");
      setData(r);
      setVersion((v) => v + 1);
    } catch (e: any) {
      setError(e.message || "Could not load automations.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (flow: Flow, on: boolean) => {
    setBusyId(flow.id);
    const r = await call(API, { body: { action: "toggle_flow", id: flow.id, enabled: on } });
    setBusyId("");
    if (r?.flow) {
      say("ok", `${flow.name} is ${on ? "on" : "off"}`);
      setData((d) => (d ? { ...d, flows: d.flows.map((f) => (f.id === flow.id ? r.flow : f)) } : d));
    }
  };

  const waiting = data ? Object.values(data.stats).reduce((n, s) => n + s.queued, 0) : undefined;

  return (
    <AdminShell title="Automations">
      <PageHead title="Automations" sub="Messages that bring customers back and keep them informed" />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <LoadingState rows={5} label="Loading automations" />
      ) : (
        <VStack gap={4}>
          {data.status.simulation ? (
            <Banner
              status="info"
              title="Test mode: nothing is sent to customers yet"
              description={`${!data.status.whatsappLive ? "WhatsApp is not connected" : ""}${!data.status.whatsappLive && !data.status.emailLive ? " and " : ""}${!data.status.emailLive ? "email is not connected" : ""}. Messages are written and kept in Queue as “Simulated”. Open one and tap Send via WhatsApp to send it yourself.`}
              collapsible={false}
            />
          ) : (
            <Banner status="success" title="WhatsApp and email are connected" description="Messages go out automatically." collapsible={false} />
          )}
          {!data.status.cronSecret && !workerRecent(data.status.worker?.lastRunAt) ? (
            <Banner status="warning" title="Automatic sending is not running" description="Messages wait until the scheduled job is set up. Ask your developer to follow the Automations section of the deployment guide." collapsible={false} />
          ) : null}
          {/localhost|127\.0\.0\.1/.test(data.status.siteUrl) ? (
            <Banner status="warning" title="Links in messages point to a test address" description="Set the real website address (NEXT_PUBLIC_APP_URL) before going live, so customers get working links." collapsible={false} />
          ) : null}
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "flows", label: "Flows", count: data.flows.filter((f) => f.enabled).length },
              { key: "templates", label: "Messages" },
              { key: "queue", label: "Queue", count: waiting || undefined },
              { key: "results", label: "Results" },
            ]}
          />
          {tab === "flows" && <FlowsTab data={data} busyId={busyId} onToggle={toggle} onEdit={setEditFlow} />}
          {tab === "templates" && <TemplatesTab data={data} onOpen={(key) => setEditTpl({ key, channel: "whatsapp" })} />}
          {tab === "queue" && <QueueTab data={data} onChanged={load} />}
          {tab === "results" && <ResultsTab refreshKey={version} />}
          {data.status.worker?.lastRunAt ? <Text type="supporting" color="secondary">Last checked for due messages: {fmtDate(data.status.worker.lastRunAt)}</Text> : null}
        </VStack>
      )}

      {data && editFlow && (
        <FlowDrawer
          key={editFlow.id}
          flow={editFlow}
          data={data}
          onClose={() => setEditFlow(null)}
          onSaved={() => { setEditFlow(null); load(); }}
          onEditTemplate={(key, channel) => { setEditFlow(null); setEditTpl({ key, channel }); }}
        />
      )}
      {data && editTpl && (
        <TemplateEditor
          key={editTpl.key}
          data={data}
          tplKey={editTpl.key}
          initialChannel={editTpl.channel}
          onClose={() => setEditTpl(null)}
          onSaved={load}
        />
      )}
    </AdminShell>
  );
}
