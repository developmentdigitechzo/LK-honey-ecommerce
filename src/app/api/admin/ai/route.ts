import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { geminiGenerate, parseJsonLoose, type GeminiImagePart } from "@/lib/gemini";
import { isOpenAiConfigured, openaiGenerate } from "@/lib/openai";
import { VARIABLES, validateTemplate } from "@/lib/wa-templates";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const BRAND = "Zuhi Hijabs — a premium hijab boutique in Coimbatore, India (tagline: Unique Trend). Warm, feminine, respectful voice. Products: modal, jersey, chiffon, georgette, satin/silk, instant and printed hijabs, pins, underscarves, gift hampers.";

/**
 * POST /api/admin/ai
 *  { kind: "template", goal, category, language } → WhatsApp template draft
 *  { kind: "blog", topic, keywords }               → blog post draft (markdown) + SEO fields
 * Only brand/product text is sent to the AI — never customer data.
 */
export async function POST(req: NextRequest) {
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
      const warning = validateTemplate({ ...draft, buttonUrl: draft.buttonText ? "https://zuhihijabs.in/shop" : undefined });
      await logAudit(req, "AI drafted WhatsApp template", draft.key);
      return NextResponse.json({ success: true, draft, warning });
    }
    if (b.kind === "blog") {
      const topic = String(b.topic || "").slice(0, 200);
      if (topic.length < 5) return NextResponse.json({ success: false, error: "Enter a blog topic." }, { status: 400 });
      const prompt = `${BRAND}
Write a helpful, original blog post for the Zuhi Hijabs website.
Topic: ${topic}
Target keywords: ${String(b.keywords || "").slice(0, 200) || "choose 2-3 natural ones"}
Rules: 700-1000 words, Markdown with ## and ### headings, short paragraphs, practical tips, no invented statistics, studies or customer quotes,
mention Zuhi products naturally at most twice, end with a soft call to action to shop or chat on WhatsApp.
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
Write e-commerce product copy and SEO metadata for ONE product sold by Zuhi Hijabs.
The store also sells items that are NOT hijabs (handbags, accessories, pins, abayas, gift hampers, etc.).
First decide what this product actually is from the product name and the photo. Write ONLY about that item type.
Never call it a hijab, and never mention drape, fall or fabric opacity, unless the product really is a hijab or scarf.
${name ? `Product name: ${name}` : "No product name given yet — inspect the uploaded photo and create an appealing, accurate product name (e.g. colour + fabric/style)."}
${category ? `Selected category (may be just the default and wrong; ignore it if it does not fit the product): ${category}` : ""}
${categories.length ? `Available categories: ${categories.join(", ")}` : ""}
${images.length ? "Use the attached product photo to accurately describe what the item is, its colour, material, finish and styling." : ""}
Rules:
- Warm, refined, trustworthy boutique tone (no hype, no fake claims, no invented prices).
- description: 2-3 clear sentences (160-320 characters) covering the features that matter for this item type (e.g. for a bag: material, size/compartments, strap, occasions; for a hijab: fabric feel, comfort, drape, occasions).
- keyPoints: 4 concise bullet points (3-7 words each).
- metaTitle: max 60 characters, include product name and "Zuhi Hijabs" (the store name).
- category: pick the available category that fits this item type; if none fits, return empty.
- metaDescription: max 155 characters, natural SEO summary.
Return JSON: {"name": "...", "category": "exact match from available categories or empty", "description": "...", "keyPoints": ["...", "...", "...", "..."], "metaTitle": "...", "metaDescription": "..."}`;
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
        const cleanName = name || "Zuhi Boutique Product";
        const catLabel = category || "our collection";
        const matchedCat =
          categories.find((c: string) => cleanName.toLowerCase().includes(c.toLowerCase().split(" ")[0])) ||
          category ||
          "";
        draft = {
          name: name || cleanName,
          category: matchedCat,
          description: `${cleanName} from Zuhi Hijabs, chosen for quality, a refined finish and everyday elegance. Easy to style for daily wear, workdays and special occasions.`,
          keyPoints: [
            "Handpicked boutique quality",
            "Refined, elegant finish",
            "Easy to style every day",
            "Delivered across India",
          ],
          metaTitle: `${cleanName} | Zuhi Hijabs`.slice(0, 60),
          metaDescription: `Shop ${cleanName} in ${catLabel} at Zuhi Hijabs. Boutique quality, delivered across India.`.slice(0, 155),
        };
      }
      await logAudit(req, "AI drafted product details", draft.name || name || "from image");
      return NextResponse.json({ success: true, draft, fallback: !draft });
    }
    return NextResponse.json({ success: false, error: "Unknown request" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message || "AI request failed" }, { status: 502 });
  }
}
