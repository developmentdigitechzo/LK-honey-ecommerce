import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  getSubscribersFromDb,
  addSubscriberToDb,
  deleteSubscriberFromDb,
  isSmtpConfiguredFromDb,
} from "@/lib/subscribers-store";
import { requireAdmin, getVerifiedAdmin } from "@/lib/admin-guard";
import { readJsonObject, badRequest, serverError, isValidEmail } from "@/lib/http";

/** Where a signup came from. Anything else is rejected ("admin" only from a signed-in admin). */
const PUBLIC_SOURCES = ["footer", "community_banner", "checkout", "home", "popup"];

export const dynamic = "force-dynamic";

// GET /api/subscribers -> List subscribers + statistics
export async function GET(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;
    const subscribers = await getSubscribersFromDb();
    const stats = {
      total: subscribers.length,
      active: subscribers.filter((s) => s.status === "Active").length,
      unsubscribed: subscribers.filter((s) => s.status === "Unsubscribed").length,
      fromFooter: subscribers.filter((s) => s.source === "footer").length,
      fromBanner: subscribers.filter((s) => s.source === "community_banner").length,
    };
    const smtpConfigured = await isSmtpConfiguredFromDb();
    return NextResponse.json({ success: true, subscribers, stats, smtpConfigured });
  } catch (error: any) {
    return serverError("GET /api/subscribers", error);
  }
}

// POST /api/subscribers -> Subscribe new email from storefront or admin
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "subscribe", 10, 60 * 60_000);
    if (limited) return limited;

    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    if (!isValidEmail(body.email)) return badRequest("Please enter a valid email address.");
    const email = String(body.email).trim();
    const source = body.source === undefined || body.source === "" ? "footer" : body.source;
    const allowed = PUBLIC_SOURCES.includes(source) || (source === "admin" && !!(await getVerifiedAdmin(req)));
    if (typeof source !== "string" || !allowed) return badRequest("Invalid signup source.");

    const result = await addSubscriberToDb(email, source as Parameters<typeof addSubscriberToDb>[1]);

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        message: result.message,
        subscriber: result.subscriber,
        isDuplicate: result.isDuplicate,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return serverError("POST /api/subscribers", error);
  }
}

// DELETE /api/subscribers?id=... -> Delete subscriber
export async function DELETE(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Subscriber ID is required." },
        { status: 400 }
      );
    }

    const deleted = await deleteSubscriberFromDb(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Subscriber not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: "Subscriber removed successfully." });
  } catch (error: any) {
    return serverError("DELETE /api/subscribers", error);
  }
}
