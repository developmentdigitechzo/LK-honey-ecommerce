import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { catalogToText, collectionHint, liveCatalog as catalogLines } from "@/lib/zuhi-catalog";
import { BRAND, COLLECTIONS, buildSystemPrompt, matchFaq } from "@/lib/zuhi-knowledge";
import { brainAnswer, catalog as brainCatalog, type ChatCtx, type Card } from "@/lib/zuhi-brain";
import { geminiChat, isGeminiConfigured } from "@/lib/gemini";
import { isOpenAiConfigured, openaiChat } from "@/lib/openai";

export const dynamic = "force-dynamic";

/**
 * POST /api/chat  — Zuhi Assist
 * Body: { messages: { role: "user" | "assistant", content: string }[], context?: { productSlug, skin: {depth, undertone}, action } }
 * Reply: { reply, links?, products?: product cards, chips?: next-step buttons }
 *
 * 1. Zuhi Brain (instant, no key): occasion / colour / collection / budget search, in-chat Stylist,
 *    shade advice from the tone saved on her phone, "complete the look" on product pages.
 * 2. With ANTHROPIC_API_KEY set → Claude, grounded on the live catalogue + store knowledge; product links become cards.
 * 3. Otherwise (or on error) → FAQ + product search, then hand-off to the team.
 * Optional env: CHAT_MODEL (default "claude-haiku-5-5").
 */
type Msg = { role: "user" | "assistant"; content: string };

function searchProducts(q: string, products: { name: string; price: number; slug: string; category: string }[]) {
  const words = q.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !["the", "and", "for", "want", "show", "hijab", "hijabs", "need", "have", "any"].includes(w));
  if (!words.length) return [];
  return products
    .map((p) => ({ p, s: words.filter((w) => `${p.name} ${p.category}`.toLowerCase().includes(w)).length }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((x) => x.p);
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "chat", 30, 10 * 60_000);
  if (limited) return limited;

  let messages: Msg[] = [];
  let ctx: ChatCtx = {};
  try {
    const body = await req.json();
    const c = body?.context || {};
    const okSkin = c.skin && ["light", "medium", "deep"].includes(c.skin.depth) && ["warm", "cool", "neutral"].includes(c.skin.undertone);
    const a = c.action;
    ctx = {
      productSlug: typeof c.productSlug === "string" ? c.productSlug.slice(0, 120) : undefined,
      skin: okSkin ? { depth: c.skin.depth, undertone: c.skin.undertone } : null,
      action:
        a && a.type === "stylist"
          ? {
              type: "stylist",
              occasion: ["daily", "office", "festive", "wedding", "travel"].includes(a.occasion) ? a.occasion : undefined,
              feel: ["breathable", "flowy", "no_slip", "quick"].includes(a.feel) ? a.feel : undefined,
              look: ["solid", "print", "shimmer"].includes(a.look) ? a.look : undefined,
            }
          : null,
    };
    messages = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
      .slice(-12)
      .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }
  const last = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  if (!last.trim()) return NextResponse.json({ success: false, error: "Empty message" }, { status: 400 });

  // Interactive Stylist wizard chips still use structured steps; all typed messages go straight to OpenAI first.
  if (ctx.action?.type === "stylist" || !isOpenAiConfigured()) {
    try {
      const b = await brainAnswer(last, ctx);
      if (b) return NextResponse.json({ success: true, source: "zuhi", intent: b.intent, reply: b.reply, links: b.links, products: b.products, chips: b.chips });
    } catch (err: any) {
      console.warn("Zuhi Brain error:", err?.message);
    }
  }

  const products = await catalogLines();
  const catalogText = catalogToText(products, { maxColours: 15 }) + collectionHint(last, products, COLLECTIONS);

  const formatAiReply = async (text: string) => {
    const all = await brainCatalog();
    const slugs: string[] = [];
    for (const m of text.matchAll(/\/product\/([a-z0-9-]+)/g) as IterableIterator<RegExpMatchArray>) {
      if (!slugs.includes(m[1])) slugs.push(m[1]);
    }
    const cards = slugs.map((s) => all.find((p) => p.slug === s)).filter(Boolean).slice(0, 4) as Card[];
    let clean = text.replace(/\*\*([^*]+)\*\*/g, "$1");
    if (cards.length) {
      // Remove markdown links like " - [Link](/product/slug)" or "[Link](/product/slug)" when label is generic; otherwise keep label text.
      clean = clean
        .replace(
          /\s*[-–—]?\s*\[([^\]]+)\]\((?:https?:\/\/[^\s)]*)?\/product\/[a-z0-9-]+\)/gi,
          (_, label: string) => (/^(link|view|here|buy|shop|product|check|click|view product|buy now)$/i.test(label.trim()) ? "" : ` ${label.trim()}`)
        )
        .replace(/\s*\(?(?:https?:\/\/[^\s)]*)?\/product\/[a-z0-9-]+\)?/g, "")
        .replace(/[ \t]*\|(?:[ \t]*\|)+/g, " |")
        .replace(/[ \t]*\|[ \t]*$/gm, "")
        .replace(/[ \t]+\n/g, "\n")
        .trim();
    } else {
      clean = clean.trim();
    }
    return NextResponse.json({ success: true, source: "ai", reply: clean, products: cards });
  };

  if (isOpenAiConfigured()) {
    try {
      const trimmed = messages[0]?.role === "assistant" ? messages.slice(1) : messages;
      const text = await openaiChat(buildSystemPrompt(catalogText), trimmed, { maxTokens: 450 });
      if (text) return await formatAiReply(text);
    } catch (err: any) {
      console.warn("Zuhi Assist OpenAI fallback:", err?.message);
    }
  }

  if (isGeminiConfigured()) {
    try {
      const trimmed = messages[0]?.role === "assistant" ? messages.slice(1) : messages;
      const text = await geminiChat(buildSystemPrompt(catalogText), trimmed, { maxTokens: 450 });
      if (text) return await formatAiReply(text);
    } catch (err: any) {
      console.warn("Zuhi Assist Gemini fallback:", err?.message);
    }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (apiKey) {
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: process.env.CHAT_MODEL || "claude-haiku-5-5",
          max_tokens: 400,
          system: buildSystemPrompt(catalogText),
          messages: messages[0]?.role === "assistant" ? messages.slice(1) : messages,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = (data?.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
        if (text) return await formatAiReply(text);
      } else {
        console.warn("Zuhi Assist AI error", res.status);
      }
    } catch (err: any) {
      console.warn("Zuhi Assist AI fallback:", err?.message);
    }
  }

  // Offline fallback: FAQ + product search
  const faq = matchFaq(last);
  const found = searchProducts(last, products);
  let reply = faq?.answer || "";
  const links = [...(faq?.links || [])];
  let cards: Card[] = [];
  if (found.length) {
    reply += `${reply ? "\n\n" : ""}You might love:`;
    const all = await brainCatalog();
    cards = found.map((f) => all.find((p) => p.slug === f.slug)).filter(Boolean) as Card[];
  }
  if (!reply) {
    reply = `I'm still learning that one 🌸 Our team can answer it right away on WhatsApp (${BRAND.phoneDisplay}), or leave your number and we'll call you back.`;
  }
  return NextResponse.json({
    success: true,
    source: "faq",
    reply,
    links,
    products: cards,
    chips: faq ? [] : [{ label: "✨ Help me choose", action: { type: "stylist" } }],
    handoff: !faq,
  });
}
