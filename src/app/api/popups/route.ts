import { NextRequest, NextResponse } from "next/server";
import { activePopups, trackPopup } from "@/lib/site-content";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ success: true, popups: await activePopups() }, { headers: { "Cache-Control": "public, max-age=60" } });
}

// POST { id, event: "view" | "convert" } — anonymous counters for the admin panel
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "popup-track", 30, 10 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json();
    if (b?.event === "view" || b?.event === "convert") await trackPopup(String(b.id || ""), b.event);
  } catch {}
  return NextResponse.json({ success: true });
}
