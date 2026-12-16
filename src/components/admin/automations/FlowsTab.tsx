"use client";

import React from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { Pencil, Workflow } from "lucide-react";
import { channelLabel, delayText, type Flow, type Overview } from "./shared";

function whenText(flow: Flow, data: Overview): string {
  const trig = data.triggers.find((t) => t.key === flow.trigger)?.label || flow.trigger;
  if (flow.refill) return "After delivery, based on how long each pack lasts";
  return flow.delayMinutes === 0 ? `Right away after: ${trig}` : `${delayText(flow.delayMinutes)} after: ${trig}`;
}

export function FlowsTab({
  data,
  busyId,
  onToggle,
  onEdit,
}: {
  data: Overview;
  busyId: string;
  onToggle: (flow: Flow, on: boolean) => void;
  onEdit: (flow: Flow) => void;
}) {
  if (!data.flows.length) {
    return (
      <Card>
        <EmptyState icon={<Icon icon={Workflow} size="lg" color="accent" />} title="No flows yet" description="The built-in flows appear here after the first load. Refresh the page." />
      </Card>
    );
  }
  const groups: { title: string; flows: Flow[] }[] = [];
  for (const f of data.flows) {
    const title = f.group || "Your own flows";
    (groups.find((g) => g.title === title) || (groups[groups.push({ title, flows: [] }) - 1])).flows.push(f);
  }
  return (
    <VStack gap={5}>
      {groups.map((g) => (
        <VStack key={g.title} gap={2} as="section" aria-label={g.title}>
          <Heading level={2} className="text-base">{g.title}</Heading>
          <VStack gap={2}>
            {g.flows.map((f) => {
              const s = data.stats[f.id];
              const channels = (f.channels?.length ? f.channels : ["whatsapp"]) as ("whatsapp" | "email")[];
              return (
                <Card key={f.id} padding={4} className="min-w-0" data-testid={`flow-${f.id}`}>
                  <VStack gap={3}>
                    <HStack gap={3} hAlign="between" vAlign="start">
                      <VStack gap={1} className="min-w-0">
                        <Text weight="bold">{f.name}</Text>
                        <Text type="supporting" color="secondary">{f.description}</Text>
                      </VStack>
                      <Switch label={`${f.name} on or off`} isLabelHidden value={f.enabled} isLoading={busyId === f.id} onChange={(v) => onToggle(f, v)} />
                    </HStack>
                    <Text type="supporting">{whenText(f, data)}</Text>
                    <HStack gap={1} wrap="wrap" vAlign="center">
                      <Badge variant={f.enabled ? "success" : "neutral"} label={f.enabled ? "On" : "Off"} />
                      {channels.map((c) => <Badge key={c} variant="info" label={channelLabel(c)} />)}
                      {f.coupon ? <Badge variant="yellow" label={`Coupon ${f.coupon}`} /> : null}
                      {f.kind === "transactional" ? <Badge label="Order update" /> : null}
                      {s && (s.queued || s.sent || s.simulated) ? (
                        <Text type="supporting" color="secondary">
                          {s.queued} waiting · {s.sent} sent{s.simulated ? ` · ${s.simulated} simulated` : ""}
                        </Text>
                      ) : null}
                    </HStack>
                    <HStack>
                      <Button label="Edit" size="sm" icon={<Icon icon={Pencil} />} onClick={() => onEdit(f)} />
                    </HStack>
                  </VStack>
                </Card>
              );
            })}
          </VStack>
        </VStack>
      ))}
    </VStack>
  );
}
