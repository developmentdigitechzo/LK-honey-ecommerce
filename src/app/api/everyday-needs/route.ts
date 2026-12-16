import { NextRequest, NextResponse } from "next/server";
import {
  getEverydayNeedsFromDb,
  saveEverydayNeedsToDb,
  EverydayNeedsData,
} from "@/lib/everyday-needs-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const data = await getEverydayNeedsFromDb();
    return NextResponse.json(
      { success: true, data },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        },
      }
    );
  } catch (error: any) {
    console.error("GET /api/everyday-needs error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as EverydayNeedsData;

    if (!body || !Array.isArray(body.items)) {
      return NextResponse.json(
        { success: false, error: "Invalid data format. Items array is required." },
        { status: 400 }
      );
    }

    // Which products a card shows is set per product (Admin → Products), not on this page:
    // keep the stored lists so an older copy of this form cannot wipe them.
    const current = await getEverydayNeedsFromDb();
    const items = body.items.map((item) => {
      const stored = current.items.find((c) => c.id === item.id);
      return { ...item, productIds: stored?.productIds ?? item.productIds ?? [] };
    });

    const saved = await saveEverydayNeedsToDb({
      sectionHeading: body.sectionHeading || "Shop by Occasion",
      sectionSubtitle: body.sectionSubtitle || "Find the perfect drape for every moment of your day",
      items,
    });

    if (!saved) {
      return NextResponse.json(
        { success: false, error: "Failed to save everyday needs data." },
        { status: 500 }
      );
    }

    const updatedData = await getEverydayNeedsFromDb();

    return NextResponse.json(
      {
        success: true,
        message: "Everyday needs collection updated successfully!",
        data: updatedData,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        },
      }
    );
  } catch (error: any) {
    console.error("POST /api/everyday-needs error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * PATCH { productId, occasionIds }: sets which Shop by Occasion cards show one product.
 * Used by the "Shop by Occasion" tick boxes on the admin product form.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
    const occasionIds: string[] = Array.isArray(body?.occasionIds) ? body.occasionIds.map(String) : [];
    if (!productId) {
      return NextResponse.json({ success: false, error: "productId is required." }, { status: 400 });
    }

    const current = await getEverydayNeedsFromDb();
    const items = current.items.map((item) => {
      const list = (item.productIds || []).filter((id) => id !== productId);
      if (occasionIds.includes(item.id)) list.push(productId);
      return { ...item, productIds: list };
    });
    await saveEverydayNeedsToDb({ ...current, items });

    return NextResponse.json({ success: true, data: { ...current, items } });
  } catch (error: any) {
    console.error("PATCH /api/everyday-needs error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
