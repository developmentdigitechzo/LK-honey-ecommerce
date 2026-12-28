
import OpenAI from "openai";
import { NextResponse } from "next/server";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "AI service is not configured." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const message = body.message;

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
