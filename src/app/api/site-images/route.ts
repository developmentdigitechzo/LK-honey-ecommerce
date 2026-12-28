import { NextRequest, NextResponse } from "next/server";
import { getSiteImagesFromDb, updateSiteImagesInDb, DEFAULT_SITE_IMAGES } from "@/lib/site-images-store";
import { requireAdmin } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";
import { logAudit } from "@/lib/audit";

/** A site image is a path on this site (/uploads/..., /images/...) or an http(s) URL. Nothing else (no javascript:, data:, //host). */
function validImageUrl(v: unknown): boolean {
  if (typeof v !== "string") return false;
  if (v === "") return true; // clears the image
  if (v.length > 1000 || /[\s<>"']/.test(v)) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const images = await getSiteImagesFromDb();
    return NextResponse.json({
      success: true,
      images,
      defaults: DEFAULT_SITE_IMAGES,
    });
  } catch (error: any) {
    console.error("GET /api/site-images error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch site images", defaults: DEFAULT_SITE_IMAGES },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    const updates = body.images && typeof body.images === "object" && !Array.isArray(body.images) ? body.images : body;

    if (!updates || typeof updates !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid updates format. Expected { images: { ... } }" },
        { status: 400 }
      );
    }

    for (const [key, url] of Object.entries(updates)) {
      if (!(key in DEFAULT_SITE_IMAGES)) {
        return NextResponse.json({ success: false, error: "Unknown image slot." }, { status: 400 });
      }
      if (!validImageUrl(url)) {
        return NextResponse.json({ success: false, error: "The image address must be an uploaded photo or a link starting with http:// or https://." }, { status: 400 });
      }
    }

    const updated = await updateSiteImagesInDb(updates as Record<string, string>);
    await logAudit(req, "Updated site images", Object.entries(updates).map(([k, v]) => `${k}${v ? "" : " (cleared)"}`).join(", "));
    return NextResponse.json({
      success: true,
      images: updated,
      message: "Images updated successfully",
    });
  } catch (error: any) {
    console.error("POST /api/site-images error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update images" },
      { status: 500 }
    );
  }
}
