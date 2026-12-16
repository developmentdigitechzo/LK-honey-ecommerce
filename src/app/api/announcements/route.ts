import { NextResponse } from "next/server";
import { activeAnnouncements } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ success: true, ...(await activeAnnouncements()) }, { headers: { "Cache-Control": "public, max-age=60" } });
}
