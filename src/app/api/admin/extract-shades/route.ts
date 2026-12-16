import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { geminiGenerate, isGeminiConfigured } from "@/lib/gemini";
import { isOpenAiConfigured, openaiGenerate } from "@/lib/openai";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

async function loadImageAsBase64(imageUrl: string): Promise<{ mimeType: string; data: string }> {
  const raw = (imageUrl || "").trim();
  if (!raw) throw new Error("Image URL is required");

  if (raw.startsWith("/")) {
    const safeRel = path.normalize(raw).replace(/^(\.\.[\/\\])+/, "");
    const absPath = path.join(process.cwd(), "public", safeRel);
    if (!fs.existsSync(absPath)) {
      throw new Error("Image file not found on server");
    }
    const ext = path.extname(absPath).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || "image/jpeg";
    const data = fs.readFileSync(absPath).toString("base64");
    return { mimeType, data };
  }

  if (/^https?:\/\//i.test(raw)) {
    const res = await fetch(raw, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Could not fetch image (${res.status})`);
    const mimeType = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    const buf = Buffer.from(await res.arrayBuffer());
    return { mimeType, data: buf.toString("base64") };
  }

  throw new Error("Unsupported image URL format");
}

export async function POST(req: NextRequest) {
  try {
    if (!isOpenAiConfigured() && !isGeminiConfigured()) {
      return NextResponse.json(
        { success: false, error: "OPENAI_API_KEY (or GEMINI_API_KEY) is not configured in .env" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const imageUrl = String(body?.imageUrl || "").trim();
    const { mimeType, data } = await loadImageAsBase64(imageUrl);

    const prompt = `Look at this hijab / fabric shade card image.
Extract every colour shade shown in the image in reading order (top to bottom, left to right).
For each shade, return:
- "name": the exact shade name written on the fabric (or a clear descriptive colour name if none is printed)
- "hex": accurate 6-digit hex color code (#RRGGBB) sampled from that fabric's colour.

Return ONLY a JSON array of objects: [{"name": "...", "hex": "#..."}]`;

    const rawText = isOpenAiConfigured()
      ? await openaiGenerate(prompt, { json: true, maxTokens: 1500, images: [{ mimeType, data }] })
      : await geminiGenerate(prompt, { json: true, maxTokens: 1500, images: [{ mimeType, data }] });

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.shades) ? parsed.shades : [];

    const shades = list
      .map((item: any) => ({
        name: String(item?.name || "").trim(),
        hex: /^#[0-9a-f]{6}$/i.test(String(item?.hex || "").trim())
          ? String(item.hex).trim().toUpperCase()
          : "#8E6B8A",
      }))
      .filter((s: { name: string; hex: string }) => s.name.length > 0);

    if (shades.length === 0) {
      return NextResponse.json(
        { success: false, error: "No shades could be detected in this image." },
        { status: 422 }
      );
    }

    return NextResponse.json({ success: true, shades });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to extract shades" },
      { status: 500 }
    );
  }
}
