import { NextRequest, NextResponse } from "next/server";
import { getSpotlightProductFromDb, saveSpotlightProductToDb } from "@/lib/spotlight-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getSpotlightProductFromDb();
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("GET /api/spotlight error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const updated = await saveSpotlightProductToDb(body);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error("POST /api/spotlight error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
