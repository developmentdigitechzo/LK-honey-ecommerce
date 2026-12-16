import { NextRequest, NextResponse } from "next/server";
import {
  getCustomersFromDb,
  getCustomerByIdFromDb,
  getCustomerByIdentifierFromDb,
  addCustomerToDb,
  updateCustomerInDb,
  deleteCustomerFromDb,
  stripPassword,
} from "@/lib/customers-store";
import {
  CUSTOMER_COOKIE,
  createToken,
  cookieOptions,
  getAdminSession,
  getCustomerSession,
} from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// GET /api/customers
//   ?lookup=<email|phone>  -> public, answers ONLY whether an account exists (no personal data)
//   ?id=<id>               -> admin, or the customer themself
//   (no params)            -> admin only: full list (never includes passwords)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const lookup =
      searchParams.get("lookup") ||
      searchParams.get("identifier") ||
      searchParams.get("email") ||
      searchParams.get("phone");

    if (lookup) {
      // Stops people from enumerating accounts: 30 lookups per IP per 10 minutes
      const limited = rateLimit(req, "customer-lookup", 30, 10 * 60_000);
      if (limited) return limited;

      const customer = await getCustomerByIdentifierFromDb(lookup);
      return NextResponse.json({
        success: true,
        exists: !!customer,
        customer: customer
          ? {
              name: customer.name || "",
              email: customer.email || "",
              phone: customer.phone || "",
              address: customer.address || "",
            }
          : null,
      });
    }

    const isAdmin = !!getAdminSession(req);

    if (id) {
      const session = getCustomerSession(req);
      if (!isAdmin && session?.sub !== id) {
        return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
      }
      const customer = await getCustomerByIdFromDb(id);
      if (!customer) {
        return NextResponse.json({ success: false, error: "Customer not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, customer: stripPassword(customer) });
    }

    if (!isAdmin) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const customers = (await getCustomersFromDb()).map(stripPassword);
    const stats = {
      total: customers.length,
      active: customers.filter((c) => c.status === "Active").length,
      vip: customers.filter((c) => c.status === "VIP").length,
      newCount: customers.filter((c) => c.status === "New").length,
    };

    return NextResponse.json({ success: true, customers, stats });
  } catch (error: any) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json({ success: false, error: "Could not load customers." }, { status: 500 });
  }
}

// POST /api/customers -> Register a new customer and sign them in
export async function POST(req: NextRequest) {
  try {
    // 10 sign-ups per IP per hour
    const limited = rateLimit(req, "customer-register", 10, 60 * 60_000);
    if (limited) return limited;

    const body = await req.json();

    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ success: false, error: "Full name is required." }, { status: 400 });
    }
    if (!body.email || typeof body.email !== "string" || !body.email.trim()) {
      return NextResponse.json({ success: false, error: "Email address is required." }, { status: 400 });
    }
    if (!body.password || typeof body.password !== "string" || body.password.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const result = await addCustomerToDb({
      name: body.name.slice(0, 150),
      email: body.email,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      password: body.password,
      address: typeof body.address === "string" ? body.address.slice(0, 500) : undefined,
    });

    if (!result.success || !result.customer) {
      // Existing accounts are NOT returned (that would sign anyone in as them): ask them to log in instead
      const exists = !!result.error && result.error.toLowerCase().includes("already exists");
      return NextResponse.json({ success: false, error: result.error, existed: exists }, { status: exists ? 409 : 400 });
    }

    // Welcome series on WhatsApp (only sends if she ticked consent; stops by itself once she orders)
    if (result.customer.phone) {
      const { upsertContact } = await import("@/lib/contacts");
      const { emitEvent } = await import("@/lib/automations");
      await upsertContact({ phone: result.customer.phone, name: result.customer.name, email: result.customer.email, optIn: body.waOptIn === true, source: "signup" }).catch(() => null);
      emitEvent("customer_registered", { phone: result.customer.phone, name: result.customer.name, email: result.customer.email, refId: `reg-${result.customer.id}` }).catch(() => {});
    }

    const res = NextResponse.json({ success: true, customer: stripPassword(result.customer) }, { status: 201 });
    res.cookies.set(
      CUSTOMER_COOKIE,
      createToken("customer", result.customer.id, result.customer.email),
      cookieOptions("customer")
    );
    return res;
  } catch (error: any) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json({ success: false, error: "Could not create the account." }, { status: 500 });
  }
}

// PUT /api/customers -> admin may edit anything except the password; a customer may edit only their own profile
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: "Customer ID is required." }, { status: 400 });
    }

    const isAdmin = !!getAdminSession(req);
    const session = getCustomerSession(req);
    if (!isAdmin && session?.sub !== body.id) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const updates: Record<string, unknown> = {};
    for (const key of ["name", "phone", "address"] as const) {
      if (typeof body[key] === "string") updates[key] = body[key].slice(0, 500);
    }
    if (isAdmin && typeof body.status === "string") updates.status = body.status;

    const updated = await updateCustomerInDb(body.id, updates as any);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, customer: stripPassword(updated) });
  } catch (error: any) {
    console.error("PUT /api/customers error:", error);
    return NextResponse.json({ success: false, error: "Could not update the customer." }, { status: 500 });
  }
}

// DELETE /api/customers?id=... -> admin only (enforced by middleware)
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Customer ID is required." }, { status: 400 });
    }

    const deleted = await deleteCustomerFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Customer deleted successfully." });
  } catch (error: any) {
    console.error("DELETE /api/customers error:", error);
    return NextResponse.json({ success: false, error: "Could not delete the customer." }, { status: 500 });
  }
}
