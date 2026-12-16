import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/session";
import { stripPassword } from "@/lib/customers-store";
import { getVerifiedCustomer } from "@/lib/customer-session";

export const dynamic = "force-dynamic";

// GET /api/customers/me -> the signed-in customer's own profile (401 when not signed in)
export async function GET(req: NextRequest) {
  const session = getCustomerSession(req);
  if (!session) {
    return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
  }
  const customer = await getVerifiedCustomer(req);
  if (!customer) {
    // deleted account, or the session was revoked (password reset): treat as signed out
    return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ success: true, customer: stripPassword(customer) });
}
