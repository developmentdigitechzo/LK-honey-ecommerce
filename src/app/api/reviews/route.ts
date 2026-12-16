import { NextRequest, NextResponse } from "next/server";
import {
  getReviewsFromDb,
  addReviewToDb,
  deleteReviewFromDb,
  updateReviewInDb,
  setReviewMeta,
  withReviewMeta,
} from "@/lib/reviews-store";
import { rateLimit } from "@/lib/rate-limit";
import { getVerifiedAdmin, requireAdmin, roleAllows } from "@/lib/admin-guard";
import { roleOf } from "@/lib/permissions";
import { readJsonObject } from "@/lib/http";
import { getOrderByIdFromDb } from "@/lib/orders-store";

/**
 * "Verified purchase" is only ever true when it is tied to a real, non-cancelled order we can look up.
 * A client-supplied `verified: true` on its own is ignored.
 */
async function verifiedOrderId(body: Record<string, any>): Promise<string | null> {
  const raw = typeof body.verifiedOrderId === "string" ? body.verifiedOrderId.trim() : "";
  if (!raw || raw.length > 40) return null;
  try {
    const order = await getOrderByIdFromDb(raw);
    return order && order.status !== "Cancelled" ? order.id : null;
  } catch {
    return null;
  }
}

/** A signed-in, non-revoked admin whose role may manage reviews ("inbox"). */
async function isReviewAdmin(req: NextRequest, method: string): Promise<boolean> {
  const s = await getVerifiedAdmin(req);
  return !!s && roleAllows(roleOf(s.adminRole), "inbox", method);
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    // Visitors only ever see approved reviews; admins may filter by any status
    const status = (await isReviewAdmin(request, "GET")) ? searchParams.get("status") || undefined : "approved";

    let reviews = await getReviewsFromDb(status);
    if (status !== "approved" || (await isReviewAdmin(request, "GET"))) reviews = await withReviewMeta(reviews);
    return NextResponse.json({ success: true, reviews });
  } catch (error: any) {
    console.error("GET /api/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await isReviewAdmin(request, "POST");

    if (!isAdmin) {
      // 5 reviews per IP per hour
      const limited = rateLimit(request, "review-submit", 5, 60 * 60_000);
      if (limited) return limited;
    }

    const parsed = await readJsonObject(request);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    if (!body.name || !body.comment || typeof body.name !== "string" || typeof body.comment !== "string") {
      return NextResponse.json(
        { success: false, error: "Name and review comment are required" },
        { status: 400 }
      );
    }

    // Admin-entered reviews must say where they came from (nothing is invented) and always start as pending.
    const source = isAdmin && typeof body.source === "string" ? body.source.trim().slice(0, 100) : "";
    if (isAdmin && !source) {
      return NextResponse.json(
        { success: false, error: "Say where this review came from (WhatsApp, phone, in person...)." },
        { status: 400 }
      );
    }
    const orderId = isAdmin ? await verifiedOrderId(body) : null;

    const created = await addReviewToDb({
      name: body.name.trim().slice(0, 100),
      location: body.location ? String(body.location).trim().slice(0, 100) : undefined,
      rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
      title: body.title ? String(body.title).trim().slice(0, 150) : undefined,
      comment: body.comment.trim().slice(0, 1000),
      productName: body.productName && String(body.productName).trim() ? String(body.productName).trim().slice(0, 150) : undefined,
      // `verified` from the browser is never trusted: only a real order id makes a review verified.
      verified: !!orderId,
      // Nothing goes live on the storefront until an admin approves it.
      status: "pending",
    });
    if (isAdmin) {
      await setReviewMeta({ id: created.id, source, addedByAdmin: true, ...(orderId ? { orderId } : {}) });
      created.source = source;
      created.addedByAdmin = true;
    }

    return NextResponse.json({ success: true, review: created, pending: !isAdmin });
  } catch (error: any) {
    console.error("POST /api/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create review" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const denied = await requireAdmin(request, "inbox");
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Review ID is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteReviewFromDb(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Review not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: "Review deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete review" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const denied = await requireAdmin(request, "inbox");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(request);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const id = body.id;
    // Only these fields can be changed; `verified` needs a real order id (never a bare client flag).
    const updates: Record<string, any> = {};
    if (body.status === "approved" || body.status === "pending") updates.status = body.status;
    if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim().slice(0, 100);
    if (typeof body.comment === "string" && body.comment.trim()) updates.comment = body.comment.trim().slice(0, 1000);
    if (body.productName !== undefined) updates.productName = String(body.productName || "").trim().slice(0, 150);
    if (body.rating !== undefined) updates.rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    if (body.verified === false) updates.verified = false;
    else if (body.verified === true) {
      const orderId = await verifiedOrderId(body);
      if (orderId) updates.verified = true;
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Review ID is required" },
        { status: 400 }
      );
    }

    const updated = await updateReviewInDb(id, updates);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Review not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, review: updated });
  } catch (error: any) {
    console.error("PATCH /api/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update review" },
      { status: 500 }
    );
  }
}
