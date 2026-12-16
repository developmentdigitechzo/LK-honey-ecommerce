import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { geminiGenerate, parseJsonLoose, type GeminiImagePart } from "@/lib/gemini";
import { isOpenAiConfigured, openaiGenerate } from "@/lib/openai";
import { VARIABLES, validateTemplate } from "@/lib/wa-templates";
import { logAudit } from "@/lib/audit";
import { BRAND as BRAND_CONFIG } from "@/config/brand";
import { publicSiteUrl } from "@/lib/whatsapp";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

/** Brand context for the AI writer: only facts from src/config/brand.ts, never invented ones. */
const BRAND = `${BRAND_CONFIG.name}, a small honey brand from ${BRAND_CONFIG.contact.city}, ${BRAND_CONFIG.contact.state}, India. Warm, plain, trustworthy voice.
Hard rules for everything you write: do NOT make health, medical, nutritional or "cures/boosts immunity" claims; do NOT claim organic, raw, pure, unprocessed, certified, lab-tested, FSSAI or any certification; do NOT state prices, stock, delivery times, origins or sourcing details unless they are given to you below; no invented statistics, studies, reviews or customer quotes.`;

/**
 * POST /api/admin/ai
 *  { kind: "template", goal, category, language } → WhatsApp template draft
 *  { kind: "blog", topic, keywords }               → blog post draft (markdown) + SEO fields
 * Only brand/product text is sent to the AI — never customer data.
 */
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "blog");
  if (denied) return denied;
  const limited = rateLimit(req, "ai-writer", 20, 10 * 60_000);
  if (limited) return limited;
  try {
    const b = await req.json();
    if (b.kind === "template") {
      const goal = String(b.goal || "").slice(0, 400);
      if (goal.length < 8) return NextResponse.json({ success: false, error: "Describe what the message should do." }, { status: 400 });
      const lang = b.language === "ta" ? "Tamil (simple, friendly Tamil script)" : "English";
      const vars = VARIABLES.map((v) => `{{${v.key}}} = ${v.label}`).join("; ");
      const prompt = `${BRAND}
Write ONE WhatsApp Business ${b.category === "UTILITY" ? "UTILITY (transactional, no promotion)" : "MARKETING"} message template in ${lang}.
Goal: ${goal}
Rules: 160-450 characters; personal, not salesy; at most one emoji; use only these variables where useful: ${vars};
never start or end the body with a variable; no prices or dates you were not given; ${b.category === "UTILITY" ? "no discounts or promotional wording" : "do not add an unsubscribe line (the footer has it)"}.
Return JSON: {"key": "snake_case_name_max_40_chars", "body": "...", "buttonText": "max 20 chars or empty"}`;
      const draft = parseJsonLoose<{ key: string; body: string; buttonText?: string }>(await geminiGenerate(prompt, { json: true }));
      draft.key = String(draft.key || "ai_draft").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40);
      const warning = validateTemplate({ ...draft, buttonUrl: draft.buttonText ? `${publicSiteUrl()}/shop` : undefined });
      await logAudit(req, "AI drafted WhatsApp template", draft.key);
      return NextResponse.json({ success: true, draft, warning });
    }
    if (b.kind === "blog") {
      const topic = String(b.topic || "").slice(0, 200);
      if (topic.length < 5) return NextResponse.json({ success: false, error: "Enter a blog topic." }, { status: 400 });
      const prompt = `${BRAND}
Write a helpful, original blog post for the ${BRAND_CONFIG.name} website.
Topic: ${topic}
Target keywords: ${String(b.keywords || "").slice(0, 200) || "choose 2-3 natural ones"}
Rules: 700-1000 words, Markdown with ## and ### headings, short paragraphs, practical tips, no invented statistics, studies or customer quotes,
mention ${BRAND_CONFIG.shortName} products naturally at most twice, end with a soft call to action to shop or chat on WhatsApp.
Return JSON: {"title": "...", "slug": "kebab-case", "excerpt": "max 160 chars", "metaTitle": "max 60 chars", "metaDescription": "max 155 chars", "content": "markdown"}`;
      const rawBlog = isOpenAiConfigured()
        ? await openaiGenerate(prompt, { json: true, maxTokens: 3000 })
        : await geminiGenerate(prompt, { json: true, maxTokens: 3000 });
      const draft = parseJsonLoose(rawBlog);
      await logAudit(req, "AI drafted blog post", topic);
      return NextResponse.json({ success: true, draft });
    }
    if (b.kind === "product") {
      const name = String(b.name || "").trim().slice(0, 150);
      const category = String(b.category || "").trim().slice(0, 100);
      const categories = Array.isArray(b.categories)
        ? b.categories.map((c: any) => String(c).trim()).filter(Boolean).slice(0, 30)
        : [];
      const rawImage = typeof b.imageBase64 === "string" ? b.imageBase64 : "";
      const images: GeminiImagePart[] = [];
      const match = rawImage.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
      if (match && match[2].length <= 6_000_000) {
        images.push({ mimeType: match[1].toLowerCase(), data: match[2] });
      }
      if (name.length < 2 && images.length === 0) {
        return NextResponse.json(
          { success: false, error: "Enter a product name or upload a product photo first." },
          { status: 400 }
        );
      }
      const prompt = `${BRAND}
Write e-commerce product copy and SEO metadata for ONE product sold by ${BRAND_CONFIG.name}.
${name ? `Product name: ${name}` : "No product name given yet: inspect the uploaded photo and suggest a short, plain, accurate product name."}
${category ? `Selected category (may be just the default and wrong; ignore it if it does not fit the product): ${category}` : ""}
${categories.length ? `Available categories: ${categories.join(", ")}` : ""}
${images.length ? "Use the attached product photo only to describe what is visible (jar/pack, colour, size). Do not read claims off the label as facts." : ""}
Rules:
- Plain, warm, honest tone. No hype. Follow the hard rules above (no health claims, no certifications, no prices).
- description: 2-3 clear sentences (160-320 characters) about taste, texture, how to use or enjoy it, and pack.
- keyPoints: 4 concise, factual bullet points (3-7 words each) without health or certification claims.
- metaTitle: max 60 characters, include the product name and "${BRAND_CONFIG.shortName}".
- category: pick the available category that fits; if none fits, return empty.
- metaDescription: max 155 characters, natural SEO summary.
Return JSON: {"name": "...", "category": "exact match from available categories or empty", "description": "...", "keyPoints": ["...", "...", "...", "..."], "metaTitle": "...", "metaDescription": "..."}`;
      let fallback = false;
      let draft: {
        name?: string;
        category?: string;
        description?: string;
        keyPoints?: string[];
        metaTitle?: string;
        metaDescription?: string;
      };
      try {
        const raw = isOpenAiConfigured()
          ? await openaiGenerate(prompt, { json: true, maxTokens: 900, images })
          : await geminiGenerate(prompt, { json: true, maxTokens: 900, images });
        draft = parseJsonLoose<typeof draft>(raw);
      } catch {
        // AI unavailable: return a neutral, claim-free starting point for the owner to edit.
        const cleanName = name || "New product";
        fallback = true;
        draft = {
          name: cleanName,
          category: category || "",
          description: `${cleanName} from ${BRAND_CONFIG.name}. Add taste, pack size and how to enjoy it here.`,
          keyPoints: [],
          metaTitle: `${cleanName} | ${BRAND_CONFIG.shortName}`.slice(0, 60),
          metaDescription: `${cleanName} from ${BRAND_CONFIG.name}, ${BRAND_CONFIG.contact.city}.`.slice(0, 155),
        };
      }
      await logAudit(req, "AI drafted product details", draft.name || name || "from image");
      return NextResponse.json({ success: true, draft, fallback });
    }
    return NextResponse.json({ success: false, error: "Unknown request" }, { status: 400 });
  } catch (e: any) {
    console.error("AI writer:", e?.message);
    return NextResponse.json({ success: false, error: "AI request failed. Check GEMINI_API_KEY / OPENAI_API_KEY." }, { status: 502 });
  }
}
