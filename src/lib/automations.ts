import { kvClaim, kvDelete, kvGet, kvList, kvPut, newId } from "./kv-store";
import { canMessage, getContact, listContacts, saveContact, upsertContact, type Contact } from "./contacts";
import { getTemplate } from "./wa-templates";
import { isDigitechzo, isDryRun, isWhatsAppConfigured,sendWhatsAppTemplate, normalizeIndianNumber, publicSiteUrl } from "./whatsapp";
import { sendMail } from "./mailer";
import { generateRestockEmailHtml } from "./restock-email";

/**
 * Repeat-purchase automation engine.
 *
 *   store event (order placed / shipped / delivered, cart abandoned, back in stock)
 *     → emitEvent() puts one queue item per matching rule, due after the rule's delay
 *     → runQueue() (every 5 min, from instrumentation.ts or /api/cron/whatsapp) sends what is due
 *
 * Guard rails applied at send time: consent + opt-out, approved template, "stop if the customer ordered again",
 * quiet hours (21:00–09:00 IST) and a weekly cap for marketing messages, retries for temporary failures.
 */
export type Trigger =
  | "order_placed"
  | "order_shipped"
  | "order_delivered"
  | "cart_abandoned"
  | "payment_pending"
  | "back_in_stock"
  | "petals_earned"
  | "referral_reward"
  | "birthday"
  | "broadcast"
  | "customer_registered"
  | "browse_abandoned"
  | "new_arrival"
  | "price_drop"
  | "low_stock";

export const TRIGGERS: { key: Trigger; label: string; hint: string }[] = [
  { key: "order_placed", label: "Order placed", hint: "Any new order (online or COD)" },
  { key: "order_shipped", label: "Order marked Shipped", hint: "When you change the status in Admin → Orders" },
  { key: "order_delivered", label: "Order marked Delivered", hint: "When you change the status in Admin → Orders" },
  { key: "cart_abandoned", label: "Checkout left without paying", hint: "Customer typed their phone at checkout but did not order" },
  { key: "payment_pending", label: "Payment not completed", hint: "Payment window opened but no payment arrived" },
  { key: "back_in_stock", label: "Product back in stock", hint: "Stock goes from 0 to above 0 for a product someone asked about" },
  { key: "petals_earned", label: "Zuhi Petals earned", hint: "Petals credited when an order is delivered" },
  { key: "referral_reward", label: "Referral reward", hint: "A friend's first order using her code was delivered" },
  { key: "birthday", label: "Customer birthday", hint: "On the birthday saved in her account (once a year)" },
  { key: "customer_registered", label: "Signed up, not bought yet", hint: "New account (website or Google). Stops by itself once she orders" },
  { key: "browse_abandoned", label: "Viewed a product, didn't buy", hint: "Logged-in customer looked at a hijab but didn't add it or order (max once a week)" },
  { key: "new_arrival", label: "New design in her fabric", hint: "You publish a new product in a category she bought or browsed (max one per day)" },
  { key: "price_drop", label: "Wishlist price drop", hint: "A hijab on her wishlist gets cheaper" },
  { key: "low_stock", label: "Wishlist almost sold out", hint: "A hijab on her wishlist drops to 3 pieces or fewer" },
];

export interface Rule {
  id: string;
  name: string;
  description: string;
  trigger: Trigger;
  delayMinutes: number;
  templateKey: string;
  language: string;
  coupon?: string;
  minCartValue?: number;
  stopIfOrderedSince: boolean;
  enabled: boolean;
  updatedAt: string;
}

export type QueueStatus = "pending" | "sending" | "sent" | "failed" | "skipped" | "cancelled";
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
  channel?: "whatsapp" | "push";
  broadcastId?: string;
  push?: { title: string; body: string; url?: string };
  pushResult?: { sent: number; removed: number };
}

const RULES = "wa_rules";
const QUEUE = "wa_queue";
const META = "wa_meta";
const DAY = 1440;

const SITE = publicSiteUrl;
const iso = (d = new Date()) => d.toISOString();

const DEFAULT_RULES: Omit<Rule, "updatedAt">[] = [
  { id: "r_order_confirmation", name: "Order confirmation", description: "Instant thank-you with order number and total.", trigger: "order_placed", delayMinutes: 0, templateKey: "order_confirmation", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_order_shipped", name: "Shipped update", description: "Lets her know the parcel is on the way.", trigger: "order_shipped", delayMinutes: 0, templateKey: "order_shipped", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_review_request", name: "Review request", description: "Asks for a review 3 days after delivery.", trigger: "order_delivered", delayMinutes: 3 * DAY, templateKey: "review_request", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_style_nudge", name: "Style nudge", description: "New shades that go with what she bought, 21 days after delivery.", trigger: "order_delivered", delayMinutes: 21 * DAY, templateKey: "style_nudge", language: "en", coupon: "MODEST10", stopIfOrderedSince: true, enabled: true },
  { id: "r_cart_1h", name: "Abandoned cart – 1 hour", description: "Gentle reminder 1 hour after leaving checkout.", trigger: "cart_abandoned", delayMinutes: 60, templateKey: "abandoned_cart", language: "en", minCartValue: 299, stopIfOrderedSince: true, enabled: true },
  { id: "r_cart_24h", name: "Abandoned cart – last call", description: "Second reminder with a coupon after 24 hours.", trigger: "cart_abandoned", delayMinutes: DAY, templateKey: "abandoned_cart_last_call", language: "en", coupon: "ZUHI50", minCartValue: 299, stopIfOrderedSince: true, enabled: true },
  { id: "r_winback", name: "Win-back offer", description: "Personal offer if there is no new order in 60 days.", trigger: "order_placed", delayMinutes: 60 * DAY, templateKey: "winback_offer", language: "en", coupon: "MODEST10", stopIfOrderedSince: true, enabled: true },
  { id: "r_back_in_stock", name: "Back in stock", description: "Alerts customers who tapped “Notify me”.", trigger: "back_in_stock", delayMinutes: 0, templateKey: "back_in_stock", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_petals_earned", name: "Petals earned", description: "Tells her how many Zuhi Petals she earned and her balance.", trigger: "petals_earned", delayMinutes: 30, templateKey: "petals_earned", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_referral_reward", name: "Referral reward", description: "Thanks her when a friend she referred receives their first order.", trigger: "referral_reward", delayMinutes: 0, templateKey: "referral_reward", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_birthday", name: "Birthday wish", description: "Birthday wish with her bonus petals.", trigger: "birthday", delayMinutes: 0, templateKey: "birthday_reward", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_welcome_1", name: "Welcome – day 0", description: "Warm welcome with a first-order code and the Shade Mirror link.", trigger: "customer_registered", delayMinutes: 0, templateKey: "welcome_new", language: "en", coupon: "ZUHI50", stopIfOrderedSince: true, enabled: true },
  { id: "r_welcome_2", name: "Welcome – day 2 (Stylist)", description: "Invites her to the 4-tap Zuhi Stylist.", trigger: "customer_registered", delayMinutes: 2 * DAY, templateKey: "welcome_style", language: "en", stopIfOrderedSince: true, enabled: true },
  { id: "r_welcome_3", name: "Welcome – day 5 (last call)", description: "Reminds her the welcome code is waiting.", trigger: "customer_registered", delayMinutes: 5 * DAY, templateKey: "welcome_last_call", language: "en", coupon: "ZUHI50", stopIfOrderedSince: true, enabled: true },
  { id: "r_browse", name: "Browse reminder", description: "A gentle nudge 3 hours after she viewed a hijab without buying, with her personal shade tip.", trigger: "browse_abandoned", delayMinutes: 180, templateKey: "browse_reminder", language: "en", stopIfOrderedSince: true, enabled: true },
  { id: "r_new_arrival", name: "New arrival in her fabric", description: "Tells interested customers about a new design (2-hour delay so you can fix mistakes first).", trigger: "new_arrival", delayMinutes: 120, templateKey: "new_arrival", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_price_drop", name: "Wishlist price drop", description: "Alerts customers whose wishlist item got cheaper.", trigger: "price_drop", delayMinutes: 30, templateKey: "price_drop", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_low_stock", name: "Wishlist almost sold out", description: "Creates urgency when a wishlist item has 3 or fewer pieces left.", trigger: "low_stock", delayMinutes: 30, templateKey: "low_stock", language: "en", stopIfOrderedSince: false, enabled: true },
  { id: "r_refresh", name: "Refresh reminder (4 months)", description: "Invites her back for a fresh shade 4 months after delivery.", trigger: "order_delivered", delayMinutes: 120 * DAY, templateKey: "refresh_reminder", language: "en", coupon: "MODEST10", stopIfOrderedSince: true, enabled: true },
  { id: "r_payment_recovery", name: "Payment drop-off – 5 minutes", description: "Retry link when a payment is opened but not completed.", trigger: "payment_pending", delayMinutes: 5, templateKey: "payment_recovery", language: "en", stopIfOrderedSince: true, enabled: true },
];

/* ---------------- Rules ---------------- */
export async function listRules(): Promise<Rule[]> {
  let all = await kvList<Rule>(RULES);
  const meta = (await kvGet<any>(META, "seeded_rules")) || { id: "seeded_rules", ids: [] as string[] };
  // Seed default automations once each (also adds new defaults after an upgrade; deleted ones stay deleted)
  const missing = DEFAULT_RULES.filter((d) => !meta.ids.includes(d.id) && !all.some((r) => r.id === d.id));
  if (missing.length || meta.ids.length < DEFAULT_RULES.length) {
    for (const d of missing) {
      const r = { ...d, updatedAt: iso() };
      await kvPut(RULES, r);
      all.push(r);
    }
    await kvPut(META, { ...meta, ids: DEFAULT_RULES.map((d) => d.id) });
  }
  // One-time: "Welcome – day 0" used to wait 15 minutes; it is now sent straight away
  const welcome = all.find((r) => r.id === "r_welcome_1");
  if (welcome && welcome.delayMinutes === 15 && !(await kvGet(META, "welcome_day0_now"))) {
    welcome.delayMinutes = 0;
    await kvPut(RULES, welcome);
    await kvPut(META, { id: "welcome_day0_now" });
  }
  const order = DEFAULT_RULES.map((r) => r.id);
  return all.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
}

export async function saveRule(input: Partial<Rule> & { id?: string }): Promise<Rule> {
  const existing = input.id ? await kvGet<Rule>(RULES, input.id) : null;
  if (!input.name?.trim() && !existing) throw new Error("Give the automation a name.");
  if (input.trigger && !TRIGGERS.some((t) => t.key === input.trigger)) throw new Error("Choose a trigger.");
  const r: Rule = {
    ...(existing || ({ id: newId("r_"), enabled: false, stopIfOrderedSince: true, language: "en", description: "" } as any)),
    ...input,
    delayMinutes: Math.max(0, Math.min(365 * DAY, Math.round(Number(input.delayMinutes ?? existing?.delayMinutes ?? 0)))),
    coupon: input.coupon !== undefined ? (input.coupon || "").trim().toUpperCase() || undefined : existing?.coupon,
    updatedAt: iso(),
  } as Rule;
  if (!r.templateKey) throw new Error("Choose a WhatsApp template.");
  return kvPut(RULES, r);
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
  petals?: number;
  balance?: number;
  referralCode?: string;
  tierName?: string;
  tierUp?: boolean;
  price?: number;
  oldPrice?: number;
  occasion?: string;
}

const TONE_TIPS: Record<string, string> = {
  warm: "Champagne, ivory, sage and cocoa shades flatter your warm undertone.",
  cool: "Berry, mauve, plum and blush tones flatter your cool undertone.",
  neutral: "Both soft pastels and deep jewel tones suit your balanced undertone.",
};
const DEFAULT_TIP = "Not sure which shade suits you? Try the Shade Mirror on our website.";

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
    product: "your favourite hijab",
    item_count: "1",
    coupon: "ZUHI50",
    tracking_link: `${site}/account`,
    cart_link: `${site}/checkout`,
    shop_link: `${site}/shop`,
    product_link: `${site}/shop`,
    petals: "0",
    balance: "0",
    referral_code: "in your account",
    tier: "Pearl",
    account_link: `${site}/account`,
    price: "a lower price",
    old_price: "before",
    occasion: "The festive season",
    shade_tip: (contact?.tone?.undertone && TONE_TIPS[contact.tone.undertone]) || DEFAULT_TIP,
    mirror_link: `${site}/shade-mirror`,
    stylist_link: `${site}/stylist`,
  };
}

function varsFor(ctx: EventContext, rule: Rule, contact?: Contact | null): Record<string, string> {
  const site = SITE();
  const base = commonVars(contact || { name: ctx.name });
  const set = (k: string, v: string | undefined | null) => {
    if (v != null && String(v).trim()) base[k] = String(v);
  };
  set("name", (ctx.name || contact?.name || "").trim().split(/\s+/)[0]);
  set("order_id", ctx.refId);
  set("amount", ctx.amount != null ? `₹${Math.round(ctx.amount).toLocaleString("en-IN")}` : "");
  set("product", ctx.product);
  set("item_count", ctx.itemCount ? String(ctx.itemCount) : "");
  set("coupon", rule.coupon);
  if (ctx.productSlug) base.product_link = `${site}/product/${ctx.productSlug}`;
  set("petals", ctx.petals != null ? String(ctx.petals) : "");
  set("balance", ctx.balance != null ? String(ctx.balance) : "");
  set("referral_code", ctx.referralCode);
  set("tier", ctx.tierName);
  set("price", ctx.price != null ? `₹${Math.round(ctx.price).toLocaleString("en-IN")}` : "");
  set("old_price", ctx.oldPrice != null ? `₹${Math.round(ctx.oldPrice).toLocaleString("en-IN")}` : "");
  set("occasion", ctx.occasion);
  return base;
}

/** Records a store event and schedules every matching automation. Safe to call from request handlers (never throws). */
export async function emitEvent(trigger: Trigger, ctx: EventContext): Promise<number> {
  try {
    const contact = await upsertContact({ phone: ctx.phone, name: ctx.name, email: ctx.email });
    if (!contact) return 0;
    const phone = contact.phone;
    const queue = await kvList<QueueItem>(QUEUE);

    if (trigger === "order_placed") {
      contact.lastOrderAt = iso();
      contact.orderCount = (contact.orderCount || 0) + 1;
      contact.totalSpent = (contact.totalSpent || 0) + (ctx.amount || 0);
      if (ctx.categories?.length) contact.categories = Array.from(new Set([...(contact.categories || []), ...ctx.categories])).slice(0, 20);
      await saveContact(contact);
      // A real order cancels any pending abandoned-cart and payment reminders
      for (const q of queue.filter((q) => q.phone === phone && (q.trigger === "cart_abandoned" || q.trigger === "payment_pending") && q.status === "pending")) {
        await kvPut(QUEUE, { ...q, status: "cancelled", reason: "Customer completed an order" });
      }
    }
    if (trigger === "cart_abandoned" || trigger === "order_placed") {
      // She acted: a pending "still thinking about it?" nudge is no longer needed
      for (const q of queue.filter((q) => q.phone === phone && q.trigger === "browse_abandoned" && q.status === "pending")) {
        await kvPut(QUEUE, { ...q, status: "cancelled", reason: trigger === "order_placed" ? "Customer completed an order" : "Customer added to bag" });
      }
    }
    if (trigger === "browse_abandoned") {
      // At most one browse nudge a week, and never while a cart reminder is pending
      const weekAgo = Date.now() - 7 * 86_400_000;
      if (queue.some((q) => q.phone === phone && q.trigger === "browse_abandoned" && new Date(q.createdAt).getTime() > weekAgo && q.status !== "cancelled")) return 0;
      if (queue.some((q) => q.phone === phone && q.trigger === "cart_abandoned" && q.status === "pending")) return 0;
    }
    if (trigger === "customer_registered" && queue.some((q) => q.phone === phone && q.trigger === "customer_registered")) return 0; // welcome series once per person
    if (trigger === "cart_abandoned") {
      // Only the latest cart counts
      for (const q of queue.filter((q) => q.phone === phone && q.trigger === "cart_abandoned" && q.status === "pending")) {
        await kvPut(QUEUE, { ...q, status: "cancelled", reason: "Replaced by a newer cart" });
      }
    }
    if (trigger === "payment_pending") {
      // Only the latest payment attempt is chased
      for (const q of queue.filter((q) => q.phone === phone && q.trigger === "payment_pending" && q.status === "pending")) {
        await kvPut(QUEUE, { ...q, status: "cancelled", reason: "Replaced by a newer payment attempt" });
      }
    }

    const rules = (await listRules()).filter((r) => r.enabled && r.trigger === trigger);
    let n = 0;
    for (const r of rules) {
      if (r.minCartValue && (ctx.cartValue ?? ctx.amount ?? 0) < r.minCartValue) continue;
      if (ctx.refId && trigger !== "cart_abandoned" && queue.some((q) => q.ruleId === r.id && q.refId === ctx.refId && q.phone === phone)) continue;
      const item: QueueItem = {
        id: newId("q_"),
        ruleId: r.id,
        ruleName: r.name,
        templateKey: r.templateKey,
        language: r.language || "en",
        phone,
        vars: varsFor(ctx, r, contact),
        refId: ctx.refId,
        trigger,
        status: "pending",
        dueAt: iso(new Date(Date.now() + r.delayMinutes * 60_000)),
        createdAt: iso(),
        attempts: 0,
        reschedules: 0,
      };
      await kvPut(QUEUE, item);
      n++;
    }
    return n;
  } catch (e: any) {
    console.error("emitEvent failed:", trigger, e?.message);
    return 0;
  }
}

/**
 * Same as emitEvent, but for many customers at once (new arrival, price drop, low stock…).
 * Reads the rules and the queue once and writes all items in one batch, so 2,000 customers take
 * seconds, not minutes. `dedupeRef` stops the same customer getting the same kind of alert twice.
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
    const queue = await kvList<QueueItem>(QUEUE);
    const seen = new Set(queue.filter((q) => q.trigger === trigger && q.refId === dedupeRef).map((q) => `${q.ruleId}|${q.phone}`));
    const items: QueueItem[] = [];
    for (const c of contacts) {
      if (!c.optIn || c.optedOut) continue; // marketing alerts only for people who said yes
      for (const r of rules) {
        if (seen.has(`${r.id}|${c.phone}`)) continue;
        items.push({
          id: newId("q_"),
          ruleId: r.id,
          ruleName: r.name,
          templateKey: r.templateKey,
          language: r.language || "en",
          phone: c.phone,
          vars: varsFor({ ...ctx, phone: c.phone, name: c.name }, r, c),
          refId: dedupeRef,
          trigger,
          status: "pending",
          dueAt: iso(new Date(Date.now() + r.delayMinutes * 60_000)),
          createdAt: iso(),
          attempts: 0,
          reschedules: 0,
        });
      }
    }
    if (items.length) {
      const { kvPutMany } = await import("./kv-store");
      await kvPutMany(QUEUE, items);
    }
    return items.length;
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

let running = false;

export async function runQueue(limit = Math.max(20, Number(process.env.WA_BATCH || 150))): Promise<{ processed: number; sent: number; skipped: number; failed: number; deferred: number }> {
  const out = { processed: 0, sent: 0, skipped: 0, failed: 0, deferred: 0 };
  if (running) return out;
  running = true;
  try {
    const now = Date.now();
    const due = (await kvList<QueueItem>(QUEUE))
      .filter((q) => q.status === "pending" && new Date(q.dueAt).getTime() <= now)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .slice(0, limit);
    const rules = Object.fromEntries((await listRules()).map((r) => [r.id, r]));

    for (const d of due) {
      const q = await kvClaim<QueueItem>(QUEUE, d.id, "pending", "sending");
      if (!q) continue;
      q.claimedAt = iso();
      await kvPut(QUEUE, q);
      out.processed++;
      const finish = async (status: QueueStatus, reason?: string, extra: Partial<QueueItem> = {}) => {
        await kvPut(QUEUE, { ...q, ...extra, status, reason });
        if (status === "sent") out.sent++;
        else if (status === "failed") out.failed++;
        else if (status === "pending") out.deferred++;
        else out.skipped++;
      };

      // Broadcasts (one-time sends from Admin → Broadcasts)
      if (q.broadcastId) {
        const bc = await kvGet<any>("wa_broadcasts", q.broadcastId);
        if (!bc || bc.status === "cancelled") { await finish("cancelled", "Broadcast cancelled"); continue; }
        if (q.channel === "push") {
          const { sendPushToAll } = await import("./push");
          const r = await sendPushToAll(q.push || { title: bc.name, body: "" });
          await finish(r.error ? "failed" : "sent", r.error, { sentAt: iso(), pushResult: { sent: r.sent, removed: r.removed } });
          continue;
        }
      }
      const rule = q.broadcastId ? ({ id: q.ruleId, enabled: true, stopIfOrderedSince: false } as Rule) : rules[q.ruleId];
      if (!rule || !rule.enabled) { await finish("cancelled", "Automation is turned off"); continue; }

      const contact = await getContact(q.phone);
      if (rule.stopIfOrderedSince && contact?.lastOrderAt && contact.lastOrderAt > q.createdAt && q.trigger !== "order_placed") {
        await finish("cancelled", "Customer ordered again"); continue;
      }
      if (rule.stopIfOrderedSince && q.trigger === "order_placed" && contact?.lastOrderAt && contact.lastOrderAt > q.createdAt) {
        await finish("cancelled", "Customer ordered again"); continue;
      }
      const allowed = canMessage(contact);
      if (!allowed.ok) { await finish("skipped", allowed.reason); continue; }

      // "Notify me" and the wishlist can both ask about the same restock: she hears it once
      if (q.trigger === "back_in_stock") {
        const dayAgo = Date.now() - DAY * 60_000;
        const told = (await kvList<QueueItem>(QUEUE)).some((x) => x.id !== q.id && x.trigger === "back_in_stock" && x.phone === q.phone && x.status === "sent" && x.vars.product_link === q.vars.product_link && new Date(x.sentAt || 0).getTime() > dayAgo);
        if (told) { await finish("skipped", "Already told her about this restock"); continue; }
      }

      const tpl = await getTemplate(q.templateKey, q.language);
      if (!tpl) { await finish("skipped", `Template “${q.templateKey}” not found`); continue; }
      // Meta approval only applies to the Meta Cloud API; Digitechzo sends templates as plain text
      if (tpl.status !== "APPROVED" && !isDryRun() && !isDigitechzo()) { await finish("skipped", `Template not approved by Meta yet (${tpl.status})`); continue; }
      if (!isWhatsAppConfigured() && !isDryRun()) { await finish("skipped", "WhatsApp API is not connected"); continue; }

      if (tpl.category === "MARKETING") {
        const resume = quietHoursResume(new Date());
        if (resume) { await finish("pending", "Waiting for 9:30 AM (quiet hours)", { dueAt: resume.toISOString() }); continue; }
        const weekAgo = Date.now() - 7 * DAY * 60_000;
        const recent = (contact!.lastMarketingSends || []).filter((t) => new Date(t).getTime() > weekAgo);
        if (recent.length >= MARKETING_CAP()) {
          if (q.reschedules >= 5) { await finish("skipped", "Weekly marketing limit reached"); continue; }
          await finish("pending", "Weekly limit reached – moved to tomorrow", {
            dueAt: new Date(Date.now() + DAY * 60_000).toISOString(),
            reschedules: q.reschedules + 1,
          });
          continue;
        }
      }

      const params = tpl.paramOrder.map((k) => q.vars[k] || (k === "name" ? "there" : "-"));
      const r = await sendWhatsAppTemplate(q.phone, tpl.key, params, tpl.language);
      if (r.ok) {
        if (tpl.category === "MARKETING" && contact) {
          contact.lastMarketingSends = [...(contact.lastMarketingSends || []), iso()].slice(-10);
          await saveContact(contact);
        }
        await finish("sent", undefined, { sentAt: iso(), messageId: r.messageId, attempts: q.attempts + 1, delivery: "sent", dryRun: isDryRun() || undefined });
      } else if (q.attempts + 1 < 3) {
        await finish("pending", `Retrying: ${r.error}`, { attempts: q.attempts + 1, dueAt: new Date(Date.now() + 15 * 60_000 * (q.attempts + 1)).toISOString() });
      } else {
        await finish("failed", r.error, { attempts: q.attempts + 1 });
      }
    }

    // Housekeeping: forget finished items older than 120 days
    if (Math.random() < 0.05) {
      const cutoff = new Date(Date.now() - 120 * DAY * 60_000).toISOString();
      for (const q of await kvList<QueueItem>(QUEUE)) {
        if (q.status !== "pending" && q.status !== "sending" && q.createdAt < cutoff) await kvDelete(QUEUE, q.id);
      }
    }
    // Items stuck in "sending" (process crashed mid-send) go back to pending after 30 minutes
    for (const q of await kvList<QueueItem>(QUEUE)) {
      if (q.status === "sending" && q.claimedAt && Date.now() - new Date(q.claimedAt).getTime() > 30 * 60_000) {
        await kvPut(QUEUE, { ...q, status: "pending", reason: "Recovered after an interrupted send" });
      }
    }
    // Once a day: birthday rewards (IST date)
    try {
      const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
      const daily = (await kvGet<any>(META, "daily")) || { id: "daily" };
      if (daily.birthdaysOn !== today) {
        const { runBirthdays } = await import("./loyalty");
        const n = await runBirthdays();
        await kvPut(META, { ...daily, birthdaysOn: today, birthdaysCredited: n });
      }
      const d2 = (await kvGet<any>(META, "daily")) || { id: "daily" };
      if (d2.occasionsOn !== today) {
        const { runOccasionCampaigns } = await import("./occasions");
        const log = await runOccasionCampaigns(today);
        await kvPut(META, { ...d2, occasionsOn: today, occasionsLog: log });
      }
    } catch (e: any) {
      console.warn("birthday job:", e?.message);
    }
    await kvPut(META, { id: "worker", lastRunAt: iso(), lastResult: out });
  } finally {
    running = false;
  }
  return out;
}

export async function workerStatus(): Promise<{ lastRunAt?: string; lastResult?: any }> {
  return ((await kvGet(META, "worker")) as any) || {};
}

/* ---------------- Admin helpers ---------------- */
export async function listQueue(): Promise<QueueItem[]> {
  return (await kvList<QueueItem>(QUEUE)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateQueueItem(id: string, action: "cancel" | "retry" | "send_now"): Promise<QueueItem | null> {
  const q = await kvGet<QueueItem>(QUEUE, id);
  if (!q) return null;
  if (action === "cancel" && q.status === "pending") return kvPut<QueueItem>(QUEUE, { ...q, status: "cancelled", reason: "Cancelled by admin" });
  if (action === "retry" && ["failed", "skipped", "cancelled"].includes(q.status))
    return kvPut<QueueItem>(QUEUE, { ...q, status: "pending", reason: "Retry requested by admin", dueAt: iso(), attempts: 0, reschedules: 0 });
  if (action === "send_now" && q.status === "pending") return kvPut(QUEUE, { ...q, dueAt: iso() });
  return q;
}

export async function ruleStats(): Promise<Record<string, Record<string, number>>> {
  const stats: Record<string, Record<string, number>> = {};
  for (const q of await kvList<QueueItem>(QUEUE)) {
    const s = (stats[q.ruleId] ||= { pending: 0, sent: 0, delivered: 0, read: 0, skipped: 0, failed: 0, cancelled: 0 });
    s[q.status === "sending" ? "pending" : q.status]++;
    if (q.delivery === "delivered" || q.delivery === "read") s.delivered++;
    if (q.delivery === "read") s.read++;
  }
  return stats;
}

/** Delivery receipts from the WhatsApp webhook. */
export async function applyDeliveryStatus(messageId: string, status: string): Promise<void> {
  if (!["sent", "delivered", "read", "failed"].includes(status)) return;
  const q = (await kvList<QueueItem>(QUEUE)).find((x) => x.messageId === messageId);
  if (!q) return;
  const rank = { sent: 1, delivered: 2, read: 3, failed: 0 } as Record<string, number>;
  if (status === "failed" || rank[status] > rank[q.delivery || "sent"]) await kvPut(QUEUE, { ...q, delivery: status as any });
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
    shadeHex: item.shadeHex || "#b1276f",
    variantSize: item.variantSize || "Standard",
    method: item.method || (phone && email ? "both" : email ? "email" : "whatsapp"),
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
  restockedShade?: string
): Promise<{ notifiedCount: number; whatsappsSent: number; emailsSent: number }> {
  const allReqs = await kvList<any>(NOTIFY);
  const targetId = String(productId || "").trim();

  // Match by product ID or slug
  const reqs = allReqs.filter((r) => {
    if (r.productId !== targetId && r.productSlug !== targetId) return false;
    if (!restockedShade) return true; // full product restock
    if (!r.shade || r.shade === "Standard" || r.shade === "All Shades") return true;

    const rShade = String(r.shade).trim().toLowerCase();
    const stockShade = String(restockedShade).trim().toLowerCase();
    return (
      rShade === stockShade ||
      rShade.includes(stockShade) ||
      stockShade.includes(rShade)
    );
  });

  const site = SITE();
  let whatsappsSent = 0;
  let emailsSent = 0;

  for (const r of reqs) {
    const directProductLink = `${site}/product/${r.productSlug}`;
    const shadeDisplay = r.shade && r.shade !== "Standard" ? r.shade : "Requested Shade";

    // 1. WhatsApp notification: through the queue only, so consent, STOP and the message log apply
    if (r.phone && r.method !== "email") {
      whatsappsSent += await emitEvent("back_in_stock", {
        phone: r.phone,
        name: r.name,
        refId: `${targetId}-${new Date().toISOString().slice(0, 10)}`,
        product: shadeDisplay === "Requested Shade" ? r.productName : `${r.productName} (${shadeDisplay})`,
        productSlug: r.productSlug,
      });
    }

    // 2. Email notification with direct Shop Now button
    if (r.email && r.method !== "whatsapp") {
      try {
        const emailSubject = `🌸 Back in Stock: ${r.productName} (${shadeDisplay}) is ready for you!`;
        const emailHtml = generateRestockEmailHtml({
          customerName: r.name,
          productName: r.productName,
          shade: shadeDisplay,
          shadeHex: r.shadeHex,
          variantSize: r.variantSize,
          productUrl: directProductLink,
          appUrl: site,
        });

        const res = await sendMail({
          to: r.email,
          subject: emailSubject,
          html: emailHtml,
        });

        if (res.success) {
          emailsSent++;
        } else {
          console.warn("fireBackInStock email warning:", res.error);
        }
      } catch (mailErr) {
        console.warn("fireBackInStock email send error:", mailErr);
      }
    }

    // Remove from pending list
    await kvDelete(NOTIFY, r.id);
  }

  const notifiedCount = reqs.length;
  return { notifiedCount, whatsappsSent, emailsSent };
}


/** An order was cancelled: stop every not-yet-sent message about it (shipped, review, nudge, win-back, petals). */
export async function cancelOrderMessages(orderId: string): Promise<number> {
  let n = 0;
  for (const q of await kvList<QueueItem>(QUEUE)) {
    if (q.status !== "pending" || !q.refId) continue;
    if (q.refId === orderId || q.refId.startsWith(`${orderId}-`)) {
      await kvPut(QUEUE, { ...q, status: "cancelled", reason: "Order was cancelled" });
      n++;
    }
  }
  return n;
}
