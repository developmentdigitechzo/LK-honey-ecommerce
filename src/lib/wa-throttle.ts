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
