import { NextResponse } from "next/server";
import { currentOccasion } from "@/lib/occasions";

export const dynamic = "force-dynamic";

/** GET /api/occasions/current — the festive theme to show today (Ramadan / Eid …), or null. */
export async function GET() {
  return NextResponse.json({ success: true, occasion: await currentOccasion() });
}
