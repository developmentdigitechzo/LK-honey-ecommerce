/**
 * Razorpay mode from the key id prefix: rzp_test_ = test mode, rzp_live_ = live.
 * Used only to tell the owner which mode the store is in. The key itself is never returned.
 */
export type PaymentMode = "test" | "live" | "unset";

export function paymentMode(keyId?: string | null, keySecret?: string | null): PaymentMode {
  const id = String(keyId || "").trim();
  if (!id || !String(keySecret || "").trim()) return "unset";
  if (id.startsWith("rzp_live_")) return "live";
  return "test";
}
