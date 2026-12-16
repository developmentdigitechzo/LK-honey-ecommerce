import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { runQueueBatches } from "@/lib/automations";

export const dynamic = "force-dynamic";

/**
 * Automation worker trigger (retention + notification messages). The app also runs the worker on its own every
 * minute (instrumentation.ts) where the host keeps it awake; on hosts that sleep idle apps (serverless, cPanel)
 * schedule this URL every 5 minutes, e.g. a cron job:
 *   curl -s -H "x-cron-secret: $CRON_SECRET" https://<your-domain>/api/cron/whatsapp
 * The secret is read from a header only (x-cron-secret, or "Authorization: Bearer" as Vercel Cron sends it),
 * never from the query string (URLs end up in access logs), and compared in constant time.
 */
function secretMatches(given: string | null, secret: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const bearer = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1] || null;
  const given = req.headers.get("x-cron-secret") || bearer;
  if (!secret || !secretMatches(given, secret)) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  const result = await runQueueBatches();
  return NextResponse.json({ success: true, ...result });
}
export const GET = handle;
export const POST = handle;
