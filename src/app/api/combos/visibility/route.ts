import { NextRequest, NextResponse } from "next/server";
import { getCombosVisible, setCombosVisible } from "@/lib/combos-visibility";

export const dynamic = "force-dynamic";

// Public read (middleware allows GET); write is admin-only (falls under the /api/combos catalog rule).
export async function GET() {
  return NextResponse.json({ success: true, visible: await getCombosVisible() });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (typeof body.visible !== "boolean") {
      return NextResponse.json({ success: false, error: "`visible` must be true or false" }, { status: 400 });
    }
    await setCombosVisible(body.visible);
    return NextResponse.json({ success: true, visible: body.visible });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to update" }, { status: 500 });
  }
}
