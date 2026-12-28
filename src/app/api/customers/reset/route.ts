import { NextRequest, NextResponse } from "next/server";
import { consumePasswordReset, isPasswordResetValid } from "@/lib/password-resets";
import { bumpCustomerSessionVersion, markEmailVerified, setCustomerPassword } from "@/lib/customers-store";
import { readJsonObject } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/customers/reset  { token, password } -> sets a new password using a valid reset token
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "customer-reset", 10, 60 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const token = typeof body.token === "string" ? body.token : "";
    const password = typeof body.password === "string" ? body.password : "";

    // { token, check: true } only tells the page whether to show the form
    if (body.check) {
      return NextResponse.json({ success: await isPasswordResetValid(token) });
    }

    if (password.length < 6 || password.length > 200) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const entry = await consumePasswordReset(token);
    if (!entry) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const ok = await setCustomerPassword(entry.customerId, password);
    if (!ok) {
      return NextResponse.json({ success: false, error: "Account not found." }, { status: 404 });
    }
    // Sign out every existing session of this account (e.g. a stolen cookie stops working)
    await bumpCustomerSessionVersion(entry.customerId);
    // The link was emailed to this address and only its owner could open it: the email is now proven (F-01), so the
    // account may also see orders placed as a guest with that email.
    await markEmailVerified(entry.customerId).catch(() => null);

    return NextResponse.json({ success: true, message: "Password updated. You can now log in." });
  } catch (error: any) {
    console.error("POST /api/customers/reset error:", error);
    return NextResponse.json({ success: false, error: "Could not reset the password." }, { status: 500 });
  }
}
