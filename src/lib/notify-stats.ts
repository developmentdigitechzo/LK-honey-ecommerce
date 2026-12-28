import { kvList } from "./kv-store";
import { getOrdersFromDb } from "./orders-store";
import { listRules, type QueueItem } from "./automations";
import type { Order } from "@/types";

/**
 * Results per flow. "Converted" = the same customer placed an order within 7 days AFTER the message was sent
 * (sent for real, or a simulated message the owner sent by hand), counted from real orders. It shows who ordered after a message, not proof the message caused it.
 */
export const CONVERSION_DAYS = 7;
const last10 = (p?: string) => String(p || "").replace(/\D/g, "").slice(-10);

export interface FlowStat {
  queued: number;
  sent: number;
  simulated: number;
  failed: number;
  skipped: number;
  cancelled: number;
  /** Customers who ordered within 7 days of a message from this flow. null for order updates (not about selling). */
  converted: number | null;
  /** Value of those orders. */
  revenue: number | null;
}

const blank = (): FlowStat => ({ queued: 0, sent: 0, simulated: 0, failed: 0, skipped: 0, cancelled: 0, converted: 0, revenue: 0 });

/** Pure: counts and conversions from the queue items and orders (testable without a store). */
export function computeFlowStats(queue: QueueItem[], orders: Order[], kinds: Record<string, string | undefined> = {}): Record<string, FlowStat> {
  const byPhone = new Map<string, Order[]>();
  for (const o of orders) {
    if (o.status === "Cancelled" || o.paymentStatus === "Failed") continue;
    const k = last10(o.customer?.phone);
    if (k) (byPhone.get(k) || byPhone.set(k, []).get(k)!).push(o);
  }
  const stats: Record<string, FlowStat> = {};
  const winners: Record<string, Map<string, number>> = {};
  for (const q of queue) {
    if (q.broadcastId) continue;
    const s = (stats[q.ruleId] ||= blank());
    if (q.status === "pending" || q.status === "sending") s.queued++;
    else if (q.status === "sent") s.sent++;
    else if (q.status === "simulated") s.simulated++;
    else if (q.status === "failed") s.failed++;
    else if (q.status === "skipped") s.skipped++;
    else if (q.status === "cancelled") s.cancelled++;
  }
  // Attribution: only messages that really reached the customer count (sent, or a simulated one the owner sent by
  // hand). A message that was only simulated cannot have caused an order. Each order is credited to ONE flow: the
  // latest qualifying message before it, so revenue is never counted twice across flows.
  const delivered = queue
    .filter((q) => !q.broadcastId && kinds[q.ruleId] !== "transactional" && q.sentAt && (q.status === "sent" || (q.status === "simulated" && q.manualSentAt)))
    .map((q) => ({ ruleId: q.ruleId, phone: last10(q.phone), at: new Date(q.status === "simulated" ? q.manualSentAt! : q.sentAt!).getTime(), refId: q.refId }));
  for (const [phone, list] of byPhone) {
    for (const o of list) {
      let best: (typeof delivered)[number] | null = null;
      for (const m of delivered) {
        if (m.phone !== phone || m.refId === o.id) continue; // the order the message is about is not a new sale
        if (o.createdAt > m.at && o.createdAt <= m.at + CONVERSION_DAYS * 86_400_000 && (!best || m.at > best.at)) best = m;
      }
      if (best) (winners[best.ruleId] ||= new Map()).set(o.id, Number(o.totalAmount) || 0);
    }
  }
  for (const [ruleId, s] of Object.entries(stats)) {
    if (kinds[ruleId] === "transactional") {
      s.converted = null;
      s.revenue = null;
      continue;
    }
    const w = winners[ruleId];
    s.converted = w ? w.size : 0;
    s.revenue = w ? Array.from(w.values()).reduce((a, b) => a + b, 0) : 0;
  }
  return stats;
}

export async function flowStats(): Promise<Record<string, FlowStat>> {
  const [queue, orders, rules] = await Promise.all([kvList<QueueItem>("wa_queue"), getOrdersFromDb().catch(() => [] as Order[]), listRules()]);
  const stats = computeFlowStats(queue, orders, Object.fromEntries(rules.map((r) => [r.id, r.kind])));
  for (const r of rules) stats[r.id] ||= { ...blank(), converted: r.kind === "transactional" ? null : 0, revenue: r.kind === "transactional" ? null : 0 };
  return stats;
}
