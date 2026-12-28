import { kvGet, kvPut } from "./kv-store";

/**
 * Per-phone throttle for the "payment pending" WhatsApp reminder (POST /api/create-order is public, so
 * without this anyone could make the store message any number repeatedly). At most one per phone per 30 min.
 * Shared store (lk_kv in Postgres), so the limit holds across server instances.
 */
const C = "wa_payment_pending";
export const PAYMENT_PENDING_WINDOW_MS = 30 * 60_000;

export async function allowPaymentPendingMessage(phone: string, now = Date.now()): Promise<boolean> {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return false;
  try {
    const last = await kvGet<{ id: string; at: number }>(C, digits);
    if (last && now - Number(last.at) < PAYMENT_PENDING_WINDOW_MS) return false;
    await kvPut(C, { id: digits, at: now });
    return true;
  } catch (e: any) {
    console.warn("payment_pending throttle unavailable:", e?.message);
    return false; // fail closed: skipping a reminder is harmless
  }
}

/**
 * Pacing for real WhatsApp sends, so a big batch never exceeds the number's rate limit.
 * Every real send reserves the next free time slot (WA_SEND_INTERVAL_MS apart, default 250 ms = 4 messages a second,
 * well inside Meta's limits for a new number). Safe when several workers run in the same process.
 * Simulated messages do not wait. Set WA_SEND_INTERVAL_MS=0 to switch pacing off (tests).
 */
let nextSlot = 0;
export async function paceSend(): Promise<void> {
  const gap = Math.max(0, Number(process.env.WA_SEND_INTERVAL_MS ?? 250) || 0);
  if (!gap) return;
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + gap;
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
}

/**
 * May the store send the "payment pending" WhatsApp to this number? Only when the number
 *  - has a confirmed WhatsApp opt-in on file (and has not sent STOP), or
 *  - is the phone of the signed-in customer making this checkout.
 * Anyone can type any mobile number into the public checkout, so an unverified number is never messaged
 * (it would risk the sender's quality rating and message strangers). `signedInPhone` is the verified customer's phone.
 */
export async function mayMessagePaymentPending(phone: string, signedInPhone?: string | null): Promise<boolean> {
  const digits = (p?: string | null) => String(p || "").replace(/\D/g, "").slice(-10);
  const d = digits(phone);
  if (d.length !== 10) return false;
  try {
    const { getContact, isMarketingConfirmed } = await import("./contacts");
    const contact = await getContact(d);
    if (contact?.optedOut) return false;
    if (isMarketingConfirmed(contact)) return true;
    return !!signedInPhone && digits(signedInPhone) === d;
  } catch (e: any) {
    console.warn("payment_pending consent check unavailable:", e?.message);
    return false; // fail closed: skipping a reminder is harmless
  }
}
