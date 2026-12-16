import { NextRequest, NextResponse } from "next/server";
import {
  getCampaignsFromDb,
  sendCampaignBroadcastFromDb,
  buildCampaignEmailHtml,
  deleteCampaignFromDb,
} from "@/lib/subscribers-store";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

// GET /api/subscribers/broadcast -> Get all sent campaigns
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const campaigns = await getCampaignsFromDb();
    return NextResponse.json({ success: true, campaigns });
  } catch (error: any) {
    console.error("GET /api/subscribers/broadcast error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/subscribers/broadcast -> Broadcast an email campaign to all active subscribers
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const body = await req.json();

    const {
      subject,
      type = "offer",
      headline,
      couponCode,
      discountValue,
      productName,
      productUrl,
      message,
      previewOnly,
    } = body;

    if (!subject || !subject.trim()) {
      return NextResponse.json(
        { success: false, error: "Email subject is required." },
        { status: 400 }
      );
    }

    if (!message || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Email message content is required." },
        { status: 400 }
      );
    }

    const campaignPayload = {
      subject: subject.trim(),
      type,
      headline: headline?.trim() || undefined,
      couponCode: couponCode?.trim() || undefined,
      discountValue: discountValue?.trim() || undefined,
      productName: productName?.trim() || undefined,
      productUrl: productUrl?.trim() || undefined,
      message: message.trim(),
    };

    // If caller just wants to preview HTML
    if (previewOnly) {
      const html = buildCampaignEmailHtml(campaignPayload);
      return NextResponse.json({ success: true, html });
    }

    // Broadcast to all active subscribers
    const result = await sendCampaignBroadcastFromDb(campaignPayload);

    return NextResponse.json({
      success: true,
      message: `Campaign broadcast successfully delivered to ${result.deliveredCount} active subscriber(s)!`,
      campaign: result.campaign,
      deliveredCount: result.deliveredCount,
    });
  } catch (error: any) {
    console.error("POST /api/subscribers/broadcast error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/subscribers/broadcast?id=xyz -> Delete a broadcast campaign from history
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Campaign ID is required." },
        { status: 400 }
      );
    }

    const deleted = await deleteCampaignFromDb(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Broadcast record not found or already deleted." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Broadcast history record deleted successfully.",
    });
  } catch (error: any) {
    console.error("DELETE /api/subscribers/broadcast error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
