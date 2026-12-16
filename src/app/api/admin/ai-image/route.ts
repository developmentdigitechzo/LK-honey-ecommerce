import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { isOpenAiConfigured, openaiGenerateImage, OpenAiImagePart } from "@/lib/openai";

export const dynamic = "force-dynamic";

function parseDataUrl(url: string): OpenAiImagePart | undefined {
  const m = String(url || "").match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!m) return undefined;
  return { mimeType: m[1], data: m[2] };
}

export async function POST(req: NextRequest) {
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
      "Create a clean, luxury e-commerce boutique product photograph of this exact hijab worn gracefully by a modest female model in soft warm natural studio lighting, soft pastel cream background, keeping the exact fabric colour, texture, and pattern.";

    const fullPrompt = productName
      ? `${basePrompt}\nProduct name: ${productName}. Keep the exact fabric colour and pattern from the reference photo. No text or watermarks.`
      : `${basePrompt}\nKeep the exact fabric colour and pattern from the reference photo. No text or watermarks.`;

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
