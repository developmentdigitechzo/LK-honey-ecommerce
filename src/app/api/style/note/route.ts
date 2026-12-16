import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { OCCASION_PHRASE, FEELS, LOOKS } from "@/lib/style-intel";

export const dynamic = "force-dynamic";

/**
 * POST /api/style/note { occasion, feel, look, undertone?, picks: [product names] }
 * Two warm lines from the "stylist". Uses Claude (ANTHROPIC_API_KEY) or Gemini (GEMINI_API_KEY) when set,
 * otherwise a hand-written template. Only quiz answers + product names are sent — no personal data.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "style-note", 15, 10 * 60_000);
  if (limited) return limited;
  let b: any = {};
  try {
    b = await req.json();
  } catch {}
  const occ = (OCCASION_PHRASE as Record<string, string>)[b.occasion] || "every day";
  const feel = FEELS.find((f) => f.key === b.feel)?.label.toLowerCase() || "comfortable";
  const look = LOOKS.find((l) => l.key === b.look)?.label.toLowerCase() || "classic";
  const picks: string[] = (Array.isArray(b.picks) ? b.picks : []).slice(0, 3).map((s: any) => String(s).slice(0, 60));
  const tone = ["warm", "cool", "neutral"].includes(b.undertone) ? b.undertone : null;
  const fallback = `For ${occ}, you wanted something ${feel} with a ${look} look${tone ? ` that flatters your ${tone} undertone` : ""}. ${picks[0] ? `Start with the ${picks[0]} — ` : ""}pair it with a pin set so it stays perfect all day.`;

  const prompt = `You are Zuhi, a warm hijab stylist for a premium boutique in Coimbatore, India. Write exactly 2 short sentences (max 45 words total) recommending these hijabs: ${picks.join(", ") || "our bestsellers"}. Occasion: ${occ}. She wants: ${feel}, ${look}.${tone ? ` Skin undertone: ${tone}.` : ""} Friendly, modest, no emojis, no prices, no medical or religious claims.`;
  try {
    if (process.env.OPENAI_API_KEY?.trim()) {
      const { openaiGenerate } = await import("@/lib/openai");
      const text = (await openaiGenerate(prompt, { maxTokens: 120 })).trim();
      if (text) return NextResponse.json({ success: true, note: text.slice(0, 400), by: "openai" });
    } else if (process.env.ANTHROPIC_API_KEY) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.CHAT_MODEL || "claude-haiku-5-5", max_tokens: 120, messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(8000),
      });
      const j = await r.json();
      const text = j?.content?.[0]?.text?.trim();
      if (text) return NextResponse.json({ success: true, note: text.slice(0, 400), by: "claude" });
    } else if (process.env.GEMINI_API_KEY) {
      const { geminiGenerate } = await import("@/lib/gemini");
      const text = (await geminiGenerate(prompt, { maxTokens: 120 })).trim();
      if (text) return NextResponse.json({ success: true, note: text.slice(0, 400), by: "gemini" });
    }
  } catch {}
  return NextResponse.json({ success: true, note: fallback, by: "template" });
}
