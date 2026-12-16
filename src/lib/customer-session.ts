import type { Customer } from "@/types";
import { getCustomerSession, createToken } from "./session";
import { getCustomerByIdFromDb } from "./customers-store";

type ReqLike = { cookies: { get(name: string): { value: string } | undefined } };

/**
 * The signed-in customer, re-checked against the store: null when there is no valid session, the account
 * was deleted, or the session predates a password reset (sessionVersion changed).
 */
export async function getVerifiedCustomer(req: ReqLike): Promise<Customer | null> {
  const s = getCustomerSession(req);
  if (!s?.sub) return null;
  const customer = await getCustomerByIdFromDb(s.sub);
  if (!customer) return null;
  if ((Number(customer.sessionVersion) || 0) !== (Number(s.sv) || 0)) return null;
  return customer;
}

/** Session token for a customer, bound to their current sessionVersion. */
export function customerToken(customer: Pick<Customer, "id" | "email" | "sessionVersion">): string {
  return createToken("customer", customer.id, customer.email, { sv: Number(customer.sessionVersion) || 0 });
}
