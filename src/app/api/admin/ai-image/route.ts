import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { isOpenAiConfigured, openaiGenerateImage, OpenAiImagePart } from "@/lib/openai";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

function parseDataUrl(url: string): OpenAiImagePart | undefined {
  const m = String(url || "").match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!m) return undefined;
  return { mimeType: m[1], data: m[2] };
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  if (!getAdminSession(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }
  if (!isOpenAiConfigured()) {
    return NextResponse.json(
      { success: false, error: "OPENAI_API_KEY is not configured in .env." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const userPrompt = String(body.prompt || "").trim();
    const productName = String(body.name || "").trim();
    const image = parseDataUrl(body.image || "");

    if (!image && !userPrompt) {
      return NextResponse.json(
        { success: false, error: "Upload a product image or enter a prompt first." },
        { status: 400 }
      );
    }

    const basePrompt =
      userPrompt ||
      "Create a clean e-commerce product photograph of this exact jar or pack on a plain light background in soft natural studio lighting. Keep the exact label, lid, jar shape and colours from the reference photo. Do not add or change any text, claims, certification marks or logos.";

    const fullPrompt = productName
      ? `${basePrompt}\nProduct name: ${productName}. Keep the product exactly as in the reference photo. No added text or watermarks.`
      : `${basePrompt}\nKeep the product exactly as in the reference photo. No added text or watermarks.`;

    const result = await openaiGenerateImage(fullPrompt, image);
    return NextResponse.json({
      success: true,
      image: result.dataUrl,
      mimeType: result.mimeType,
      note: result.text || "",
    });
  } catch (err: any) {
    console.error("AI image generation error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Could not generate AI image." },
      { status: 500 }
    );
  }
}
