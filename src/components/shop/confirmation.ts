/** Hand-off from checkout to the confirmation page (this tab only; nothing sensitive beyond the shopper's own phone). */
export interface ConfirmationData {
  id: string;
  total: number;
  paymentMethod: string;
  /** Phone used on the order, so the confirmation page can show live status via /api/order-status. */
  contact: string;
  items: { name: string; weight?: string; quantity: number }[];
}

const KEY = "lk_last_order";

export function saveConfirmation(d: ConfirmationData) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(d));
  } catch {}
}

export function readConfirmation(id: string): ConfirmationData | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(KEY) || "null");
    return d && d.id === id ? (d as ConfirmationData) : null;
  } catch {
    return null;
  }
}
