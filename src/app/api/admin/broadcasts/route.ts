import { NextRequest, NextResponse } from "next/server";
import { broadcastStats, cancelBroadcast, listBroadcasts, resolveSegment, saveBroadcast, scheduleBroadcast, SEGMENTS } from "@/lib/broadcasts";
import { countSubscriptions, generateVapidKeys, isPushConfigured, sendPushToAll } from "@/lib/push";
import { getCategoriesFromDb } from "@/lib/categories-store";
import { getLoyaltySettings } from "@/lib/loyalty";
import { actorFrom, logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const [broadcasts, stats, cats, loyalty, subs] = await Promise.all([listBroadcasts(), broadcastStats(), getCategoriesFromDb().catch(() => []), getLoyaltySettings(), countSubscriptions()]);
  return NextResponse.json({
    success: true,
    broadcasts,
    stats,
    segments: SEGMENTS,
    categories: cats.map((c: any) => ({ slug: c.slug, name: c.name })),
    tiers: loyalty.tiers,
    push: { configured: isPushConfigured(), subscribers: subs, priceHint: process.env.WA_MARKETING_PRICE_INR ? Number(process.env.WA_MARKETING_PRICE_INR) : null },
  });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    switch (b.action) {
      case "estimate": {
        const people = await resolveSegment(b.segment || { type: "all" });
        return NextResponse.json({ success: true, count: people.length });
      }
      case "save": {
        const bc = await saveBroadcast(b.broadcast || {}, actorFrom(req).actor);
        return NextResponse.json({ success: true, broadcast: bc });
      }
      case "schedule": {
        const bc = await scheduleBroadcast(String(b.id));
        await logAudit(req, "Scheduled broadcast", `${bc.name} → ${bc.audience} customers (${bc.channel})`);
        return NextResponse.json({ success: true, broadcast: bc });
      }
      case "cancel": {
        const bc = await cancelBroadcast(String(b.id));
        await logAudit(req, "Cancelled broadcast", bc.name);
        return NextResponse.json({ success: true, broadcast: bc });
      }
      case "generate_vapid": {
        await logAudit(req, "Generated web push keys");
        return NextResponse.json({ success: true, keys: generateVapidKeys() });
      }
      case "test_push": {
        const r = await sendPushToAll({ title: String(b.title || "Zuhi Hijabs"), body: String(b.body || "Test notification"), url: b.url || "/" });
        await logAudit(req, "Sent test push", `${r.sent} devices`);
        return r.error ? NextResponse.json({ success: false, error: r.error }, { status: 400 }) : NextResponse.json({ success: true, ...r });
      }
      default:
        return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
