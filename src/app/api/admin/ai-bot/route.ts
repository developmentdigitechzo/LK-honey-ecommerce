import { NextRequest, NextResponse } from "next/server";
import { getBotSettings, handleInbound, listConversations, saveBotSettings } from "@/lib/ai-bot";
import { isGeminiConfigured } from "@/lib/gemini";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    success: true,
    settings: await getBotSettings(),
    providers: { claude: !!process.env.ANTHROPIC_API_KEY, gemini: isGeminiConfigured() },
    conversations: await listConversations(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (b.action === "test") {
      const r = await handleInbound(String(b.phone || "910000000000"), String(b.text || ""), "Test", { simulate: true });
      return NextResponse.json({ success: true, ...r });
    }
    const s = await saveBotSettings(b.settings || {});
    await logAudit(req, "Updated WhatsApp AI replies", `${s.enabled ? "on" : "off"}${s.allowGemini ? ", Gemini allowed" : ""}`);
    return NextResponse.json({ success: true, settings: s });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
