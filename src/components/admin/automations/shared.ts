import type { Rule } from "@/lib/automations";
import type { WaTemplate } from "@/lib/wa-templates";
import type { FlowStat } from "@/lib/notify-stats";
import type { VarDef } from "@/lib/notify-template-core";
import type { RefillConfig } from "@/lib/retention-refill";
import type { BadgeTone } from "@/components/admin/ui";

export type Flow = Rule;
export type Template = WaTemplate & { channel: "whatsapp" | "email" };

export interface Overview {
  status: {
    whatsappLive: boolean;
    whatsappProvider: "gateway" | "meta";
    dryRun: boolean;
    emailLive: boolean;
    simulation: boolean;
    cronSecret: boolean;
    worker: { lastRunAt?: string; lastResult?: any };
    siteUrl: string;
  };
  flows: Flow[];
  stats: Record<string, FlowStat>;
  templates: Template[];
  triggers: { key: string; label: string; hint: string }[];
  variables: VarDef[];
  mainVariables: string[];
  coupons: { code: string; label: string }[];
  packs: { productId: string; product: string; size: string }[];
  refillDefaults: RefillConfig;
}

export interface QueueRow {
  id: string;
  ruleId: string;
  ruleName: string;
  channel: "whatsapp" | "email";
  phone: string;
  customer: string;
  status: "pending" | "sent" | "simulated" | "failed" | "skipped" | "cancelled";
  reason?: string;
  dueAt: string;
  createdAt: string;
  sentAt?: string;
  attempts: number;
  manualSentAt?: string;
  subject?: string;
  text: string;
  waLink?: string;
}

export const API = "/api/admin/automations";

export const STATUS_LABEL: Record<QueueRow["status"], string> = {
  pending: "Scheduled",
  sent: "Sent",
  simulated: "Simulated",
  failed: "Failed",
  skipped: "Skipped",
  cancelled: "Cancelled",
};
export const STATUS_TONE: Record<QueueRow["status"], BadgeTone> = {
  pending: "blue",
  sent: "green",
  simulated: "honey",
  failed: "red",
  skipped: "grey",
  cancelled: "grey",
};

/** "Right away", "1 hour", "24 hours", "3 days"… */
export function delayText(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m === 0) return "Right away";
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"}`;
  if (m % 1440 === 0) {
    const d = m / 1440;
    return `${d} day${d === 1 ? "" : "s"}`;
  }
  if (m % 60 === 0) {
    const h = m / 60;
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  return `${m} minutes`;
}

export type DelayUnit = "minutes" | "hours" | "days";
export function splitDelay(minutes: number): { value: string; unit: DelayUnit } {
  const m = Math.max(0, Math.round(minutes));
  if (m > 0 && m % 1440 === 0) return { value: String(m / 1440), unit: "days" };
  if (m > 0 && m % 60 === 0) return { value: String(m / 60), unit: "hours" };
  return { value: String(m), unit: "minutes" };
}
export const delayMinutes = (value: string, unit: DelayUnit) => Math.max(0, Math.round(Number(value) || 0)) * (unit === "days" ? 1440 : unit === "hours" ? 60 : 1);

/** "abandoned_cart_24h" -> "Abandoned cart 24h" */
export function humanKey(key: string): string {
  const s = key.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const channelLabel = (c: "whatsapp" | "email") => (c === "email" ? "Email" : "WhatsApp");
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ta", label: "Tamil" },
];
export const languageLabel = (l: string) => LANGUAGES.find((x) => x.value === l)?.label || l.toUpperCase();
