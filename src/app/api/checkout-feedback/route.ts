import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { kvPut, newId } from "@/lib/kv-store";

export const dynamic = "force-dynamic";

/** Stored in the document store (Postgres `lk_kv`, collection "checkout_feedback"; JSON file only without a database). */
const COLLECTION = "checkout_feedback";

// POST /api/checkout-feedback -> store why a shopper left checkout (no personal data)
export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(req, "checkout-feedback", 10, 60 * 60_000);
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    }

    const reasons = Array.isArray(body.reasons)
      ? body.reasons.filter((r: unknown) => typeof r === "string").map((r: string) => r.slice(0, 120)).slice(0, 10)
      : [];
    const other = typeof body.other === "string" ? body.other.slice(0, 300) : "";

    if (reasons.length === 0 && !other) {
      return NextResponse.json({ success: true, skipped: true });
    }

    await kvPut(COLLECTION, {
      id: newId("fb-"),
      reasons,
      other,
      cartTotal: Math.max(0, Math.min(10_000_000, Number(body.cartTotal) || 0)),
      itemCount: Math.max(0, Math.min(1000, Math.floor(Number(body.itemCount) || 0))),
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("POST /api/checkout-feedback error:", error);
    return NextResponse.json({ success: false, error: "Could not save feedback." }, { status: 500 });
  }
}
