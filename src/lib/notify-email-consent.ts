import crypto from "crypto";
import { kvGet, kvInsertIfAbsent, kvList, kvPatch } from "./kv-store";
import { signingSecret } from "./session";
import { publicSiteUrl } from "./whatsapp";

/**
 * Email consent for the automations. It is separate from WhatsApp consent:
 *   - Promotional email needs the customer's own email opt-in (Contact.emailOptIn, or the box ticked on a
 *     back-in-stock request) and is blocked by an unsubscribe.
 *   - Every email carries a signed one-click unsubscribe link (no login) and List-Unsubscribe headers.
 *   - Order updates stay allowed (they are not promotional), but still carry the link.
 */
const SUPPRESS = "wa_email_suppress";

export const normEmail = (e: unknown) => String(e || "").trim().toLowerCase();
const key = (email: string) => crypto.createHash("sha256").update(normEmail(email)).digest("hex").slice(0, 32);

const b64 = (s: string) => Buffer.from(s, "utf-8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf-8");

export function unsubscribeToken(email: string): string {
  return crypto.createHmac("sha256", signingSecret()).update(`unsubscribe|${normEmail(email)}`).digest("hex").slice(0, 40);
}

export function verifyUnsubscribe(encodedEmail: string, token: string): string | null {
  try {
    const email = normEmail(unb64(String(encodedEmail || "")));
    if (!email || email.length > 254 || !/\S+@\S+\.\S+/.test(email)) return null;
    const want = Buffer.from(unsubscribeToken(email));
    const got = Buffer.from(String(token || ""));
    return want.length === got.length && crypto.timingSafeEqual(want, got) ? email : null;
  } catch {
    return null;
  }
}

/** The page link inside every email. Opening it shows a button; pressing it unsubscribes (so mail scanners cannot). */
export function unsubscribeUrl(email: string): string {
  return `${publicSiteUrl()}/api/unsubscribe?e=${b64(normEmail(email))}&t=${unsubscribeToken(email)}`;
}

export async function isEmailSuppressed(email: string): Promise<boolean> {
  return !!(await kvGet(SUPPRESS, key(email)));
}

/** Stops promotional email to this address, and marks any contact that uses it. */
export async function suppressEmail(email: string, source = "unsubscribe link"): Promise<void> {
  const e = normEmail(email);
  if (!e) return;
  await kvInsertIfAbsent(SUPPRESS, { id: key(e), email: e, at: new Date().toISOString(), source });
  const { listContacts } = await import("./contacts");
  for (const c of (await listContacts()).filter((x) => normEmail(x.email) === e)) {
    await kvPatch("wa_contacts", c.id, { emailOptedOut: true });
  }
}

export async function listSuppressed(): Promise<{ id: string; email: string; at: string }[]> {
  return kvList(SUPPRESS);
}

/**
 * May this email address get this message? Promotional email needs its own opt-in and no unsubscribe;
 * order updates only need that the address exists.
 */
export async function emailAllowed(opts: { to?: string; marketing: boolean; contact?: { emailOptIn?: boolean; emailOptedOut?: boolean } | null; consent?: boolean }): Promise<{ ok: boolean; reason?: string }> {
  const to = normEmail(opts.to);
  if (!to) return { ok: false, reason: "No email address on file" };
  if (!opts.marketing) return { ok: true };
  if (opts.contact?.emailOptedOut || (await isEmailSuppressed(to))) return { ok: false, reason: "Customer unsubscribed from email" };
  if (!(opts.contact?.emailOptIn || opts.consent)) return { ok: false, reason: "No email marketing consent on file" };
  return { ok: true };
}
