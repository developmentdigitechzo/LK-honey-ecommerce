"use client";

import React, { useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { BarChart3, MessageCircle, Send, ShoppingBag } from "lucide-react";
import { ErrorState, LoadingState, money } from "@/components/admin/ui";
import { KpiTile } from "@/components/admin/widgets";
import { API } from "./shared";
import type { FlowStat } from "@/lib/notify-stats";

interface Results {
  flows: { id: string; name: string; kind: string; enabled: boolean; group: string }[];
  stats: Record<string, FlowStat>;
  conversionDays: number;
}

export function ResultsTab({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const load = React.useCallback(async () => {
    setError("");
    try {
      const r = await fetch(`${API}?view=results`, { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load results.");
      setData(r);
    } catch (e: any) {
      setError(e.message || "Could not load results.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingState rows={4} label="Loading results" />;

  const rows = data.flows.map((f) => ({ f, s: data.stats[f.id] })).filter((x) => x.s);
  const sum = (k: keyof FlowStat) => rows.reduce((n, x) => n + (Number(x.s[k]) || 0), 0);
  const totalActivity = sum("sent") + sum("simulated") + sum("queued") + sum("failed");
  if (!totalActivity) {
    return (
      <Card>
        <EmptyState
          icon={<Icon icon={BarChart3} size="lg" color="accent" />}
          title="No results yet"
          description="Once messages are scheduled, sent or simulated, you will see how each flow does here."
        />
      </Card>
    );
  }
  const marketing = rows.filter((x) => x.f.kind !== "transactional");
  return (
    <VStack gap={4}>
      <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
        <KpiTile label="Waiting to go" value={sum("queued")} icon={Send} />
        <KpiTile label="Sent" value={sum("sent")} icon={MessageCircle} />
        <KpiTile label="Simulated" value={sum("simulated")} hint="not connected yet" icon={MessageCircle} />
        <KpiTile label={`Ordered within ${data.conversionDays} days`} value={marketing.reduce((n, x) => n + (x.s.converted || 0), 0)} hint={money(marketing.reduce((n, x) => n + (x.s.revenue || 0), 0))} icon={ShoppingBag} />
      </Grid>
      <Card padding={0}>
        <List hasDividers>
          {rows.map(({ f, s }) => (
            <ListItem
              key={f.id}
              align="start"
              label={<Text weight="bold">{f.name}</Text>}
              description={
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    {s.queued} waiting · {s.sent} sent · {s.simulated} simulated · {s.failed} failed
                  </Text>
                  <Text type="supporting" color="secondary">
                    {s.skipped} skipped · {s.cancelled} cancelled
                  </Text>
                </VStack>
              }
              endContent={
                s.converted === null ? (
                  <Text type="supporting" color="secondary">Order update</Text>
                ) : (
                  <VStack gap={0}>
                    <Text weight="bold" hasTabularNumbers>{s.converted} ordered</Text>
                    <Text type="supporting" color="secondary" hasTabularNumbers>{money(s.revenue || 0)}</Text>
                  </VStack>
                )
              }
            />
          ))}
        </List>
      </Card>
      <Text type="supporting" color="secondary">
        “Ordered” means the same customer placed an order within {data.conversionDays} days after a message from that flow. It shows who bought after a message, not that the message caused it. Order updates are not counted.
      </Text>
    </VStack>
  );
}
