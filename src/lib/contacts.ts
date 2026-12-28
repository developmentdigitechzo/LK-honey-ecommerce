import { kvGet, kvList, kvPatch, kvPut } from "./kv-store";
import { normalizeIndianNumber } from "./whatsapp";

/**
 * WhatsApp audience: one record per phone number (E.164 without "+").
 * Consent is explicit (checkout tick, popup, chat form) and opt-out always wins.
 */
export interface Contact {
  id: string; // = phone
  phone: string;
  name?: string;
  email?: string;
  optIn: boolean;
  optInAt?: string;
  optInSource?: string;
  /**
   * Web opt-ins (popup, notify-me, checkout tick, sign-up) can be typed in for ANY number, so they start
   * "unconfirmed". They become "confirmed" when the customer replies on WhatsApp, an admin confirms, or the
   * box was ticked while placing a PAID order. Marketing (broadcasts, marketing automations) needs
   * "confirmed"; transactional order messages only need optIn. Missing = older record, treated as confirmed.
   */
  optInStatus?: "confirmed" | "unconfirmed";
  optedOut?: boolean;
  optedOutAt?: string;
  /** Email marketing consent is separate from WhatsApp consent. Order updates do not need it. */
  emailOptIn?: boolean;
  emailOptedOut?: boolean;
  lastOrderAt?: string;
  orderCount?: number;
  totalSpent?: number;
  lastMarketingSends?: string[]; // ISO timestamps of recent marketing sends (frequency cap)
  lastInboundAt?: string; // customer's last message (opens Meta's 24h service window)
  categories?: string[]; // category slugs she has bought from (for broadcast segments)
  interests?: string[]; // category slugs she browsed while logged in (new-arrival alerts)
  createdAt: string;
  updatedAt: string;
}

const C = "wa_contacts";

export async function getContact(rawPhone: string): Promise<Contact | null> {
  const phone = normalizeIndianNumber(rawPhone);
  return phone ? kvGet<Contact>(C, phone) : null;
}

export async function listContacts(): Promise<Contact[]> {
  return (await kvList<Contact>(C)).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

/** Creates or updates a contact. `optIn: true` records consent; it never re-subscribes someone who sent STOP unless `force` is set. */
export async function upsertContact(input: {
  phone: string;
  name?: string;
  email?: string;
  optIn?: boolean;
  source?: string;
  force?: boolean;
  /** The opt-in is verified (admin-confirmed, WhatsApp reply, paid order). Default: unconfirmed web opt-in. */
  confirmed?: boolean;
  /** Record email marketing consent (separate from WhatsApp). */
  emailOptIn?: boolean;
  /** Trusted callers (the admin) may replace an existing name/email. Everyone else only fills what is empty,
   *  so a stranger typing someone else's number cannot change who that number belongs to. */
  overwrite?: boolean;
}): Promise<Contact | null> {
  const phone = normalizeIndianNumber(input.phone);
  if (!phone) return null;
  const now = new Date().toISOString();
  const existing = (await kvGet<Contact>(C, phone)) || {
    id: phone,
    phone,
    optIn: false,
    createdAt: now,
    updatedAt: now,
  };
  const c: Contact = { ...existing, updatedAt: now };
  const cleanName = String(input.name || "").replace(/https?:\/\/\S+|[\r\n]+/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (cleanName && (input.overwrite || !c.name)) c.name = cleanName;
  if (input.email && /\S+@\S+\.\S+/.test(input.email) && (input.overwrite || !c.email)) c.email = input.email.trim().toLowerCase().slice(0, 120);
  if (input.emailOptIn) c.emailOptIn = true;
  if (input.optIn && (!c.optedOut || input.force)) {
    if (!c.optIn) {
      c.optInAt = now;
      c.optInSource = input.source || "website";
      c.optInStatus = input.confirmed ? "confirmed" : "unconfirmed";
    } else if (input.confirmed) {
      c.optInStatus = "confirmed";
    }
    c.optIn = true;
    if (input.force) {
      c.optedOut = false;
      c.optedOutAt = undefined;
    }
  }
  return kvPut(C, c);
}

export async function setOptOut(rawPhone: string, optedOut: boolean, source = "admin"): Promise<Contact | null> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) return null;
  const now = new Date().toISOString();
  const c = (await kvGet<Contact>(C, phone)) || { id: phone, phone, optIn: false, createdAt: now, updatedAt: now };
  c.optedOut = optedOut;
  c.optedOutAt = optedOut ? now : undefined;
  if (!optedOut) {
    // Re-subscribed by the admin or by the customer's own WhatsApp message: a verified opt-in
    c.optIn = true;
    c.optInAt = now;
    c.optInSource = source;
    c.optInStatus = "confirmed";
  }
  c.updatedAt = now;
  return kvPut(C, c);
}

export async function saveContact(c: Contact): Promise<Contact> {
  c.updatedAt = new Date().toISOString();
  return kvPut(C, c);
}

export function canMessage(c: Contact | null): { ok: boolean; reason?: string } {
  if (!c) return { ok: false, reason: "No WhatsApp consent on file" };
  if (c.optedOut) return { ok: false, reason: "Customer opted out (STOP)" };
  if (!c.optIn) return { ok: false, reason: "No WhatsApp consent on file" };
  return { ok: true };
}

/** May receive MARKETING messages: opted in, not opted out, and the opt-in is confirmed (see Contact.optInStatus). */
export function isMarketingConfirmed(c: Contact | null | undefined): boolean {
  return !!c && c.optIn && !c.optedOut && c.optInStatus !== "unconfirmed";
}

/** Marks an existing opt-in as confirmed (customer replied on WhatsApp / ticked the box on a paid order). */
export async function confirmOptIn(rawPhone: string): Promise<Contact | null> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) return null;
  const c = await kvGet<Contact>(C, phone);
  if (!c || !c.optIn || c.optedOut || c.optInStatus === "confirmed") return c;
  return saveContact({ ...c, optInStatus: "confirmed" });
}

/** Notes a promotional send for the weekly cap. Updates only that field, so a STOP saved meanwhile is never overwritten. */
export async function addMarketingSend(rawPhone: string, at: string): Promise<void> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) return;
  const c = await kvGet<Contact>(C, phone);
  if (!c) return;
  await kvPatch(C, phone, { lastMarketingSends: [...(c.lastMarketingSends || []), at].slice(-10) });
}
