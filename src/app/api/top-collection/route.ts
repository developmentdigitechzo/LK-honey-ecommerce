import { NextRequest, NextResponse } from "next/server";
import { getTopCollectionFromDb, saveTopCollectionToDb } from "@/lib/top-collection-store";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await getTopCollectionFromDb();
    return NextResponse.json({ success: true, items });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load top collection" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!Array.isArray(body?.items)) {
      return NextResponse.json(
        { success: false, error: "Invalid payload: items array is required" },
        { status: 400 }
      );
    }

    const saved = await saveTopCollectionToDb(body.items);
    logAudit(req, "Updated Top Collection", "4 video slots").catch(() => {});
    return NextResponse.json({ success: true, items: saved });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to save top collection" },
      { status: 500 }
    );
  }
}
