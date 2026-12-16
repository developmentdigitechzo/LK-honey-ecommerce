import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { paymentMode } from "@/lib/admin-payments";

export const dynamic = "force-dynamic";

/** Which payment mode the server is in. Never returns a key, only "test", "live" or "not set up". */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "settings");
  if (denied) return denied;
  return NextResponse.json({ success: true, razorpay: paymentMode(process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET) });
}
