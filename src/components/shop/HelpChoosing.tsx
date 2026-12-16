"use client";

import React from "react";
import { WhatsAppButton } from "@/components/brand/WhatsAppButton";
import { Text } from "@astryxdesign/core/Text";
import { BRAND } from "@/config/brand";

/** "Need help choosing? Chat on WhatsApp" with a message that already says what the shopper is looking at. */
export function HelpChoosing({ context, compact = false }: { context?: string; compact?: boolean }) {
  const message = `Hi ${BRAND.shortName}, I need help choosing a honey.${context ? ` ${context}` : ""}`;
  if (compact) {
    return <WhatsAppButton message={message} label="Need help choosing? Chat on WhatsApp" variant="ghost" isFullWidth />;
  }
  return (
    <div className="flex flex-col gap-3 rounded-container border border-border bg-honey-tint p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-0.5">
        <Text weight="semibold">Need help choosing?</Text>
        <Text size="sm" color="secondary">{`${BRAND.contact.person} from ${BRAND.shortName} will help you pick.`}</Text>
      </div>
      <WhatsAppButton message={message} label="Chat on WhatsApp" variant="primary" />
    </div>
  );
}
