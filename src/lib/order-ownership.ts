import { verifiedEmailOf } from "./customers-store";
import type { Customer, Order } from "@/types";

/**
 * The signed-in customer owns the order: linked by customer id, or placed with the account's email when that email is
 * verified (never by an unverified email, never by phone). Everyone else uses order id + phone/email like a guest.
 */
export function ownedBy(order: Order, me: Pick<Customer, "id" | "email" | "emailVerified" | "provider">): boolean {
  if (order.customerId && order.customerId === me.id) return true;
  const a = (order.customer?.email || "").trim().toLowerCase();
  const b = verifiedEmailOf(me);
  return !!a && !!b && a === b;
}

