import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { currentCustomer } from "@/lib/customer-context";
import { saveStyleProfile } from "@/lib/engagement";

export const dynamic = "force-dynamic";

/** POST /api/style/profile { depth, undertone, source } — saves ONLY the tone result (never a photo) for signed-in customers. */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "style-profile", 20, 60 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json();
    if (!["light", "medium", "deep"].includes(b.depth) || !["warm", "cool", "neutral"].includes(b.undertone)) {
      return NextResponse.json({ success: false, error: "Invalid profile" }, { status: 400 });
    }
    const me = await currentCustomer(req);
    if (!me?.phone) return NextResponse.json({ success: true, saved: false });
    await saveStyleProfile(me.phone, b.depth, b.undertone, ["camera", "photo", "manual"].includes(b.source) ? b.source : "manual");
    return NextResponse.json({ success: true, saved: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }
}
