import { NextRequest, NextResponse } from "next/server";
import { getCustomerByIdentifierFromDb, addCustomerToDb } from "@/lib/customers-store";
import { createPasswordReset } from "@/lib/password-resets";
import { sendMail } from "@/lib/mailer";
import { rateLimit } from "@/lib/rate-limit";
import { emailButton, emailShell, esc } from "@/lib/email-layout";
import { BRAND } from "@/config/brand";
import { appBaseUrl } from "@/lib/app-url";
import { readJsonObject } from "@/lib/http";

export const dynamic = "force-dynamic";

const GENERIC_OK = {
  success: true,
  message: "If an account exists for this email, password reset instructions have been sent.",
};

// POST /api/customers/forgot -> emails a one-hour reset link. Always answers the same way (no account enumeration).
export async function POST(req: NextRequest) {
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const rawId = typeof body.identifier === "string" ? body.identifier : typeof body.email === "string" ? body.email : "";
    const identifier = rawId.trim().slice(0, 254);
    if (!identifier) {
      return NextResponse.json(
        { success: false, error: "Please enter your registered email address." },
        { status: 400 }
      );
    }

    // 5 requests per IP + address per hour
    const limited = rateLimit(req, "customer-forgot", 5, 60 * 60_000, identifier.toLowerCase());
    if (limited) return limited;

    let customer = await getCustomerByIdentifierFromDb(identifier);
    if (!customer || !customer.email) return NextResponse.json(GENERIC_OK);

    // Guest shoppers only exist in order history: create their account record so a password can be set
    if (customer.id.startsWith("ord-cust-")) {
      const created = await addCustomerToDb({
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
      });
      if (!created.success || !created.customer) return NextResponse.json(GENERIC_OK);
      customer = created.customer;
    }

    const token = await createPasswordReset(customer.id, customer.email);
    const base = appBaseUrl(req.nextUrl.origin); // never from the Host header in production
    const link = `${base}/login?reset=${token}`;

    await sendMail({
      to: customer.email,
      subject: `Reset your ${BRAND.name} password`,
      html: emailShell({
        title: "Reset your password",
        subtitle: "Password reset",
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi ${esc(customer.name || "there")},</p>
          <p style="margin:0 0 18px;">We received a request to reset the password of your ${esc(BRAND.name)} account. This link works for 1 hour.</p>
          <p style="margin:0 0 22px;">${emailButton(link, "Set a new password")}</p>
          <p style="margin:0;font-size:12px;color:#6b5a45;">If you did not ask for this, you can ignore this email. Your password stays the same.</p>`,
      }),
    });

    return NextResponse.json(GENERIC_OK);
  } catch (error: any) {
    console.error("POST /api/customers/forgot error:", error);
    return NextResponse.json({ success: false, error: "Could not process the request. Please try again." }, { status: 500 });
  }
}
