import { NextRequest, NextResponse } from "next/server";
import { deleteBundleFromDb, getBundlesFromDb, saveBundleToDb } from "@/lib/bundles-store";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const onlyPublished = req.nextUrl.searchParams.get("published") === "true";
    const bundles = await getBundlesFromDb(onlyPublished);
    return NextResponse.json({ success: true, bundles });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to load bundles" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.title || !Number(body?.price)) {
      return NextResponse.json({ success: false, error: "Title and selling price are required." }, { status: 400 });
    }
    const bundle = await saveBundleToDb(body);
    await logAudit(req, "Saved hijab bundle", bundle.title);
    return NextResponse.json({ success: true, bundle });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to save bundle" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, error: "Bundle id required" }, { status: 400 });
    await deleteBundleFromDb(id);
    await logAudit(req, "Deleted hijab bundle", id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to delete bundle" }, { status: 500 });
  }
}
