import type { NextRequest } from "next/server";
import { getCustomerSession } from "./session";
import { getCustomerByIdFromDb } from "./customers-store";
import { normalizeIndianNumber } from "./whatsapp";

/** The signed-in customer (or null) with a normalised WhatsApp number when she has one. */
export async function currentCustomer(req: NextRequest): Promise<{ id: string; name?: string; email?: string; phone: string | null } | null> {
  const s = getCustomerSession(req);
  if (!s) return null;
  const c = await getCustomerByIdFromDb(s.sub).catch(() => null);
  if (!c) return null;
  return { id: c.id, name: c.name, email: c.email, phone: c.phone ? normalizeIndianNumber(c.phone) || null : null };
}
