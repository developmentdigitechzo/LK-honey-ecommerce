import { NextRequest, NextResponse } from "next/server";
import { runQueue } from "@/lib/automations";

export const dynamic = "force-dynamic";

/**
 * Automation worker trigger. The app already runs this every 5 minutes on its own (instrumentation.ts);
 * this URL is a backup for hosts that sleep idle apps, e.g. a cPanel cron job:
 *   curl -s -H "x-cron-secret: $CRON_SECRET" https://zuhihijabs.in/api/cron/whatsapp
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("x-cron-secret") || req.nextUrl.searchParams.get("secret");
  if (!secret || given !== secret) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  const result = await runQueue();
  return NextResponse.json({ success: true, ...result });
}
export const GET = handle;
export const POST = handle;
