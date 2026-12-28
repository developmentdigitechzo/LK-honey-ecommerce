import OpenAI from "openai";
import { NextResponse } from "next/server";
import { rateLimitShared } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    // Off unless switched on: nothing in the storefront calls it, and an open paid endpoint can be abused.
    if (process.env.AI_CHAT_ENABLED !== "1" || !process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "AI service is not configured." },
        { status: 503 }
      );
    }

    // Public endpoint that costs money per call: limit each visitor.
    const limited = await rateLimitShared(request, "ai-chat", 20, 10 * 60_000);
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    const message = body?.message;

    if (
      typeof message !== "string" ||
      message.trim().length === 0 ||
      message.length > 1000
    ) {
      return NextResponse.json(
        { error: "Please enter a valid message." },
        { status: 400 }
      );
    }

    // Created here, not at module load: the SDK throws without a key and would break the build.
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await openai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions: `
        You are the AI Honey Shopping Assistant for
        LK Honey Products.

        Be friendly, helpful and concise.
        Help customers understand honey products
        and shopping procedures.

        Do not invent product prices, stock,
        ingredients or product benefits.
        Do not make medical claims.
        If you do not know an answer, say so.
        
        For now, you do not have access to the
        live product catalogue. Do not guess
        catalogue information.
      `,
      input: message.trim(),
      max_output_tokens: 400,
    });

    return NextResponse.json({
      reply: response.output_text,
    });
  } catch (error) {
    console.error("AI chat error:", error);

    return NextResponse.json(
      { error: "Unable to process your request. Please try again." },
      { status: 500 }
    );
  }
}
