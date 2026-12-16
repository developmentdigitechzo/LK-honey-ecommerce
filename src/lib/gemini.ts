/**
 * Google Gemini (free tier friendly) for admin-side writing help.
 * Env: GEMINI_API_KEY (from aistudio.google.com), optional GEMINI_MODEL (default "gemini-flash-latest").
 *
 * Privacy rule: only product/brand text is ever sent — never customer names, phones or addresses
 * (free-tier prompts may be used by Google to improve its products).
 */
export function isGeminiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export interface GeminiImagePart {
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

async function callGeminiModels(
  contents: any[],
  opts: { json?: boolean; maxTokens?: number; systemInstruction?: string } = {}
): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Add GEMINI_API_KEY to the server environment to use the AI writer.");
  const envModel = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(envModel && envModel !== "gemini-3.8-flash" ? [envModel] : []),
      "gemini-2.0-flash",
      "gemini-flash-latest",
      "gemini-flash-lite-latest",
    ])
  );
  let lastErr = "Gemini request failed";
  for (const model of candidates) {
    const body: any = {
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: opts.maxTokens || 800,
        ...(opts.json ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (opts.systemInstruction) {
      body.systemInstruction = { parts: [{ text: opts.systemInstruction }] };
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("").trim();
      if (text) return text;
      lastErr = "The AI returned an empty answer. Try rephrasing.";
      continue;
    }
    lastErr =
      res.status === 429
        ? "AI free-tier limit reached for now. Try again in a minute."
        : data?.error?.message || `Gemini error ${res.status}`;
    if (res.status !== 503 && res.status !== 404) {
      throw new Error(lastErr);
    }
  }
  throw new Error(lastErr);
}

export async function geminiGenerate(
  prompt: string,
  opts: { json?: boolean; maxTokens?: number; images?: GeminiImagePart[] } = {}
): Promise<string> {
  const parts: any[] = [{ text: prompt }];
  if (opts.images?.length) {
    for (const img of opts.images) {
      if (img?.data && img?.mimeType) {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      }
    }
  }
  return callGeminiModels([{ role: "user", parts }], opts);
}

export async function geminiChat(
  systemInstruction: string,
  messages: { role: "user" | "assistant"; content: string }[],
  opts: { maxTokens?: number } = {}
): Promise<string> {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  return callGeminiModels(contents, { systemInstruction, maxTokens: opts.maxTokens || 450 });
}

export function parseJsonLoose<T = any>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned);
}

export async function geminiGenerateImage(
  prompt: string,
  image?: GeminiImagePart
): Promise<{ dataUrl: string; mimeType: string; text?: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Add GEMINI_API_KEY to the server environment to use AI Image Studio.");

  const candidates = [
    process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
    "gemini-2.0-flash-exp-image-generation",
  ];

  const parts: any[] = [{ text: prompt }];
  if (image?.data && image?.mimeType) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }

  let lastErr = "AI image generation failed";
  for (const model of candidates) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            responseModalities: ["IMAGE", "TEXT"],
          },
        }),
        signal: AbortSignal.timeout(15_000),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const respParts: any[] = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = respParts.find((p) => p?.inlineData?.data);
      const textPart = respParts.map((p) => p?.text || "").join(" ").trim();
      if (imgPart?.inlineData?.data) {
        const mimeType = imgPart.inlineData.mimeType || "image/png";
        return {
          dataUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
          mimeType,
          text: textPart || undefined,
        };
      }
      lastErr = textPart || "Gemini did not return an image. Try a clearer prompt.";
      continue;
    }

    lastErr =
      res.status === 429
        ? "AI image limit reached for now. Please try again in a minute."
        : data?.error?.message || `Gemini image error ${res.status}`;
    if (res.status !== 404 && res.status !== 503 && res.status !== 400) {
      throw new Error(lastErr);
    }
  }
  throw new Error(lastErr);
}
