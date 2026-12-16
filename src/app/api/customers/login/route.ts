import { NextRequest, NextResponse } from "next/server";
import { parseIdentifier, verifyCustomerCredentialsInDb } from "@/lib/customers-store";
import { CUSTOMER_COOKIE, cookieOptions } from "@/lib/session";
import { customerToken } from "@/lib/customer-session";
import { readJsonObject } from "@/lib/http";
import { rateLimitShared, resetRateLimitShared } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/customers/login -> Validate email/mobile and password, start a customer session
export async function POST(req: NextRequest) {
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const rawId = typeof body.identifier === "string" ? body.identifier : typeof body.email === "string" ? body.email : "";
    const identifier = rawId.trim().slice(0, 254);
    const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";

    if (!identifier) {
      return NextResponse.json(
        { success: false, error: "Please enter your email address or mobile number." },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { success: false, error: "Please enter your password." },
        { status: 400 }
      );
    }

    // 8 attempts per IP + account per 15 minutes. The key is the NORMALISED account identifier
    // (phone -> last 10 digits, email -> lower case), so "+91 98765 00026" and "9876500026" share one counter.
    const pid = parseIdentifier(identifier);
    const throttleKey = pid ? ("email" in pid ? `e:${pid.email}` : `p:${pid.phone10}`) : `raw:${identifier.toLowerCase()}`;
    const limited = await rateLimitShared(req, "customer-login", 8, 15 * 60_000, throttleKey);
    if (limited) return limited;

    const verification = await verifyCustomerCredentialsInDb(identifier, password);

    if (!verification.success || !verification.customer) {
      return NextResponse.json(
        // One message for "no such account" and "wrong password": the response must not reveal which emails are registered.
        { success: false, error: "Incorrect email, mobile number or password. Please check and try again." },
        { status: 401 }
      );
    }

    await resetRateLimitShared(req, "customer-login", throttleKey);

    const res = NextResponse.json({
      success: true,
      message: "Login successful!",
      customer: verification.customer,
    });
    res.cookies.set(CUSTOMER_COOKIE, customerToken(verification.customer), cookieOptions("customer"));
    return res;
  } catch (error: any) {
    console.error("POST /api/customers/login error:", error);
    return NextResponse.json({ success: false, error: "Login failed. Please try again." }, { status: 500 });
  }
}
