import { NextRequest, NextResponse } from "next/server";
import { getOccasions, saveOccasions, currentOccasion } from "@/lib/occasions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ success: true, occasions: await getOccasions(), current: await currentOccasion() });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const list = await saveOccasions(Array.isArray(b.occasions) ? b.occasions : []);
    await logAudit(req, "Updated occasion calendar", list.map((o) => `${o.name} ${o.date}`).join(", "));
    return NextResponse.json({ success: true, occasions: list });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
