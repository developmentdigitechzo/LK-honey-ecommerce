import { kvGet, kvList, kvPut } from "./kv-store";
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
  optedOut?: boolean;
  optedOutAt?: string;
  lastOrderAt?: string;
  orderCount?: number;
  totalSpent?: number;
  lastMarketingSends?: string[]; // ISO timestamps of recent marketing sends (frequency cap)
  lastInboundAt?: string; // customer's last message (opens Meta's 24h service window)
  categories?: string[]; // category slugs she has bought from (for broadcast segments)
  interests?: string[]; // category slugs she browsed while logged in (new-arrival alerts)
  tone?: { depth: "light" | "medium" | "deep"; undertone: "warm" | "cool" | "neutral"; at: string }; // from Shade Mirror (no image kept)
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
  if (input.name && input.name.trim()) c.name = input.name.trim().slice(0, 80);
  if (input.email && /\S+@\S+\.\S+/.test(input.email)) c.email = input.email.trim().slice(0, 120);
  if (input.optIn && (!c.optedOut || input.force)) {
    if (!c.optIn) {
      c.optInAt = now;
      c.optInSource = input.source || "website";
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
    c.optIn = true;
    c.optInAt = now;
    c.optInSource = source;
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
