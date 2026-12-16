import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { removeSubscription, saveSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

// POST { subscription, phone? } – save; POST { unsubscribe: endpoint } – remove
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "push-sub", 10, 60 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (b?.unsubscribe) {
      await removeSubscription(String(b.unsubscribe));
      return NextResponse.json({ success: true });
    }
    await saveSubscription(b?.subscription, b?.phone, req.headers.get("user-agent") || undefined);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message || "Could not subscribe" }, { status: 400 });
  }
}
