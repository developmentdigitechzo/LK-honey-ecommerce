import { kvClaim, kvFind, kvGet, kvInsertIfAbsent, kvList, kvPatch, kvPut, newId } from "./kv-store";
import { listContacts, Contact, isMarketingConfirmed } from "./contacts";
import { getTemplate } from "./wa-templates";
import { isDigitechzo, publicSiteUrl } from "./whatsapp";
import { activeCoupon, cancelPending, commonVars, idempotencyKey, type QueueItem } from "./automations";

/**
 * One-time broadcasts to a segment of opted-in customers (WhatsApp) and/or all push subscribers.
 * Scheduling snapshots the audience into the automation queue, so the same guard rails apply:
 * consent, opt-out, quiet hours and the weekly marketing cap.
 */
export type SegmentType = "all" | "repeat" | "vip" | "at_risk" | "never_ordered" | "category";
export interface Segment { type: SegmentType; minSpend?: number; days?: number; category?: string }

export const SEGMENTS: { key: SegmentType; label: string; hint: string }[] = [
  { key: "all", label: "All WhatsApp subscribers", hint: "Everyone who opted in" },
  { key: "repeat", label: "Repeat buyers", hint: "2 or more orders" },
  { key: "vip", label: "Top customers", hint: "Spent at least ₹X in total" },
  { key: "at_risk", label: "At risk", hint: "No order in the last N days" },
  { key: "never_ordered", label: "Subscribed, never ordered", hint: "Joined via popup but no order yet" },
  { key: "category", label: "Bought from a category", hint: "e.g. everyone who bought honey" },
];

export interface Broadcast {
  id: string;
  name: string;
  channel: "whatsapp" | "push" | "both";
  templateKey?: string;
  language?: string;
  coupon?: string;
  segment: Segment;
  push?: { title: string; body: string; url?: string };
  extraVars?: Record<string, string>;
  source?: string; // e.g. "coupon:CODE" for automatic broadcasts
  scheduledAt: string;
  status: "draft" | "scheduling" | "scheduled" | "cancelled";
  audience?: number;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

const C = "wa_broadcasts";
const QUEUE = "wa_queue";
const SITE = () => publicSiteUrl();

export async function resolveSegment(seg: Segment): Promise<Contact[]> {
  // Marketing: only CONFIRMED opt-ins (a web form can be filled in with anyone's number)
  const contacts = (await listContacts()).filter((c) => isMarketingConfirmed(c));
  const now = Date.now();
  switch (seg.type) {
    case "repeat":
      return contacts.filter((c) => (c.orderCount || 0) >= 2);
    case "vip":
      return contacts.filter((c) => (c.totalSpent || 0) >= (seg.minSpend ?? 5000));
    case "at_risk": {
      const cutoff = now - (seg.days ?? 45) * 86_400_000;
      return contacts.filter((c) => c.lastOrderAt && new Date(c.lastOrderAt).getTime() < cutoff);
    }
    case "never_ordered":
      return contacts.filter((c) => !(c.orderCount || 0));
    case "category":
      return contacts.filter((c) => seg.category && (c.categories || []).includes(seg.category));
    default:
      return contacts;
  }
}

export async function listBroadcasts(): Promise<Broadcast[]> {
  return (await kvList<Broadcast>(C)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveBroadcast(input: Partial<Broadcast>, by: string): Promise<Broadcast> {
  const existing = input.id ? await kvGet<Broadcast>(C, input.id) : null;
  if (existing && existing.status !== "draft") throw new Error("Only drafts can be edited. Cancel it and create a new one.");
  const b: Broadcast = {
    channel: "whatsapp",
    segment: { type: "all" },
    status: "draft",
    createdAt: new Date().toISOString(),
    ...(existing || {}),
    ...input,
    id: existing?.id || newId("bc_"),
    name: (input.name ?? existing?.name ?? "").trim().slice(0, 80),
    scheduledAt: input.scheduledAt || existing?.scheduledAt || new Date().toISOString(),
    createdBy: existing?.createdBy || by,
    updatedAt: new Date().toISOString(),
  } as Broadcast;
  if (!b.name) throw new Error("Give the broadcast a name.");
  if (!["whatsapp", "push", "both"].includes(b.channel)) throw new Error("Choose WhatsApp, push or both.");
  if (!SEGMENTS.some((x) => x.key === b.segment?.type)) throw new Error("Choose who gets it.");
  if (Number.isNaN(new Date(b.scheduledAt).getTime())) throw new Error("Pick a valid send time.");
  b.scheduledAt = new Date(b.scheduledAt).toISOString();
  if (b.channel !== "whatsapp") {
    const title = String(b.push?.title || "").trim().slice(0, 60);
    const body = String(b.push?.body || "").trim().slice(0, 140);
    const url = String(b.push?.url || "/").trim();
    if (!title || !body) throw new Error("Add a notification title and message.");
    if (!/^(\/(?![\/\\])|https:\/\/)/.test(url)) throw new Error("Notification link must start with / (one slash) or https://");
    b.push = { title, body, url };
  }
  if (b.segment.type === "category" && !b.segment.category) throw new Error("Choose a category.");
  if (b.coupon) {
    b.coupon = String(b.coupon).trim().toUpperCase();
    if (!(await activeCoupon(b.coupon))) throw new Error(`Coupon ${b.coupon} is not an active coupon. Create or switch it on in Coupons first.`);
  }
  b.status = "draft";
  return kvPut(C, b);
}

/** Validates, snapshots the audience into the queue and marks the broadcast scheduled. */
export async function scheduleBroadcast(id: string): Promise<Broadcast> {
  const found = await kvGet<Broadcast>(C, id);
  if (!found) throw new Error("Broadcast not found.");
  // First one wins: a double click, a second admin or a retry cannot queue the audience twice
  const b = await kvClaim<Broadcast>(C, id, "draft", "scheduling");
  if (!b) throw new Error("This broadcast is already scheduled.");
  try {
    return await scheduleClaimed(b);
  } catch (e) {
    await kvPatch(C, id, { status: "draft" }); // nothing was half-sent: items have fixed ids, so scheduling again is safe
    throw e;
  }
}

async function scheduleClaimed(b: Broadcast): Promise<Broadcast> {
  const due = new Date(b.scheduledAt).getTime() < Date.now() ? new Date().toISOString() : b.scheduledAt;
  let audience = 0;

  if (b.channel !== "push") {
    if (!b.templateKey) throw new Error("Choose a WhatsApp template.");
    const tpl = await getTemplate(b.templateKey, b.language || "en");
    if (!tpl) throw new Error("Template not found.");
    if (tpl.category === "UTILITY") throw new Error("A broadcast is promotional, so it cannot use a message marked as an order update. Mark the message “Marketing” in Templates.");
    if (b.coupon && !(await activeCoupon(b.coupon))) throw new Error(`Coupon ${b.coupon} is no longer active.`);
    if (tpl.status !== "APPROVED" && process.env.WHATSAPP_DRY_RUN !== "true" && !isDigitechzo()) throw new Error("This template is not approved by Meta yet.");
    const people = await resolveSegment(b.segment);
    if (!people.length) throw new Error("No subscribed customers match this segment yet.");
    for (const c of people) {
      const item: QueueItem = {
        id: idempotencyKey(`bc_${b.id}`, c.phone, b.id, "whatsapp"),
        ruleId: `bc_${b.id}`,
        ruleName: `Broadcast: ${b.name}`,
        templateKey: tpl.key,
        language: tpl.language,
        phone: c.phone,
        vars: {
          ...commonVars(c),
          ...(b.coupon ? { coupon: b.coupon.toUpperCase(), coupon_code: b.coupon.toUpperCase() } : {}),
          ...Object.fromEntries(Object.entries(b.extraVars || {}).filter(([, v]) => String(v || "").trim())),
        },
        trigger: "broadcast",
        status: "pending",
        dueAt: due,
        createdAt: new Date().toISOString(),
        attempts: 0,
        reschedules: 0,
        channel: "whatsapp",
        broadcastId: b.id,
      };
      await kvInsertIfAbsent(QUEUE, item);
    }
    audience += people.length;
  }

  if (b.channel !== "whatsapp") {
    if (!b.push?.title || !b.push?.body) throw new Error("Add a push title and message.");
    const item: QueueItem = {
      id: idempotencyKey(`bc_${b.id}`, "push-subscribers", b.id, "push"),
      ruleId: `bc_${b.id}`,
      ruleName: `Push: ${b.name}`,
      templateKey: "push",
      language: "en",
      phone: "push-subscribers",
      vars: {},
      trigger: "broadcast",
      status: "pending",
      dueAt: due,
      createdAt: new Date().toISOString(),
      attempts: 0,
      reschedules: 0,
      channel: "push",
      broadcastId: b.id,
      push: b.push,
    };
    await kvInsertIfAbsent(QUEUE, item);
  }

  b.status = "scheduled";
  b.audience = audience;
  b.updatedAt = new Date().toISOString();
  return kvPut(C, b);
}

export async function cancelBroadcast(id: string): Promise<Broadcast> {
  const b = await kvGet<Broadcast>(C, id);
  if (!b) throw new Error("Broadcast not found.");
  b.status = "cancelled";
  b.updatedAt = new Date().toISOString();
  await kvPut(C, b);
  for (const q of await kvFind<QueueItem>(QUEUE, { eq: { status: "pending" } })) {
    if (q.broadcastId === id) await cancelPending(q.id, "Broadcast cancelled");
  }
  return b;
}

export async function broadcastStats(): Promise<Record<string, Record<string, number>>> {
  const out: Record<string, Record<string, number>> = {};
  for (const q of await kvList<QueueItem>(QUEUE)) {
    if (!q.broadcastId) continue;
    const s = (out[q.broadcastId] ||= { pending: 0, sent: 0, read: 0, skipped: 0, failed: 0, cancelled: 0, push: 0 });
    s[q.status === "sending" ? "pending" : q.status] = (s[q.status === "sending" ? "pending" : q.status] || 0) + 1;
    if (q.delivery === "read") s.read++;
    if (q.channel === "push" && q.pushResult) s.push += q.pushResult.sent;
  }
  return out;
}
