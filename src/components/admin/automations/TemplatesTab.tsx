"use client";

import React from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { Icon } from "@astryxdesign/core/Icon";
import { ChevronRight } from "lucide-react";
import { humanKey, type Overview } from "./shared";

/** One row per message (key); tap to edit its WhatsApp and email text in English or Tamil. */
export function TemplatesTab({ data, onOpen }: { data: Overview; onOpen: (key: string) => void }) {
  const usedBy = new Map<string, string[]>();
  for (const f of data.flows) usedBy.set(f.templateKey, [...(usedBy.get(f.templateKey) || []), f.name]);
  const order = data.flows.map((f) => f.templateKey);
  const keys = Array.from(new Set(data.templates.map((t) => t.key))).sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
  });
  return (
    <VStack gap={3}>
      <Text type="supporting" color="secondary">Tap a message to change its wording. Changes apply to the next message that goes out.</Text>
      <Card padding={0}>
        <List hasDividers>
          {keys.map((key) => {
            const mine = data.templates.filter((t) => t.key === key);
            const has = (ch: string, lang: string) => mine.some((t) => t.channel === ch && t.language === lang && t.body.trim());
            const flows = usedBy.get(key);
            return (
              <ListItem
                key={key}
                align="start"
                onClick={() => onOpen(key)}
                label={<Text weight="bold">{humanKey(key)}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{flows?.length ? `Used by: ${flows.join(", ")}` : "Not used by a flow yet"}</Text>
                    <HStack gap={1} wrap="wrap">
                      <Badge variant={has("whatsapp", "en") ? "success" : "neutral"} label="WhatsApp" />
                      <Badge variant={has("email", "en") ? "success" : "neutral"} label="Email" />
                      <Badge variant={has("whatsapp", "ta") ? "success" : "neutral"} label={has("whatsapp", "ta") ? "Tamil" : "Tamil: empty"} />
                    </HStack>
                  </VStack>
                }
                endContent={<Icon icon={ChevronRight} color="secondary" />}
              />
            );
          })}
        </List>
      </Card>
    </VStack>
  );
}
