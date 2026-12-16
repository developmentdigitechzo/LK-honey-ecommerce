import crypto from "crypto";
import { kvClaim, kvDelete, kvFind, kvGet, kvInsertIfAbsent, kvList, kvPatch, kvPut, newId } from "./kv-store";
import { addMarketingSend, canMessage, getContact, isMarketingConfirmed, listContacts, saveContact, upsertContact, type Contact } from "./contacts";
import { resolveTemplate, type WaTemplate } from "./wa-templates";
import { isDigitechzo, normalizeIndianNumber, publicSiteUrl } from "./whatsapp";
import { emailAllowed, unsubscribeUrl } from "./notify-email-consent";
import { BRAND, whatsappLink } from "@/config/brand";
import { paceSend } from "./wa-throttle";
import { DEFAULT_REFILL, planRefill, sanitizeRefill, type RefillConfig } from "./retention-refill";
import {
  deliverEmail, deliverWhatsApp, emailLive, missingCoupon, renderTemplate, whatsappLive, type Channel, type Rendered,
} from "./notify-send";

/**
 * Repeat-purchase automation engine.
 *
 *   store event (order placed / packed / shipped / delivered, cart abandoned, signed up, viewed a product, back in stock)
 *     → emitEvent() puts one queue item per matching flow and channel, due after the flow's delay
 *     → runQueue() (every 5 min, from instrumentation.ts or /api/cron/whatsapp) sends what is due
 *
 * Guard rails applied at send time: consent + opt-out (STOP), "stop if the customer ordered again", quiet hours,
 * a per-flow frequency cap and a weekly cap for marketing messages, retries for temporary failures.
 *
 * Never twice: every queue item has a fixed id built from (flow, customer, reference, channel) and is created with
 * "insert if absent", so an event that fires twice makes ONE item. At send time an item is claimed with an atomic
 * status change (UPDATE ... WHERE status = 'pending' in Postgres), so two workers can never both send it.
 *
 * Simulation: while no WhatsApp / email keys exist, a due message gets the status "simulated" and keeps its full
 * rendered text, so the owner sees exactly what would go out and can send it by hand with the wa.me link.
 */
export type Trigger =
  | "order_placed"
  | "order_packed"
  | "order_shipped"
  | "order_delivered"
  | "cart_abandoned"
  | "payment_pending"
  | "back_in_stock"
  | "broadcast"
  | "customer_registered"
  | "product_viewed"
  | "price_drop";

export const TRIGGERS: { key: Trigger; label: string; hint: string }[] = [
  { key: "order_placed", label: "Order placed", hint: "Any new paid (or COD) order" },
  { key: "order_packed", label: "Order marked Packed", hint: "When you change the status in Admin → Orders" },
  { key: "order_shipped", label: "Order marked Shipped", hint: "When you change the status in Admin → Orders" },
  { key: "order_delivered", label: "Order marked Delivered", hint: "When you change the status in Admin → Orders" },
  { key: "cart_abandoned", label: "Checkout left without paying", hint: "Customer typed their phone at checkout but did not order" },
  { key: "payment_pending", label: "Payment not completed", hint: "Payment window opened but no payment arrived" },
  { key: "back_in_stock", label: "Product back in stock", hint: "Stock goes from 0 to above 0 for a product someone asked about" },
  { key: "customer_registered", label: "Signed up, not bought yet", hint: "New account (website or Google). Stops by itself once they order" },
  { key: "product_viewed", label: "Looked at a product", hint: "A signed-in customer who opted in viewed a product page" },
  { key: "price_drop", label: "Wishlist price drop", hint: "A product on their wishlist gets cheaper" },
];

export type RuleKind = "transactional" | "marketing";

export interface Rule {
  id: string;
  name: string;
  /** One plain sentence shown on the flow card. */
  description: string;
  trigger: Trigger;
  delayMinutes: number;
  /** WhatsApp template key; the email twin (if the flow uses email) has the same key. */
  templateKey: string;
  language: string;
  /** Coupon code chosen by the owner from the existing active coupons. Never created automatically. */
  coupon?: string;
  minCartValue?: number;
  stopIfOrderedSince: boolean;
  enabled: boolean;
  updatedAt: string;
  /** Where it goes. Default: WhatsApp only. */
  channels?: Channel[];
  /** Hold messages 21:00–09:00 IST until 09:30. Default: on for marketing flows, off for order updates. */
  quietHours?: boolean;
  /** Per-customer cap: at most `capMax` messages from this flow (per channel) in any `capDays` days. 0 = no cap. */
  capMax?: number;
  capDays?: number;
  /** Sign-up flows: skip anyone who has ever ordered. */
  onlyIfNeverOrdered?: boolean;
  kind?: RuleKind;
  /** Section on the Flows tab. */
  group?: string;
  /** Refill reminders only: how long each pack typically lasts. */
  refill?: RefillConfig;
}

export type QueueStatus = "pending" | "sending" | "sent" | "simulated" | "failed" | "skipped" | "cancelled";
export interface QueueItem {
  id: string;
  ruleId: string;
  ruleName: string;
  templateKey: string;
  language: string;
  phone: string;
  vars: Record<string, string>;
  refId?: string;
  trigger: Trigger;
  status: QueueStatus;
  reason?: string;
  dueAt: string;
  createdAt: string;
  sentAt?: string;
  attempts: number;
  reschedules: number;
  messageId?: string;
  delivery?: "sent" | "delivered" | "read" | "failed";
  dryRun?: boolean;
  claimedAt?: string;
  channel?: "whatsapp" | "email" | "push";
  broadcastId?: string;
  push?: { title: string; body: string; url?: string };
  pushResult?: { sent: number; removed: number };
  /** The exact message (set when it was sent or simulated). */
  rendered?: Rendered;
  /** A real send was started: if the worker dies now, we do not know whether it went out, so it is never auto-resent. */
  sendingReal?: boolean;
  /** The owner sent a simulated message by hand (wa.me). */
  manualSentAt?: string;
  /**
   * Email channel: the address captured SERVER-SIDE when the event was queued (from the order or the signed-in
   * session). Never read from the contact record at send time, which a stranger could have edited.
   */
  email?: string;
  /** The customer ticked the email consent box (back-in-stock requests). */
  emailConsent?: boolean;
}

/** Who a queue item is for: the phone, or the email address for email-only people (back-in-stock by email). */
export const identityOf = (q: Pick<QueueItem, "phone" | "email">) => q.phone || (q.email ? `e:${q.email.toLowerCase()}` : "");

const RULES = "wa_rules";
const QUEUE = "wa_queue";
const META = "wa_meta";
const DAY = 1440;

const SITE = publicSiteUrl;
const iso = (d = new Date()) => d.toISOString();
const istDay = (ms = Date.now()) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

type DefaultRule = Omit<Rule, "updatedAt">;
const R = (r: Omit<DefaultRule, "language"> & { language?: string }): DefaultRule => ({ language: "en", channels: ["whatsapp"], ...r });

// No coupon codes are attached by default: the client has not created any offers yet.
export const DEFAULT_RULES: DefaultRule[] = [
  R({ id: "r_order_confirmation", group: "Order updates", kind: "transactional", name: "Order confirmation", description: "Thanks the customer straight after they order, with the order number, total and a tracking link.", trigger: "order_placed", delayMinutes: 0, templateKey: "order_confirmation", stopIfOrderedSince: false, enabled: true, capMax: 0, capDays: 1, quietHours: false }),
  R({ id: "r_order_packed", group: "Order updates", kind: "transactional", name: "Order packed", description: "Tells the customer their order is packed and about to ship.", trigger: "order_packed", delayMinutes: 0, templateKey: "order_packed", stopIfOrderedSince: false, enabled: true, capMax: 0, capDays: 1, quietHours: false }),
  R({ id: "r_order_shipped", group: "Order updates", kind: "transactional", name: "Order shipped", description: "Sends the courier and tracking number as soon as you mark the order Shipped.", trigger: "order_shipped", delayMinutes: 0, templateKey: "order_shipped", stopIfOrderedSince: false, enabled: true, capMax: 0, capDays: 1, quietHours: false }),
  R({ id: "r_order_delivered", group: "Order updates", kind: "transactional", name: "Order delivered", description: "Confirms delivery and offers help if anything is not right.", trigger: "order_delivered", delayMinutes: 0, templateKey: "order_delivered", stopIfOrderedSince: false, enabled: true, capMax: 0, capDays: 1, quietHours: false }),

  R({ id: "r_cart_1h", group: "Win back lost sales", kind: "marketing", name: "Abandoned cart: 1 hour", description: "A gentle reminder one hour after someone leaves checkout without ordering.", trigger: "cart_abandoned", delayMinutes: 60, templateKey: "abandoned_cart", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 2 }),
  R({ id: "r_cart_24h", group: "Win back lost sales", kind: "marketing", name: "Abandoned cart: 24 hours", description: "A second reminder a day later. You can add one of your own active coupons.", trigger: "cart_abandoned", delayMinutes: DAY, templateKey: "abandoned_cart_24h", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 3 }),
  R({ id: "r_payment_recovery", group: "Win back lost sales", kind: "transactional", name: "Payment drop-off recovery", description: "A retry link when someone opened the payment but it never completed.", trigger: "payment_pending", delayMinutes: 5, templateKey: "payment_recovery", stopIfOrderedSince: true, enabled: true, capMax: 1, capDays: 1, quietHours: false }),

  R({ id: "r_signup_1d", group: "New sign-ups", kind: "marketing", name: "Signed up, no order: day 1", description: "A friendly nudge one day after sign-up to people who have not ordered yet.", trigger: "customer_registered", delayMinutes: DAY, templateKey: "signup_nudge_1d", stopIfOrderedSince: true, onlyIfNeverOrdered: true, enabled: false, capMax: 1, capDays: 30 }),
  R({ id: "r_signup_5d", group: "New sign-ups", kind: "marketing", name: "Signed up, no order: day 5", description: "One more hello five days after sign-up, only if they still have not ordered.", trigger: "customer_registered", delayMinutes: 5 * DAY, templateKey: "signup_nudge_5d", stopIfOrderedSince: true, onlyIfNeverOrdered: true, enabled: false, capMax: 1, capDays: 30 }),
  R({ id: "r_welcome_1", group: "New sign-ups", kind: "marketing", name: "Welcome message", description: "An instant welcome after sign-up (off by default).", trigger: "customer_registered", delayMinutes: 0, templateKey: "welcome_new", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 365 }),
  R({ id: "r_browse_1d", group: "New sign-ups", kind: "marketing", name: "Looked but did not buy", description: "One day after a signed-in customer who opted in viewed a product and did not order.", trigger: "product_viewed", delayMinutes: DAY, templateKey: "browse_followup", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 7 }),

  R({ id: "r_refill", group: "Repeat customers", kind: "marketing", name: "Refill reminder", description: "Reminds the customer to reorder after the pack has typically lasted, with a one-tap reorder link.", trigger: "order_delivered", delayMinutes: 30 * DAY, templateKey: "refill_reminder", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 14, refill: DEFAULT_REFILL }),
  R({ id: "r_review_request", group: "Repeat customers", kind: "marketing", name: "Review request", description: "Asks for a short review a few days after delivery.", trigger: "order_delivered", delayMinutes: 3 * DAY, templateKey: "review_request", stopIfOrderedSince: false, enabled: false, capMax: 1, capDays: 14 }),
  R({ id: "r_winback", group: "Repeat customers", kind: "marketing", name: "Win-back", description: "A friendly note when a customer has not ordered for a while.", trigger: "order_placed", delayMinutes: 60 * DAY, templateKey: "winback_offer", stopIfOrderedSince: true, enabled: false, capMax: 1, capDays: 30 }),

  R({ id: "r_back_in_stock", group: "Stock and price alerts", kind: "marketing", name: "Back in stock", description: "Tells customers who tapped “Notify me” that the product is available again.", trigger: "back_in_stock", delayMinutes: 0, templateKey: "back_in_stock", stopIfOrderedSince: false, enabled: false, capMax: 1, capDays: 1 }),
  R({ id: "r_price_drop", group: "Stock and price alerts", kind: "marketing", name: "Wishlist price drop", description: "Tells customers when something on their wishlist gets cheaper (off by default).", trigger: "price_drop", delayMinutes: 30, templateKey: "price_drop", stopIfOrderedSince: false, enabled: false, capMax: 1, capDays: 1 }),
];

const DEFAULTS_BY_ID = Object.fromEntries(DEFAULT_RULES.map((r) => [r.id, r]));

/** Fills fields that older saved rules do not have yet from the built-in default of the same id. */
export function normalizeRule(r: Rule): Rule {
  const def = DEFAULTS_BY_ID[r.id] as Partial<Rule> | undefined;
  const out: Rule = { ...r };
  for (const k of ["channels", "kind", "group", "capMax", "capDays", "quietHours", "onlyIfNeverOrdered", "refill"] as const) {
    if ((out as any)[k] === undefined && def && (def as any)[k] !== undefined) (out as any)[k] = (def as any)[k];
  }
  if (!out.channels?.length) out.channels = ["whatsapp"];
  if (!out.kind) out.kind = "marketing";
  if (!out.group) out.group = "Your own flows";
  return out;
}

export const ruleChannels = (r: Pick<Rule, "channels">): Channel[] => (r.channels?.length ? r.channels : ["whatsapp"]);

/* ---------------- Rules ---------------- */
export async function listRules(): Promise<Rule[]> {
  const all = await kvList<Rule>(RULES);
  const meta = (await kvGet<any>(META, "seeded_rules")) || { id: "seeded_rules", ids: [] as string[] };
  // Seed default automations once each (also adds new defaults after an upgrade; deleted ones stay deleted)
  const missing = DEFAULT_RULES.filter((d) => !meta.ids.includes(d.id) && !all.some((r) => r.id === d.id));
  if (missing.length || meta.ids.length < DEFAULT_RULES.length) {
    for (const d of missing) {
      const r = { ...d, updatedAt: iso() } as Rule;
      if (await kvInsertIfAbsent(RULES, r)) all.push(r); // two first visits at once cannot overwrite each other
    }
    if (missing.length || meta.ids.length < DEFAULT_RULES.length) await kvPut(META, { ...meta, ids: DEFAULT_RULES.map((d) => d.id) });
  }
  const order = DEFAULT_RULES.map((r) => r.id);
  return all.map(normalizeRule).sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
}

/** An active, started, not-expired coupon with this code (the owner's own coupon, never created here). */
export async function activeCoupon(code: string) {
  const { getCouponByCode } = await import("./coupons-store");
  const c = await getCouponByCode(code);
  if (!c || c.status !== "Active") return null;
  if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return null;
  if (c.startsAt && new Date(c.startsAt).getTime() > Date.now()) return null;
  if (c.usageLimit && (c.usedCount || 0) >= c.usageLimit) return null;
  return c;
}

const intIn = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

const TEMPLATE_KEY = /^[a-z0-9_]{1,60}$/;
const LANGS = ["en", "ta"];

export async function saveRule(rawInput: Partial<Rule> & { id?: string }): Promise<Rule> {
  // A field the caller did not send must keep its stored value (an explicit `undefined` must not wipe it)
  const input = Object.fromEntries(Object.entries(rawInput).filter(([, v]) => v !== undefined)) as Partial<Rule> & { id?: string };
  if (input.channels !== undefined && !Array.isArray(input.channels)) throw new Error("Choose WhatsApp, email or both.");
  if (input.templateKey !== undefined && !TEMPLATE_KEY.test(String(input.templateKey))) throw new Error("Choose a message from the list.");
  if (input.language !== undefined && !LANGS.includes(String(input.language))) throw new Error("Choose English or Tamil.");
  if (input.name !== undefined && !String(input.name).trim()) throw new Error("Give the automation a name.");
  let stored = input.id ? await kvGet<Rule>(RULES, input.id) : null;
  if (!stored && input.id && DEFAULTS_BY_ID[input.id]) {
    await listRules(); // first use: the built-in flows are created on demand
    stored = await kvGet<Rule>(RULES, input.id);
  }
  const existing = stored ? normalizeRule(stored) : null;
  if (!input.name?.trim() && !existing) throw new Error("Give the automation a name.");
  if (input.trigger && !TRIGGERS.some((t) => t.key === input.trigger)) throw new Error("Choose a trigger.");
  const merged: Rule = {
    ...(existing || ({ id: newId("r_"), enabled: false, stopIfOrderedSince: true, language: "en", description: "", kind: "marketing" } as any)),
    ...input,
  } as Rule;

  merged.name = String(merged.name || "").trim().slice(0, 80);
  merged.description = String(merged.description || "").trim().slice(0, 240);
  merged.delayMinutes = intIn(input.delayMinutes ?? existing?.delayMinutes ?? 0, 0, 365 * DAY, 0);
  merged.language = String(merged.language || "en").slice(0, 8);
  merged.enabled = !!merged.enabled;
  merged.stopIfOrderedSince = !!merged.stopIfOrderedSince;
  merged.onlyIfNeverOrdered = !!merged.onlyIfNeverOrdered;

  const ch = (input.channels ?? existing?.channels ?? ["whatsapp"]) as string[];
  merged.channels = Array.from(new Set(ch.filter((c): c is Channel => c === "whatsapp" || c === "email")));
  if (!merged.channels.length) throw new Error("Choose WhatsApp, email or both.");

  if (input.quietHours !== undefined) merged.quietHours = !!input.quietHours;
  const promo = (merged.kind || "marketing") !== "transactional";
  // Promotional flows always keep quiet hours and at least a 1-per-period cap: these are not owner settings
  if (promo) merged.quietHours = true;
  merged.capMax = intIn(input.capMax ?? existing?.capMax ?? (promo ? 1 : 0), promo ? 1 : 0, 50, promo ? 1 : 0);
  merged.capDays = intIn(input.capDays ?? existing?.capDays ?? 1, 1, 365, 1);
  if (input.minCartValue !== undefined) merged.minCartValue = Math.max(0, Number(input.minCartValue) || 0) || undefined;

  // coupon: only one the owner already created and that is usable now (never creates a discount)
  const couponIn = input.coupon !== undefined ? String(input.coupon || "").trim().toUpperCase() : existing?.coupon || "";
  if (couponIn) {
    if (couponIn !== existing?.coupon && !(await activeCoupon(couponIn))) {
      throw new Error(`Coupon ${couponIn} is not an active coupon. Create or switch it on in Coupons first.`);
    }
    merged.coupon = couponIn;
  } else {
    merged.coupon = undefined;
  }

  if (merged.trigger === "order_delivered" && (input.refill !== undefined || merged.refill)) {
    merged.refill = sanitizeRefill(input.refill ?? merged.refill ?? DEFAULT_REFILL);
  }

  if (!merged.templateKey) throw new Error("Choose a message template.");
  if (merged.enabled || input.templateKey !== undefined || input.channels !== undefined) {
    for (const c of merged.channels) {
      const t = await resolveTemplate(merged.templateKey, merged.language, c);
      if (t && promo && t.category === "UTILITY") throw new Error(`“${merged.name}” is promotional, so it cannot use a message marked as an order update. Mark the message “Marketing” in Templates first.`);
      if (!t) throw new Error(c === "email" ? "There is no email version of this message yet. Write it in Templates, or turn email off for this flow." : `Template “${merged.templateKey}” was not found.`);
    }
  }
  merged.updatedAt = iso();
  return kvPut(RULES, merged);
}

export async function deleteRule(id: string): Promise<boolean> {
  return kvDelete(RULES, id);
}

/* ---------------- Events ---------------- */
export interface EventContext {
  phone: string;
  name?: string;
  email?: string;
  refId?: string; // order id / cart id / product id
  amount?: number;
  product?: string;
  productSlug?: string;
  itemCount?: number;
  cartValue?: number;
  categories?: string[];
  price?: number;
  oldPrice?: number;
  /** When the event really happened (ISO). Delivery date for refill timing; default: now. */
  at?: string;
  /** Order lines (filled in from the order when the event is about an order). */
  items?: { id?: string; name?: string; weight?: string; quantity?: number }[];
  trackingId?: string;
  courier?: string;
  /** Only these channels (the customer asked to be told by email or WhatsApp specifically). Default: the flow's channels. */
  only?: Channel[];
  /** The customer ticked the email consent box for this request. */
  emailConsent?: boolean;
}

/**
 * Every template variable with a safe, non-empty default (Meta refuses empty parameters).
 * Used by automations AND broadcasts, so any template works in either.
 */
export function commonVars(contact?: Partial<Contact> | null): Record<string, string> {
  const site = SITE();
  return {
    name: (contact?.name || "").trim().split(/\s+/)[0] || "there",
    order_id: "your order",
    amount: "your order",
    total: "your order",
    product: "your order",
    size: "your pack",
    item_count: "1",
    coupon: "-",
    coupon_code: "-",
    tracking_link: `${site}/track-order`,
    tracking_id: "not available yet",
    courier: "our courier partner",
    reorder_link: `${site}/shop`,
    cart_link: `${site}/cart`,
    shop_link: `${site}/shop`,
    product_link: `${site}/shop`,
    account_link: `${site}/account`,
    whatsapp_link: whatsappLink("Hi, I have a question"),
    price: "a lower price",
    old_price: "before",
    store_name: BRAND.name,
    store_phone: BRAND.contact.phoneDisplay,
  };
}

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function varsFor(ctx: EventContext, rule: Rule, contact?: Contact | null, focus?: { name?: string; weight?: string }): Record<string, string> {
  const site = SITE();
  const base = commonVars(contact || { name: ctx.name });
  const set = (k: string, v: string | undefined | null) => {
    if (v != null && String(v).trim()) base[k] = String(v);
  };
  set("name", (ctx.name || contact?.name || "").trim().split(/\s+/)[0]);
  set("order_id", ctx.refId && /^LK-/i.test(ctx.refId) ? ctx.refId : ctx.refId);
  if (ctx.amount != null) {
    set("amount", rupees(ctx.amount));
    set("total", rupees(ctx.amount));
  } else if (ctx.cartValue) {
    set("total", rupees(ctx.cartValue));
    set("amount", rupees(ctx.cartValue));
  }
  const first = ctx.items?.[0];
  set("product", focus?.name || ctx.product || first?.name);
  set("size", focus?.weight || first?.weight);
  set("item_count", ctx.itemCount ? String(ctx.itemCount) : "");
  set("coupon", rule.coupon);
  set("coupon_code", rule.coupon);
  if (ctx.productSlug) base.product_link = `${site}/product/${ctx.productSlug}`;
  if (ctx.refId && /^LK-/i.test(ctx.refId)) {
    base.tracking_link = `${site}/track-order?order=${encodeURIComponent(ctx.refId)}`;
    base.reorder_link = `${site}/cart?reorder=${encodeURIComponent(ctx.refId)}`;
  }
  set("tracking_id", ctx.trackingId);
  set("courier", ctx.courier);
  set("price", ctx.price != null ? rupees(ctx.price) : "");
  set("old_price", ctx.oldPrice != null ? rupees(ctx.oldPrice) : "");
  return base;
}

/** Fixed id for (flow, customer, reference, channel): the same event can never make two queue items. */
export function idempotencyKey(ruleId: string, phone: string, ref: string, channel: string): string {
  return "q_" + crypto.createHash("sha256").update([ruleId, phone, ref, channel].join("|")).digest("hex").slice(0, 40);
}

/** Order events carry the order id; the order itself supplies items, total and tracking details. */
async function enrichFromOrder(trigger: Trigger, ctx: EventContext): Promise<EventContext> {
  if (!trigger.startsWith("order_") || !ctx.refId) return ctx;
  try {
    const { getOrderByIdFromDb } = await import("./orders-store");
    const o = await getOrderByIdFromDb(ctx.refId);
    if (!o) return ctx;
    const out: EventContext = { ...ctx };
    if (o.customer?.email) out.email = o.customer.email; // the order's own address, captured when it was placed
    out.items = ctx.items || (o.items || []).map((i) => ({ id: i.id, name: i.name, weight: i.weight, quantity: i.quantity }));
    if (out.amount == null) out.amount = o.totalAmount;
    if (!out.product) out.product = o.items?.[0]?.name;
    if (!out.itemCount) out.itemCount = (o.items || []).reduce((n, i) => n + (i.quantity || 1), 0);
    if (!out.trackingId && o.trackingId) out.trackingId = o.trackingId;
    if (!out.courier && o.trackingCourier) out.courier = o.trackingCourier;
    if (!out.productSlug && o.items?.[0]?.id) {
      const { getProductsFromDb } = await import("./products-store");
      const key = o.items[0].id;
      const p = (await getProductsFromDb()).find((x) => x.id === key || x.slug === key);
      if (p) out.productSlug = p.slug;
    }
    return out;
  } catch {
    return ctx;
  }
}

interface MakeArgs {
  rule: Rule;
  contact: Pick<Contact, "phone" | "name" | "email">;
  ctx: EventContext;
  trigger: Trigger;
  ref: string;
  baseMs: number;
}

/** One queue item per channel the flow uses. */
function makeItems({ rule, contact, ctx, trigger, ref, baseMs }: MakeArgs): QueueItem[] {
  let delayMs = rule.delayMinutes * 60_000;
  let focus: { name?: string; weight?: string } | undefined;
  if (rule.refill && trigger === "order_delivered") {
    const plan = planRefill(ctx.items, rule.refill, new Date(baseMs));
    if (plan) {
      delayMs = plan.dueAt.getTime() - baseMs;
      focus = { name: plan.item.name, weight: plan.item.weight };
    } else {
      delayMs = (rule.refill.defaultDays || DEFAULT_REFILL.defaultDays) * DAY * 60_000; // order lines unknown: use the default
    }
  }
  const out: QueueItem[] = [];
  const wanted = ruleChannels(rule);
  const channels = ctx.only?.length ? ctx.only : wanted;
  for (const channel of channels) {
    if (channel === "email" && !ctx.email) continue; // only an address captured server-side with the event counts
    if (channel === "whatsapp" && !contact.phone) continue;
    const who = contact.phone || `e:${String(ctx.email).toLowerCase()}`;
    out.push({
      id: idempotencyKey(rule.id, who, ref, channel),
      ruleId: rule.id,
      ruleName: rule.name,
      templateKey: rule.templateKey,
      language: rule.language || "en",
      phone: contact.phone,
      ...(channel === "email" ? { email: String(ctx.email).trim().toLowerCase(), emailConsent: ctx.emailConsent === true } : {}),
      vars: varsFor(ctx, rule, contact as Contact, focus),
      refId: ref,
      trigger,
      channel,
      status: "pending",
      dueAt: iso(new Date(baseMs + delayMs)),
      createdAt: iso(),
      attempts: 0,
      reschedules: 0,
    });
  }
  return out;
}

/**
 * Cancels a message that is still waiting. One atomic step (pending → cancelled), so a message a worker has just
 * started sending is never "cancelled" on paper while it still goes out.
 */
export async function cancelPending(id: string, reason: string): Promise<QueueItem | null> {
  const claimed = await kvClaim<QueueItem>(QUEUE, id, "pending", "cancelled");
  if (!claimed) return null;
  return kvPatch<QueueItem>(QUEUE, id, { reason });
}

/** Records a store event and schedules every matching automation. Safe to call from request handlers (never throws). */
export async function emitEvent(trigger: Trigger, rawCtx: EventContext): Promise<number> {
  try {
    const ctx = await enrichFromOrder(trigger, rawCtx);
    const emailOnly = !ctx.phone && !!ctx.email;
    // fill-only: a name/email typed into a public form never replaces what is already stored for that number
    const contact = emailOnly ? null : await upsertContact({ phone: ctx.phone, name: ctx.name, email: ctx.email });
    if (!contact && !emailOnly) return 0;
    const phone = contact?.phone || "";
    const person: Pick<Contact, "phone" | "name" | "email"> = contact || { phone: "", name: ctx.name, email: ctx.email };
    const queue = phone ? await kvFind<QueueItem>(QUEUE, { eq: { phone } }) : [];
    const baseMs = ctx.at && !Number.isNaN(new Date(ctx.at).getTime()) ? new Date(ctx.at).getTime() : Date.now();

    if (trigger === "order_placed" && contact) {
      // Count an order once even if the event is delivered twice
      const first = !ctx.refId || (await kvInsertIfAbsent("wa_order_seen", { id: String(ctx.refId).slice(0, 100), at: iso() }));
      if (first) {
        contact.lastOrderAt = iso();
        contact.orderCount = (contact.orderCount || 0) + 1;
        contact.totalSpent = (contact.totalSpent || 0) + (ctx.amount || 0);
        if (ctx.categories?.length) contact.categories = Array.from(new Set([...(contact.categories || []), ...ctx.categories])).slice(0, 20);
        await saveContact(contact);
      }
      // A real order cancels any pending abandoned-cart, payment and browse reminders
      for (const q of queue.filter((q) => ["cart_abandoned", "payment_pending", "product_viewed"].includes(q.trigger) && q.status === "pending")) {
        await cancelPending(q.id, "Customer completed an order");
      }
    }
    if (trigger === "customer_registered" && queue.some((q) => q.phone === phone && q.trigger === "customer_registered")) return 0; // welcome series once per person
    if (trigger === "product_viewed" && !isMarketingConfirmed(contact)) return 0; // only known contacts who opted in
    if (trigger === "cart_abandoned") {
      // Only the latest cart counts
      for (const q of queue.filter((q) => q.trigger === "cart_abandoned" && q.status === "pending")) {
        await cancelPending(q.id, "Replaced by a newer cart");
      }
    }
    if (trigger === "payment_pending") {
      // Only the latest payment attempt is chased
      for (const q of queue.filter((q) => q.trigger === "payment_pending" && q.status === "pending")) {
        await cancelPending(q.id, "Replaced by a newer payment attempt");
      }
    }

    const ref = ctx.refId || `${trigger}-${istDay(baseMs)}`;
    const rules = (await listRules()).filter((r) => r.enabled && r.trigger === trigger);
    let n = 0;
    for (const r of rules) {
      if (r.minCartValue && (ctx.cartValue ?? ctx.amount ?? 0) < r.minCartValue) continue;
      if (ctx.refId && trigger !== "cart_abandoned" && queue.some((q) => q.ruleId === r.id && q.refId === ctx.refId && q.phone === phone && q.channel === undefined)) continue; // older items without a channel
      for (const item of makeItems({ rule: r, contact: person, ctx, trigger, ref, baseMs })) {
        if (await kvInsertIfAbsent(QUEUE, item)) n++;
      }
    }
    return n;
  } catch (e: any) {
    console.error("emitEvent failed:", trigger, e?.message);
    return 0;
  }
}

/**
 * Same as emitEvent, but for many customers at once (new arrival, price drop, low stock…).
 * Reads the rules and the queue once, so 2,000 customers take seconds, not minutes. The fixed item id stops the
 * same customer getting the same kind of alert twice for one `dedupeRef`.
 */
export async function fanoutEvent(
  trigger: Trigger,
  phones: string[],
  ctx: Omit<EventContext, "phone">,
  dedupeRef: string
): Promise<number> {
  try {
    const rules = (await listRules()).filter((r) => r.enabled && r.trigger === trigger);
    if (!rules.length || !phones.length) return 0;
    const wanted = new Set(phones);
    const contacts = (await listContacts()).filter((c) => wanted.has(c.phone));
    let n = 0;
    for (const c of contacts) {
      if (!isMarketingConfirmed(c)) continue; // marketing alerts only for people who CONFIRMED they said yes
      for (const r of rules) {
        const full: EventContext = { ...ctx, phone: c.phone, name: c.name };
        for (const item of makeItems({ rule: r, contact: c, ctx: full, trigger, ref: dedupeRef, baseMs: Date.now() })) {
          if (await kvInsertIfAbsent(QUEUE, item)) n++;
        }
      }
    }
    return n;
  } catch (e: any) {
    console.error("fanoutEvent failed:", trigger, e?.message);
    return 0;
  }
}

/* ---------------- Worker ---------------- */
const MARKETING_CAP = () => Math.max(1, Number(process.env.WA_MARKETING_WEEKLY_CAP || 2));

/** Next 09:30 IST if `d` falls in quiet hours (21:00–09:00 IST), else null. */
export function quietHoursResume(d: Date): Date | null {
  const istMs = d.getTime() + 330 * 60_000;
  const ist = new Date(istMs);
  const h = ist.getUTCHours();
  if (h >= 9 && h < 21) return null;
  const resume = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 9, 30));
  if (h >= 21) resume.setUTCDate(resume.getUTCDate() + 1);
  return new Date(resume.getTime() - 330 * 60_000);
}

export interface RunResult { processed: number; sent: number; simulated: number; skipped: number; failed: number; deferred: number }
export interface RunOptions {
  limit?: number;
  /** Only these queue items (admin "Send now"). */
  ids?: string[];
  /** Admin pressed Send now: ignore quiet hours and frequency caps (consent and opt-out still apply). */
  force?: boolean;
  /** Stop taking new items after this time (ms since epoch): keeps a cron call inside the host's time limit. */
  deadline?: number;
}

const DEFAULT_BATCH = () => Math.max(20, Number(process.env.WA_BATCH || 150));

/**
 * Sends everything that is due, one batch (default 150). Safe to run from several places at once: each item is
 * claimed atomically, so a message is processed by exactly one worker.
 *
 * What is "promotional" is decided by the FLOW (its kind) and by broadcasts, never by the editable template label.
 * Promotional messages ALWAYS get: a confirmed opt-in, quiet hours, a per-flow cap and the weekly cap. "Send now"
 * from the admin may skip only the per-flow cap.
 */
export async function runQueue(arg?: number | RunOptions): Promise<RunResult> {
  const opts: RunOptions = typeof arg === "number" ? { limit: arg } : arg || {};
  const limit = opts.limit ?? DEFAULT_BATCH();
  const out: RunResult = { processed: 0, sent: 0, simulated: 0, skipped: 0, failed: 0, deferred: 0 };
  const now = Date.now();

  let due: QueueItem[];
  if (opts.ids) {
    due = [];
    for (const id of opts.ids) {
      const q = await kvGet<QueueItem>(QUEUE, id);
      if (q && q.status === "pending") due.push(q);
    }
  } else {
    due = await kvFind<QueueItem>(QUEUE, { eq: { status: "pending" }, lte: { field: "dueAt", value: new Date(now).toISOString() }, limit });
  }
  due = due.sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, limit);
  const rules = Object.fromEntries((await listRules()).map((r) => [r.id, r]));

  // Recent sends per customer, loaded when first needed (frequency cap, weekly cap); updated as this batch sends
  type Sent = { ruleId: string; channel: string; at: number };
  const sendLogs = new Map<string, Sent[]>();
  const logOf = async (q: QueueItem): Promise<Sent[]> => {
    const id = identityOf(q);
    if (!sendLogs.has(id)) {
      const rows = q.phone ? await kvFind<QueueItem>(QUEUE, { eq: { phone: q.phone } }) : q.email ? await kvFind<QueueItem>(QUEUE, { eq: { email: q.email } }) : [];
      sendLogs.set(id, rows.filter((x) => (x.status === "sent" || x.status === "simulated") && x.sentAt).map((x) => ({ ruleId: x.ruleId, channel: x.channel || "whatsapp", at: new Date(x.sentAt!).getTime() })));
    }
    return sendLogs.get(id)!;
  };
  const tplCache = new Map<string, WaTemplate | null>();
  const getTpl = async (key: string, lang: string, channel: Channel) => {
    const k = `${key}|${lang}|${channel}`;
    if (!tplCache.has(k)) tplCache.set(k, await resolveTemplate(key, lang, channel));
    return tplCache.get(k) || null;
  };
  const waLive = whatsappLive();
  let mailLive: boolean | null = null;

  for (const d of due) {
    if (opts.deadline && Date.now() > opts.deadline) break; // the rest stay pending for the next call
    const q = await kvClaim<QueueItem>(QUEUE, d.id, "pending", "sending");
    if (!q) continue; // another worker has it
    q.claimedAt = iso();
    await kvPatch(QUEUE, q.id, { claimedAt: q.claimedAt });
    out.processed++;
    const finish = async (status: QueueStatus, reason?: string, extra: Partial<QueueItem> = {}) => {
      await kvPut(QUEUE, { ...q, ...extra, sendingReal: undefined, status, reason });
      if (status === "sent") out.sent++;
      else if (status === "simulated") out.simulated++;
      else if (status === "failed") out.failed++;
      else if (status === "pending") out.deferred++;
      else out.skipped++;
    };
    /** Quiet hours: promotional messages wait for 09:30 IST. Always applies to promotional messages. */
    const waitForMorning = async () => {
      const resume = quietHoursResume(new Date());
      if (!resume) return false;
      await finish("pending", "Waiting for 9:30 AM (quiet hours)", { dueAt: resume.toISOString() });
      return true;
    };

    // Broadcasts (one-time sends from Admin → Broadcasts)
    if (q.broadcastId) {
      const bc = await kvGet<any>("wa_broadcasts", q.broadcastId);
      if (!bc || bc.status === "cancelled") { await finish("cancelled", "Broadcast cancelled"); continue; }
      if (q.channel === "push") {
        if (await waitForMorning()) continue; // promotional push is held overnight too
        const { sendPushToAll } = await import("./push");
        const r = await sendPushToAll(q.push || { title: bc.name, body: "" });
        await finish(r.error ? "failed" : "sent", r.error, { sentAt: iso(), pushResult: { sent: r.sent, removed: r.removed } });
        continue;
      }
    }
    const rule = q.broadcastId ? ({ id: q.ruleId, enabled: true, stopIfOrderedSince: false, kind: "marketing" } as Rule) : rules[q.ruleId];
    if (!rule || !rule.enabled) { await finish("cancelled", "Automation is turned off"); continue; }
    const channel: Channel = q.channel === "email" ? "email" : "whatsapp";

    const contact = q.phone ? await getContact(q.phone) : null;
    if (rule.stopIfOrderedSince && contact?.lastOrderAt && contact.lastOrderAt > q.createdAt) {
      await finish("cancelled", "Customer ordered again"); continue;
    }
    if (rule.onlyIfNeverOrdered && (contact?.orderCount || 0) > 0) {
      await finish("cancelled", "Customer has already ordered"); continue;
    }

    const tpl = await getTpl(q.templateKey, q.language, channel);
    if (!tpl) { await finish("skipped", `Template “${q.templateKey}” not found${channel === "email" ? " (email)" : ""}`); continue; }

    // Promotional = decided by the flow / broadcast. The template's own label can only make a message MORE restricted.
    const marketing = !!q.broadcastId || (rule.kind || "marketing") !== "transactional" || tpl.category === "MARKETING";

    // Consent, per channel. WhatsApp: opt-in and no STOP. Email: its own opt-in / unsubscribe for promotional mail.
    let toEmail = "";
    if (channel === "whatsapp") {
      const allowed = canMessage(contact);
      if (!allowed.ok) { await finish("skipped", allowed.reason); continue; }
      if (marketing && !isMarketingConfirmed(contact)) {
        await finish("skipped", "Marketing needs a confirmed WhatsApp opt-in (reply, admin, or a paid order)");
        continue;
      }
    } else {
      toEmail = q.email || (marketing ? "" : contact?.email || "");
      const allowed = await emailAllowed({ to: toEmail, marketing, contact, consent: q.emailConsent });
      if (!allowed.ok) { await finish("skipped", allowed.reason); continue; }
    }

    // "Notify me" and the wishlist can both ask about the same restock: she hears it once
    if (q.trigger === "back_in_stock") {
      const dayAgo = Date.now() - DAY * 60_000;
      const rows = q.phone ? await kvFind<QueueItem>(QUEUE, { eq: { phone: q.phone } }) : await kvFind<QueueItem>(QUEUE, { eq: { email: q.email || "" } });
      const told = rows.some((x) => x.id !== q.id && x.trigger === "back_in_stock" && (x.channel || "whatsapp") === channel && x.status === "sent" && x.vars.product_link === q.vars.product_link && new Date(x.sentAt || 0).getTime() > dayAgo);
      if (told) { await finish("skipped", "Already told her about this restock"); continue; }
    }

    // Meta approval only applies to the live Meta Cloud API; the gateway sends plain text, a simulation sends nothing,
    // and a template the owner approved in Meta by hand (metaName) is trusted.
    if (channel === "whatsapp" && waLive && !isDigitechzo() && !tpl.metaName && tpl.status !== "APPROVED") {
      await finish("skipped", `Template not approved by Meta yet (${tpl.status}). Add its approved Meta name, or submit it.`); continue;
    }

    // Coupon: a flow's coupon is whatever the flow says NOW (so removing it from the flow stops it going out); every
    // code that is about to be sent, flow or broadcast, must be an active coupon at this moment.
    const vars = { ...q.vars };
    if (!q.broadcastId) vars.coupon = vars.coupon_code = rule.coupon || "-";
    const codeIn = [vars.coupon_code, vars.coupon].find((c) => c && c.trim() && c.trim() !== "-") || "";
    const usesCoupon = /\{\{\s*(coupon_code|coupon)\s*\}\}/.test(`${tpl.body} ${tpl.subject || ""} ${tpl.footer || ""}`);
    if (missingCoupon(tpl, vars)) { await finish("skipped", "This message uses a coupon code but there is none. Choose a coupon in the flow."); continue; }
    if (usesCoupon && codeIn && !(await activeCoupon(codeIn))) {
      await finish("skipped", `Coupon ${codeIn} is no longer active`); continue;
    }

    const log = await logOf(q);
    if (marketing) {
      // Quiet hours and the weekly cap are not settings: they always apply to promotional messages, even on "Send now".
      if (await waitForMorning()) continue;
      const weekAgo = Date.now() - 7 * DAY * 60_000;
      const recentCount = contact
        ? (contact.lastMarketingSends || []).filter((t) => new Date(t).getTime() > weekAgo).length
        : log.filter((x) => x.at > weekAgo).length;
      if (recentCount >= MARKETING_CAP()) {
        if (q.reschedules >= 5) { await finish("skipped", "Weekly marketing limit reached"); continue; }
        await finish("pending", "Weekly limit reached – moved to tomorrow", {
          dueAt: new Date(Date.now() + DAY * 60_000).toISOString(),
          reschedules: q.reschedules + 1,
        });
        continue;
      }
    } else if (rule.quietHours && !opts.force) {
      if (await waitForMorning()) continue;
    }
    if (!opts.force) {
      const capMax = marketing ? Math.max(1, rule.capMax || 1) : rule.capMax || 0;
      if (capMax > 0) {
        const since = Date.now() - Math.max(1, rule.capDays || 1) * DAY * 60_000;
        const sentIn = log.filter((x) => x.ruleId === rule.id && x.channel === channel && x.at > since).length;
        if (sentIn >= capMax) {
          await finish("skipped", `Frequency cap: already sent ${sentIn} in the last ${rule.capDays || 1} day(s)`);
          continue;
        }
      }
    }

    const rendered = renderTemplate(tpl, vars, channel === "email" ? { unsubscribeUrl: unsubscribeUrl(toEmail) } : {});
    const live = channel === "whatsapp" ? waLive : (mailLive ??= await emailLive());
    const logSend = async (status: "sent" | "simulated", extra: Partial<QueueItem>) => {
      // field-level update: never write a stale copy of the contact back over a STOP that arrived meanwhile
      if (marketing && contact) await addMarketingSend(contact.phone, iso());
      log.push({ ruleId: rule.id, channel, at: Date.now() });
      await finish(status, status === "simulated" ? `Simulation: ${channel === "email" ? "email (SMTP)" : "WhatsApp"} is not connected yet` : undefined, { sentAt: iso(), rendered, attempts: q.attempts + 1, ...extra });
    };

    if (!live) {
      await logSend("simulated", { delivery: undefined });
      continue;
    }

    // Real send. Pace first, then look at consent ONE LAST TIME (a STOP may have arrived while we waited), then mark the
    // start of the send so a crash during the call is never resent automatically.
    await paceSend();
    if (channel === "whatsapp") {
      const again = canMessage(await getContact(q.phone));
      if (!again.ok) { await finish("skipped", again.reason); continue; }
    } else if (marketing && (await emailAllowed({ to: toEmail, marketing, contact: q.phone ? await getContact(q.phone) : null, consent: q.emailConsent })).ok === false) {
      await finish("skipped", "Customer unsubscribed from email"); continue;
    }
    q.sendingReal = true;
    await kvPatch(QUEUE, q.id, { sendingReal: true });
    const r = channel === "email" ? await deliverEmail(toEmail, rendered) : await deliverWhatsApp(q.phone, tpl, vars, rendered);
    if (r.ok) {
      await logSend("sent", { messageId: r.messageId, delivery: "sent" });
    } else if (r.ambiguous) {
      // Timed out / connection dropped: the provider may have accepted it. Never resend on our own.
      await finish("failed", `Not sure it went out (${r.error}). Check the chat, and press Retry only if it did not.`, { attempts: q.attempts + 1 });
    } else if (q.attempts + 1 < 3 && (r.retryable === true || (r.retryable === undefined && channel === "email"))) {
      await finish("pending", `Retrying: ${r.error}`, { attempts: q.attempts + 1, dueAt: new Date(Date.now() + (r.retryAfterMs ?? 15 * 60_000 * (q.attempts + 1))).toISOString() });
    } else {
      await finish("failed", r.error, { attempts: q.attempts + 1 });
    }
  }

  if (!opts.ids) {
    // Housekeeping once a day: forget cancelled / skipped / failed items older than 120 days. Items that were sent or
    // simulated are kept, because their fixed ids are what stops an old event from sending a second time.
    const hk = await kvGet<any>(META, "housekeeping");
    if (!hk || Date.now() - new Date(hk.at || 0).getTime() > DAY * 60_000) {
      const cutoff = new Date(Date.now() - 120 * DAY * 60_000).toISOString();
      for (const st of ["cancelled", "skipped", "failed"]) {
        for (const q of await kvFind<QueueItem>(QUEUE, { eq: { status: st } })) if (q.createdAt < cutoff) await kvDelete(QUEUE, q.id);
      }
      await kvPut(META, { id: "housekeeping", at: iso() });
    }
    // Items stuck in "sending" (process crashed mid-send) are released after 30 minutes. If a real send had started,
    // we cannot know whether it went out: it becomes "failed" for the owner to check, never an automatic resend.
    for (const q of await kvFind<QueueItem>(QUEUE, { eq: { status: "sending" } })) {
      if (q.claimedAt && Date.now() - new Date(q.claimedAt).getTime() > 30 * 60_000) {
        await kvPut(QUEUE, q.sendingReal
          ? { ...q, status: "failed", sendingReal: undefined, reason: "Interrupted while sending. Check the chat; press Retry only if it did not go out." }
          : { ...q, status: "pending", reason: "Recovered after an interrupted send" });
      }
    }
    await kvPut(META, { id: "worker", lastRunAt: iso(), lastResult: out });
  }
  return out;
}

/** Cron entry: keeps taking batches until nothing is due (or the time / batch budget is used up). */
export async function runQueueBatches(maxBatches = 10, budgetMs = 45_000): Promise<RunResult & { batches: number }> {
  const total: RunResult & { batches: number } = { processed: 0, sent: 0, simulated: 0, skipped: 0, failed: 0, deferred: 0, batches: 0 };
  const t0 = Date.now();
  while (total.batches < maxBatches && Date.now() - t0 < budgetMs) {
    const r = await runQueue({ deadline: t0 + budgetMs });
    total.batches++;
    for (const k of ["processed", "sent", "simulated", "skipped", "failed", "deferred"] as const) total[k] += r[k];
    if (r.processed - r.deferred <= 0) break; // nothing left that is due
  }
  return total;
}

export async function workerStatus(): Promise<{ lastRunAt?: string; lastResult?: any }> {
  return ((await kvGet(META, "worker")) as any) || {};
}

/* ---------------- Admin helpers ---------------- */
export async function listQueue(): Promise<QueueItem[]> {
  return (await kvList<QueueItem>(QUEUE)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateQueueItem(id: string, action: "cancel" | "retry" | "send_now" | "mark_sent"): Promise<QueueItem | null> {
  const q = await kvGet<QueueItem>(QUEUE, id);
  if (!q) return null;
  if (action === "cancel" && q.status === "pending") return (await cancelPending(id, "Cancelled by admin")) || (await kvGet<QueueItem>(QUEUE, id));
  if (action === "retry" && ["failed", "skipped", "cancelled", "simulated"].includes(q.status)) {
    // A message the owner already sent by hand, or one about an order that was cancelled, must not be sent again
    if (q.manualSentAt) throw new Error("You already sent this one by hand.");
    if (q.status === "cancelled" && /order was cancelled|completed an order|ordered again/i.test(q.reason || "")) throw new Error("This message was cancelled on purpose and cannot be sent again.");
    return kvPut<QueueItem>(QUEUE, { ...q, status: "pending", reason: "Retry requested by admin", dueAt: iso(), attempts: 0, reschedules: 0, sendingReal: undefined, rendered: undefined, sentAt: undefined, delivery: undefined });
  }
  if (action === "send_now" && q.status === "pending") {
    await kvPatch(QUEUE, id, { dueAt: iso() });
    await runQueue({ ids: [id], force: true });
    return kvGet<QueueItem>(QUEUE, id);
  }
  if (action === "mark_sent" && q.status === "simulated") return kvPatch<QueueItem>(QUEUE, id, { manualSentAt: iso() });
  return q;
}

export async function ruleStats(): Promise<Record<string, Record<string, number>>> {
  const stats: Record<string, Record<string, number>> = {};
  for (const q of await kvList<QueueItem>(QUEUE)) {
    const s = (stats[q.ruleId] ||= { pending: 0, sent: 0, simulated: 0, delivered: 0, read: 0, skipped: 0, failed: 0, cancelled: 0 });
    s[q.status === "sending" ? "pending" : q.status]++;
    if (q.delivery === "delivered" || q.delivery === "read") s.delivered++;
    if (q.delivery === "read") s.read++;
  }
  return stats;
}

/** Delivery receipts from the WhatsApp webhook. */
export async function applyDeliveryStatus(messageId: string, status: string): Promise<void> {
  if (!["sent", "delivered", "read", "failed"].includes(status) || !messageId) return;
  const q = (await kvFind<QueueItem>(QUEUE, { eq: { messageId: String(messageId) }, limit: 1 }))[0];
  if (!q) return;
  const rank = { sent: 1, delivered: 2, read: 3, failed: 0 } as Record<string, number>;
  // patch only the `delivery` field, so a late receipt cannot overwrite a newer status
  if (status === "failed" || rank[status] > rank[q.delivery || "sent"]) await kvPatch(QUEUE, q.id, { delivery: status });
}

/* ---------------- Back-in-stock requests ---------------- */
const NOTIFY = "wa_notify_requests";

export interface NotifyRequestInput {
  phone?: string;
  email?: string;
  name?: string;
  productId: string;
  productName: string;
  productSlug: string;
  shade?: string;
  shadeHex?: string;
  variantSize?: string;
  method?: "whatsapp" | "email" | "both";
  consent?: boolean;
}

export async function addNotifyRequest(
  arg1: string | NotifyRequestInput,
  productId?: string,
  productName?: string,
  productSlug?: string
) {
  let item: NotifyRequestInput;
  if (typeof arg1 === "object") {
    item = arg1;
  } else {
    item = {
      phone: arg1,
      productId: productId || "",
      productName: productName || "",
      productSlug: productSlug || "",
      method: "whatsapp",
      shade: "Standard",
    };
  }

  const phone = item.phone ? normalizeIndianNumber(item.phone) || item.phone : undefined;
  const email = item.email ? String(item.email).trim().toLowerCase() : undefined;
  const shadeKey = (item.shade || "all").toLowerCase().replace(/[^a-z0-9_-]/gi, "-");
  const identifier = phone || email?.replace(/[^a-z0-9]/g, "_") || newId();
  const id = `${item.productId}__${shadeKey}__${identifier}`;

  const record = {
    id,
    phone,
    email,
    name: item.name || "",
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    shade: item.shade || "Standard",
    variantSize: item.variantSize || "Standard",
    method: item.method || (phone && email ? "both" : email ? "email" : "whatsapp"),
    consent: item.consent === true,
    createdAt: iso(),
    status: "pending",
  };

  return kvPut(NOTIFY, record);
}

export async function listNotifyRequests(): Promise<any[]> {
  return kvList<any>(NOTIFY);
}

export async function deleteNotifyRequest(id: string): Promise<boolean> {
  await kvDelete(NOTIFY, id);
  return true;
}

export async function fireBackInStock(
  productId: string,
  restockedVariant?: string
): Promise<{ notifiedCount: number; whatsappsSent: number; emailsSent: number }> {
  const allReqs = await kvList<any>(NOTIFY);
  const targetId = String(productId || "").trim();

  // Match by product ID or slug; a request for a specific pack size only fires when that pack is restocked.
  const reqs = allReqs.filter((r) => {
    if (r.productId !== targetId && r.productSlug !== targetId) return false;
    if (!restockedVariant) return true; // full product restock
    const wanted = String(r.variantSize || r.shade || "").trim().toLowerCase();
    if (!wanted || wanted === "standard" || wanted === "all") return true;
    return wanted === String(restockedVariant).trim().toLowerCase();
  });

  let whatsappsSent = 0;
  let emailsSent = 0;

  // Both channels go through the queue, so consent, opt-out / unsubscribe, quiet hours, caps, the message log and
  // simulation mode (no keys) all apply. A request is removed only once its message is queued.
  for (const r of reqs) {
    const variantLabel = r.variantSize && r.variantSize !== "Standard" ? r.variantSize : "";
    const base = {
      name: r.name,
      refId: `${targetId}-${new Date().toISOString().slice(0, 10)}`,
      product: variantLabel ? `${r.productName} (${variantLabel})` : r.productName,
      productSlug: r.productSlug,
    };
    let queued = 0;
    if (r.phone && r.method !== "email") {
      const n = await emitEvent("back_in_stock", { ...base, phone: r.phone, only: ["whatsapp"] });
      whatsappsSent += n;
      queued += n;
    }
    if (r.email && r.method !== "whatsapp") {
      const n = await emitEvent("back_in_stock", { ...base, phone: r.phone && r.method === "both" ? r.phone : "", email: r.email, emailConsent: r.consent === true, only: ["email"] });
      emailsSent += n;
      queued += n;
    }
    if (queued > 0) await kvDelete(NOTIFY, r.id); // nothing queued (flow is off, or already queued) keeps the request for the next restock
  }

  const notifiedCount = reqs.length;
  return { notifiedCount, whatsappsSent, emailsSent };
}


/** An order was cancelled: stop every not-yet-sent message about it (shipped, delivered, review, win-back). */
export async function cancelOrderMessages(orderId: string): Promise<number> {
  let n = 0;
  for (const q of await kvFind<QueueItem>(QUEUE, { eq: { status: "pending" } })) {
    if (!q.refId) continue;
    if (q.refId === orderId || q.refId.startsWith(`${orderId}-`)) {
      if (await cancelPending(q.id, "Order was cancelled")) n++;
    }
  }
  return n;
}
